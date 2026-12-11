/**
 * Transporteurs côté serveur : adaptateurs (une même interface pour tous) et comptes de la boutique.
 * Les identifiants sont chiffrés en base (AES-256-GCM) et ne sont jamais renvoyés au navigateur.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CARRIERS, carrierCities, carrierInfo } from './catalog'
import { digylogCities, digylogCreateParcel, digylogTest, digylogTrack } from '@/lib/digylog'
import { ameexCreateParcel, ameexDeliveryNote, ameexTest, ameexTrack } from '@/lib/ameex'
import { senditCities, senditCreateParcel, senditLabels, senditTest, senditTrack } from '@/lib/sendit'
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
  items?: { name: string; qty: number; ref?: string }[]
}

export type LabelLinks = { bon: string; a4: string; ticket10: string }

export interface CarrierAdapter {
  /** Vérifie les identifiants sans créer de colis */
  test(c: Creds): Promise<Res<null>>
  createParcel(c: Creds, p: ParcelInput): Promise<Res<{ tracking: string }>>
  track(c: Creds, tracking: string): Promise<Res<unknown>>
  /** Étiquettes pour plusieurs colis. ref = bon de livraison réutilisable (vide si les liens expirent) */
  labels?(c: Creds, trackings: string[]): Promise<Res<{ ref: string; links: LabelLinks }>>
  /** Liens d'un bon déjà créé (transporteurs dont les liens n'expirent pas) */
  labelLinks?(ref: string): LabelLinks
  /** Villes chargées depuis le compte du transporteur : [id, nom] */
  cities?(c: Creds): Promise<Res<[string, string][]>>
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
    return r.ok ? { ok: true, data: { ref: r.ref, links: deliveryNoteLinks(r.ref) } } : { ok: false, error: r.error }
  },
  labelLinks: deliveryNoteLinks,
}

/* ───────────── Sendit ───────────── */
const senditCreds = (c: Creds) => ({ publicKey: c.publicKey ?? '', secretKey: c.secretKey ?? '' })

const sendit: CarrierAdapter = {
  test: c => senditTest(senditCreds(c)),
  async createParcel(c, p) {
    const pickup = Number(c.pickupDistrictId)
    const r = await senditCreateParcel(senditCreds(c), {
      districtId: Number(p.cityId), pickupDistrictId: Number.isInteger(pickup) && pickup > 0 ? { ok: true, data: pickup } : undefined,
      name: p.receiver, phone: p.phone, address: p.address, amount: p.price,
      comment: p.nature, reference: p.orderNumber,
    })
    return r.ok ? { ok: true, data: { tracking: r.data.code } } : r
  },
  track: (c, tracking) => senditTrack(senditCreds(c), tracking),
  async labels(c, trackings) {
    const r = await senditLabels(senditCreds(c), trackings)
    return r.ok ? { ok: true, data: { ref: '', links: { ticket10: r.data.ticket10, a4: r.data.a4, bon: r.data.a4 } } } : r
  },
  cities: c => senditCities(senditCreds(c)),
}

/* ───────────── Ameex ───────────── */
const ameexCreds = (c: Creds) => ({ apiId: c.apiId ?? '', apiKey: c.apiKey ?? '' })
/** Pages d'impression Ameex servies par l'app (l'API exige les en-têtes d'authentification) */
const ameexLinks = (ref: string): LabelLinks => {
  const u = (kind: string) => `/api/admin/carriers/print?carrier=ameex&ref=${encodeURIComponent(ref)}&kind=${kind}`
  return { ticket10: u('Label_100_100'), a4: u('Label_A4'), bon: u('Note') }
}

const ameex: CarrierAdapter = {
  test: c => ameexTest(ameexCreds(c)),
  async createParcel(c, p) {
    const r = await ameexCreateParcel(ameexCreds(c), {
      cityId: p.cityId, receiver: p.receiver, phone: p.phone, address: p.address, cod: p.price,
      orderNum: p.orderNumber, product: p.nature, comment: `Commande ${p.orderNumber}`,
    })
    return r.ok ? { ok: true, data: { tracking: r.data.code } } : r
  },
  track: (c, tracking) => ameexTrack(ameexCreds(c), tracking),
  async labels(c, trackings) {
    const r = await ameexDeliveryNote(ameexCreds(c), trackings)
    return r.ok ? { ok: true, data: { ref: r.data.ref, links: ameexLinks(r.data.ref) } } : r
  },
  labelLinks: ameexLinks,
}

/* ───────────── Digylog ───────────── */
export const digylogCreds = (c: Creds) => ({ token: c.token ?? '', store: c.store ?? '', network: c.network ?? '' })
/** Étiquettes Digylog servies par l'app (l'API exige le jeton) : ref = numéros de suivi séparés par des virgules */
const digylogLinks = (ref: string): LabelLinks => {
  const u = `/api/admin/carriers/print?carrier=digylog&ref=${encodeURIComponent(ref)}&kind=labels`
  return { ticket10: u, a4: u, bon: u }
}

const digylog: CarrierAdapter = {
  test: c => digylogTest(digylogCreds(c)),
  async createParcel(c, p) {
    const r = await digylogCreateParcel(digylogCreds(c), {
      num: p.orderNumber, name: p.receiver, phone: p.phone, address: p.address, cityId: p.cityId, price: p.price,
      note: `Commande ${p.orderNumber}`, items: p.items?.length ? p.items : [{ name: p.nature, qty: 1 }],
    })
    return r.ok ? { ok: true, data: { tracking: r.data.tracking } } : r
  },
  track: (c, tracking) => digylogTrack(digylogCreds(c), tracking),
  async labels(_c, trackings) {
    const ref = [...new Set(trackings)].join(',')
    return { ok: true, data: { ref, links: digylogLinks(ref) } }
  },
  labelLinks: digylogLinks,
  cities: c => digylogCities(digylogCreds(c)),
}

const ADAPTERS: Record<string, CarrierAdapter> = { ozon, sendit, ameex, digylog }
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

/** Villes du transporteur : liste intégrée, sinon chargée depuis son compte */
export async function citiesOf(carrier: string, adapter: CarrierAdapter, creds: Creds): Promise<Res<[string, string][]>> {
  const local = carrierCities(carrier)
  if (local.length || !adapter.cities) return { ok: true, data: local }
  return adapter.cities(creds)
}

export async function validCity(carrier: string, adapter: CarrierAdapter, creds: Creds, cityId: string) {
  const list = await citiesOf(carrier, adapter, creds)
  // Liste indisponible (pas d'API des villes) : identifiant numérique, le transporteur vérifiera
  return list.ok && list.data.length ? list.data.some(([i]) => i === cityId) : /^\d+$/.test(cityId)
}

/** Masque une valeur secrète pour l'affichage : ••••1234 */
export const mask = (v: string) => (v.length > 4 ? '••••' + v.slice(-4) : '••••')
