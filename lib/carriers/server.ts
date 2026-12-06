/**
 * Transporteurs côté serveur : adaptateurs (une même interface pour tous) et comptes de la boutique.
 * Les identifiants sont chiffrés en base (AES-256-GCM) et ne sont jamais renvoyés au navigateur.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CARRIERS, carrierCities, carrierInfo } from './catalog'
import { addParcel, compactTracking, createDeliveryNote, deliveryNoteLinks, envOzonCreds, findTracking, ozonError, trackParcel } from '@/lib/ozon'

export type Creds = Record<string, string>
type Res<T> = { ok: true; data: T } | { ok: false; error: string }

export type ParcelInput = {
  orderNumber: string
  receiver: string
  phone: string        // format local 06XXXXXXXX
  cityId: string       // identifiant de ville du transporteur
  address: string
  price: number        // montant à encaisser
  nature: string       // contenu du colis
}

export type LabelLinks = { bon: string; a4: string; ticket10: string }

export interface CarrierAdapter {
  /** Vérifie les identifiants sans créer de colis */
  test(c: Creds): Promise<Res<null>>
  createParcel(c: Creds, p: ParcelInput): Promise<Res<{ tracking: string }>>
  track(c: Creds, tracking: string): Promise<Res<unknown>>
  /** Bon de livraison + tickets pour plusieurs colis (si le transporteur le permet) */
  labels?(c: Creds, trackings: string[]): Promise<Res<{ ref: string }>>
  labelLinks?(ref: string): LabelLinks
}

/* ───────────── Ozon Express ───────────── */
const ozonCreds = (c: Creds) => ({ customerId: c.customerId ?? '', apiKey: c.apiKey ?? '' })

const ozon: CarrierAdapter = {
  async test(c) {
    // Suivi d'un numéro inexistant : la réponse dit si le compte est reconnu
    const r = await trackParcel(ozonCreds(c), 'TEST-CONNEXION')
    if (!r.ok) return r
    const err = ozonError(r.data) ?? ''
    if (/client|customer|cl[ée]|key|auth|identif|compte|account/i.test(err) && !/colis|parcel|tracking|suivi|introuvable|not found/i.test(err)) {
      return { ok: false, error: `Ozon : ${err}` }
    }
    return { ok: true, data: null }
  },
  async createParcel(c, p) {
    const r = await addParcel(ozonCreds(c), {
      receiver: p.receiver, phone: p.phone, cityId: Number(p.cityId), address: p.address,
      price: p.price, note: `Commande ${p.orderNumber}`, nature: p.nature,
    })
    if (!r.ok) return r
    const err = ozonError(r.data)
    if (err) return { ok: false, error: `Ozon : ${err}` }
    const tracking = findTracking(r.data)
    if (!tracking) {
      console.error('Ozon add-parcel sans numéro de suivi :', JSON.stringify(r.data).slice(0, 500))
      return { ok: false, error: 'Ozon n’a pas renvoyé de numéro de suivi' }
    }
    return { ok: true, data: { tracking } }
  },
  async track(c, tracking) {
    const r = await trackParcel(ozonCreds(c), tracking)
    return r.ok ? { ok: true, data: compactTracking(r.data) } : r
  },
  async labels(c, trackings) {
    const r = await createDeliveryNote(ozonCreds(c), trackings)
    return r.ok ? { ok: true, data: { ref: r.ref } } : { ok: false, error: r.error }
  },
  labelLinks: deliveryNoteLinks,
}

const ADAPTERS: Record<string, CarrierAdapter> = { ozon }
export const adapterFor = (id: string): CarrierAdapter | null => ADAPTERS[id] ?? null

/** Repli sur .env.local (installations d'avant la page Livraison) */
function envCreds(id: string): Creds | null {
  if (id === 'ozon') return envOzonCreds()
  return null
}

/* ───────────── Chiffrement des identifiants ───────────── */
function cryptoKey() {
  const secret = process.env.CREDENTIALS_KEY || process.env.SUPABASE_SECRET_KEY
  if (!secret) throw new Error('CREDENTIALS_KEY absent')
  return createHash('sha256').update(`nova-carriers:${secret}`).digest()
}
export function sealCreds(c: Creds): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', cryptoKey(), iv)
  const body = Buffer.concat([cipher.update(JSON.stringify(c), 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), body].map(b => b.toString('base64')).join('.')
}
export function openCreds(sealed: string): Creds | null {
  if (!sealed) return null
  try {
    const [iv, tag, body] = sealed.split('.').map(p => Buffer.from(p, 'base64'))
    const d = createDecipheriv('aes-256-gcm', cryptoKey(), iv)
    d.setAuthTag(tag)
    return JSON.parse(Buffer.concat([d.update(body), d.final()]).toString('utf8'))
  } catch {
    return null // clé changée ou donnée abîmée : la boutique doit ressaisir ses identifiants
  }
}

/* ───────────── Comptes de la boutique ───────────── */
export type Account = {
  id: string
  enabled: boolean
  isDefault: boolean
  source: 'db' | 'env' | null
  creds: Creds | null
}

type Row = { carrier: string; enabled: boolean; is_default: boolean; credentials: string }

/** Comptes de tous les transporteurs. tableMissing = SQL step6_carriers.sql pas encore exécuté. */
export async function loadAccounts(admin: SupabaseClient): Promise<{ accounts: Account[]; tableMissing: boolean }> {
  const { data, error } = await admin.from('carrier_accounts').select('carrier, enabled, is_default, credentials')
  const tableMissing = !!error
  const rows = new Map(((data ?? []) as Row[]).map(r => [r.carrier, r]))
  const accounts = CARRIERS.map<Account>(c => {
    const row = rows.get(c.id)
    const fromDb = row ? openCreds(row.credentials) : null
    if (row && fromDb) return { id: c.id, enabled: row.enabled, isDefault: row.is_default, source: 'db', creds: fromDb }
    const env = envCreds(c.id)
    if (env) return { id: c.id, enabled: row?.enabled ?? true, isDefault: row?.is_default ?? false, source: 'env', creds: env }
    return { id: c.id, enabled: row?.enabled ?? false, isDefault: false, source: null, creds: null }
  })
  // Un seul transporteur prêt : il devient celui par défaut
  const ready = accounts.filter(isReady)
  if (ready.length && !ready.some(a => a.isDefault)) ready[0].isDefault = true
  return { accounts, tableMissing }
}

export const isReady = (a: Account) => !!a.creds && a.enabled && !!adapterFor(a.id)

/** Transporteur prêt à l'emploi (adaptateur + identifiants), ou message d'erreur */
export async function getCarrier(admin: SupabaseClient, id: string):
  Promise<{ ok: true; adapter: CarrierAdapter; creds: Creds } | { ok: false; error: string }> {
  const info = carrierInfo(id)
  const adapter = adapterFor(id)
  if (!info || !adapter) return { ok: false, error: 'Transporteur non pris en charge' }
  const { accounts } = await loadAccounts(admin)
  const acc = accounts.find(a => a.id === id)
  if (!acc?.creds) return { ok: false, error: `${info.name} n’est pas connecté : page Livraison` }
  if (!acc.enabled) return { ok: false, error: `${info.name} est désactivé : page Livraison` }
  return { ok: true, adapter, creds: acc.creds }
}

export const validCity = (carrier: string, cityId: string) => carrierCities(carrier).some(([i]) => i === cityId)

/** Masque une valeur secrète pour l'affichage : ••••1234 */
export const mask = (v: string) => (v.length > 4 ? '••••' + v.slice(-4) : '••••')
