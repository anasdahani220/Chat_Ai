/**
 * Client Digylog (API Seller v2, https://api.digylog.com/api/v2/seller — collection Postman « Api Seller V2.1.0 »).
 * Authentification : jeton Bearer + en-tête Referer https://apiseller.digylog.com (exigé par Digylog).
 * La collection ne documente pas les réponses : lecture tolérante des champs.
 */
import { findKey } from '@/lib/ameex'

const BASE = 'https://api.digylog.com/api/v2/seller'
const REFERER = 'https://apiseller.digylog.com'

export type DigylogCreds = { token: string; store: string; network: string }
type Res<T> = { ok: true; data: T } | { ok: false; error: string; status?: number }

const headers = (c: DigylogCreds, json = false) => ({
  Authorization: `Bearer ${c.token.trim()}`,
  Referer: REFERER,
  Accept: 'application/json',
  ...(json ? { 'Content-Type': 'application/json' } : {}),
})

/** Message d'erreur lisible : { message }, { error }, { errors: { champ: [..] } } */
function errorText(body: unknown, status: number): string {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const errors = b.errors && typeof b.errors === 'object' ? Object.values(b.errors as Record<string, unknown>).flat().map(String) : []
  const msg = [typeof b.message === 'string' ? b.message : '', typeof b.error === 'string' ? b.error : '', ...errors].filter(Boolean)
  if (msg.length) return `Digylog : ${[...new Set(msg)].join(' · ').slice(0, 300)}`
  if (status === 401 || status === 403) return 'Digylog : jeton refusé'
  return `Digylog a répondu ${status}`
}

async function request<T = unknown>(c: DigylogCreds, method: string, path: string, body?: unknown): Promise<Res<T>> {
  if (!c.token) return { ok: false, error: 'Digylog non configuré' }
  try {
    const res = await fetch(BASE + path, {
      method, headers: headers(c, body !== undefined), body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    })
    const text = await res.text()
    let data: unknown = text
    try { data = JSON.parse(text) } catch { /* non JSON */ }
    console.log(`Digylog ${method} ${path.split('?')[0]} → ${res.status} ${typeof data === 'string' ? '' : text.slice(0, 200)}`)
    if (!res.ok) return { ok: false, error: errorText(data, res.status), status: res.status }
    const b = data as Record<string, unknown>
    if (b && typeof b === 'object' && (b.success === false || b.status === 'error')) return { ok: false, error: errorText(data, res.status) }
    return { ok: true, data: data as T }
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === 'TimeoutError' ? 'Digylog ne répond pas' : 'Digylog injoignable' }
  }
}

/** Liste d'objets dans une réponse ({ data: [...] }, [...], { cities: [...] }…) */
function listOf(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[]
  if (data && typeof data === 'object') {
    for (const v of Object.values(data as Record<string, unknown>)) {
      if (Array.isArray(v)) return v as Record<string, unknown>[]
      if (v && typeof v === 'object') { const inner = listOf(v); if (inner.length) return inner }
    }
  }
  return []
}

/** Test : la liste des magasins répond avec ce jeton */
export async function digylogTest(c: DigylogCreds): Promise<Res<null>> {
  const r = await request(c, 'GET', '/stores')
  if (!r.ok) return r
  if (c.store) {
    const stores = listOf(r.data).map(s => [String(s.id ?? ''), String(s.name ?? '')])
    if (stores.length && !stores.some(([id, name]) => id === c.store.trim() || name.toLowerCase() === c.store.trim().toLowerCase())) {
      return { ok: false, error: `Digylog : magasin « ${c.store} » introuvable (${stores.map(s => s[1]).join(', ')})` }
    }
  }
  return { ok: true, data: null }
}

/** Réseau de livraison : celui saisi, sinon le premier assigné au compte */
let networkCache: { token: string; id: number } | null = null
async function networkId(c: DigylogCreds): Promise<Res<number>> {
  const n = Number(c.network)
  if (Number.isInteger(n) && n > 0) return { ok: true, data: n }
  if (networkCache?.token === c.token) return { ok: true, data: networkCache.id }
  const r = await request(c, 'GET', '/networks')
  if (!r.ok) return r
  const id = Number(listOf(r.data)[0]?.id)
  if (!id) return { ok: false, error: 'Digylog : aucun réseau de livraison assigné au compte' }
  networkCache = { token: c.token, id }
  return { ok: true, data: id }
}

export type DigylogParcel = { num: string; name: string; phone: string; address: string; cityId: string; price: number; note: string; items: { name: string; qty: number; ref?: string }[] }

export async function digylogCreateParcel(c: DigylogCreds, p: DigylogParcel): Promise<Res<{ tracking: string }>> {
  const net = await networkId(c)
  if (!net.ok) return net
  const r = await request(c, 'POST', '/orders/standard', {
    network: net.data,
    store: c.store.trim(),
    sentType: 1,          // envoyé directement au service de livraison
    checkDuplicate: 1,    // bloque un 2e colis avec le même numéro de commande
    orders: [{
      num: p.num, name: p.name, phone: p.phone, address: p.address,
      city: /^\d+$/.test(p.cityId) ? Number(p.cityId) : p.cityId,
      price: p.price,
      openproduct: 1, cantry: 0,
      port: 2,             // frais de livraison à la charge du vendeur : le total encaissé inclut déjà la livraison
      note: p.note.slice(0, 250),
      refs: p.items.map(i => ({ ref: i.ref ?? '', designation: i.name.slice(0, 200), quantity: i.qty })),
    }],
  })
  if (!r.ok) return r
  // Numéro de suivi en priorité (« traking » chez Digylog), « code » seulement en dernier recours
  const tracking = findKey(r.data, /^(traking|tracking|tracking_?number|trackings?)$/i) || findKey(r.data, /^(code_?suivi|code)$/i).replace(/^\d{3}$/, '')
  if (!tracking) {
    console.error('Digylog création sans numéro de suivi :', JSON.stringify(r.data).slice(0, 500))
    return { ok: false, error: 'Digylog n’a pas renvoyé de numéro de suivi' }
  }
  return { ok: true, data: { tracking } }
}

export async function digylogTrack(c: DigylogCreds, tracking: string): Promise<Res<unknown>> {
  const r = await request(c, 'GET', `/historics?trackings=${encodeURIComponent(tracking)}`)
  if (!r.ok) return r
  const json = JSON.stringify(r.data)
  return { ok: true, data: json.length > 3000 ? json.slice(0, 3000) + '…' : r.data }
}

/** Villes de livraison : [id, nom], gardées en mémoire 12 h */
const cityCache = new Map<string, { at: number; list: [string, string][] }>()
export async function digylogCities(c: DigylogCreds): Promise<Res<[string, string][]>> {
  const hit = cityCache.get(c.token)
  if (hit && Date.now() - hit.at < 12 * 3600e3) return { ok: true, data: hit.list }
  const r = await request(c, 'GET', '/cities')
  if (!r.ok) return r
  const list = listOf(r.data)
    .map(x => [String(x.id ?? ''), String(x.name ?? x.city ?? x.nom ?? '').trim()] as [string, string])
    .filter(([id, name]) => id && name)
  if (list.length) cityCache.set(c.token, { at: Date.now(), list })
  return { ok: true, data: list }
}

/** Étiquettes (PDF ou lien) pour une liste de numéros de suivi : réponse brute, servie par l'app */
export async function digylogLabels(c: DigylogCreds, trackings: string[]): Promise<Res<{ type: string; body: ArrayBuffer }>> {
  try {
    const res = await fetch(BASE + '/labels', {
      method: 'POST', headers: { ...headers(c, true), Accept: 'application/pdf, application/json, */*' },
      body: JSON.stringify({ orders: trackings }), signal: AbortSignal.timeout(30000),
    })
    console.log(`Digylog POST /labels → ${res.status} ${res.headers.get('content-type')}`)
    if (!res.ok) {
      const text = await res.text()
      let data: unknown = text
      try { data = JSON.parse(text) } catch { /* non JSON */ }
      return { ok: false, error: errorText(data, res.status) }
    }
    return { ok: true, data: { type: res.headers.get('content-type') || 'application/pdf', body: await res.arrayBuffer() } }
  } catch {
    return { ok: false, error: 'Digylog injoignable' }
  }
}
