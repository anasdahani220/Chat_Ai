/**
 * Client Sendit (API https://app.sendit.ma/api/v1, documentation OpenAPI fournie par Sendit).
 * Authentification : POST /login { public_key, secret_key } → jeton Bearer, gardé en mémoire et renouvelé si refusé.
 * Limite Sendit : 1000 requêtes / heure.
 */

const BASE = 'https://app.sendit.ma/api/v1'

export type SenditCreds = { publicKey: string; secretKey: string }
type Res<T> = { ok: true; data: T } | { ok: false; error: string; status?: number }

const tokens = new Map<string, { token: string; at: number }>()
const TOKEN_TTL = 50 * 60 * 1000 // durée de vie non documentée : on renouvelle par prudence

/** Message lisible depuis une réponse d'erreur Sendit ({ message, errors: { champ: [..] } }) */
function errorText(body: unknown, status: number): string {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  // Détail des champs refusés : { errors: {…} } ou { data: { errors / champ: [..] } }
  const data = (b.data && typeof b.data === 'object' ? b.data : {}) as Record<string, unknown>
  const bag = (b.errors ?? data.errors ?? (Object.values(data).some(Array.isArray) ? data : null)) as Record<string, unknown> | null
  const errors = bag && typeof bag === 'object' ? Object.entries(bag).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).map(x => `${k} : ${String(x)}`)) : []
  const msg = [typeof b.message === 'string' ? b.message : '', typeof b.error === 'string' ? b.error : '', ...errors].filter(Boolean)
  if (msg.length) return `Sendit : ${[...new Set(msg)].join(' · ').slice(0, 300)}`
  if (status === 401 || status === 403) return 'Sendit : clés refusées ou accès API non autorisé'
  if (status === 429) return 'Sendit : trop de requêtes, réessayez dans quelques minutes'
  return `Sendit a répondu ${status}`
}

async function raw(path: string, init: RequestInit & { token?: string } = {}): Promise<{ ok: true; status: number; body: unknown } | { ok: false; status: 0; error: string }> {
  try {
    const res = await fetch(BASE + path, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      signal: AbortSignal.timeout(20000),
    })
    const text = await res.text()
    let body: unknown = text
    try { body = JSON.parse(text) } catch { /* réponse non JSON */ }
    console.log(`Sendit ${init.method ?? 'GET'} ${path.split('?')[0]} → ${res.status}`)
    return { ok: true, status: res.status, body }
  } catch (e) {
    return { ok: false, status: 0, error: e instanceof Error && e.name === 'TimeoutError' ? 'Sendit ne répond pas' : 'Sendit injoignable' }
  }
}

async function login(c: SenditCreds, force = false): Promise<Res<string>> {
  if (!c.publicKey || !c.secretKey) return { ok: false, error: 'Sendit non configuré' }
  const cached = tokens.get(c.publicKey)
  if (!force && cached && Date.now() - cached.at < TOKEN_TTL) return { ok: true, data: cached.token }
  const r = await raw('/login', { method: 'POST', body: JSON.stringify({ public_key: c.publicKey.trim(), secret_key: c.secretKey.trim() }) })
  if (!r.ok) return { ok: false, error: r.error }
  const token = (r.body as { data?: { token?: string } })?.data?.token
  if (r.status !== 200 || !token) return { ok: false, error: r.status === 401 ? 'Sendit : clé publique ou clé secrète incorrecte' : errorText(r.body, r.status), status: r.status }
  tokens.set(c.publicKey, { token, at: Date.now() })
  return { ok: true, data: token }
}

/** Requête authentifiée (nouveau jeton et nouvel essai une fois si refusé) */
async function call<T = unknown>(c: SenditCreds, path: string, init: RequestInit = {}): Promise<Res<T>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const tok = await login(c, attempt > 0)
    if (!tok.ok) return tok
    const r = await raw(path, { ...init, token: tok.data })
    if (!r.ok) return { ok: false, error: r.error }
    if (r.status === 401 && attempt === 0) continue
    const body = r.body as { success?: boolean; data?: T }
    if (r.status < 200 || r.status >= 300 || body?.success === false) return { ok: false, error: errorText(r.body, r.status), status: r.status }
    return { ok: true, data: body.data as T }
  }
  return { ok: false, error: 'Sendit : accès refusé' }
}

export const senditTest = async (c: SenditCreds): Promise<Res<null>> => {
  const r = await login(c, true)
  return r.ok ? { ok: true, data: null } : r
}

export type SenditParcel = {
  districtId: number; pickup?: string // ville de ramassage : ID, nom ou « Nom (ID) »
  name: string; phone: string; address: string; amount: number; comment: string; reference: string
}

/** Ville de ramassage : ID, nom ou « Nom (ID) » saisi sur la page Livraison, vérifié dans la liste du compte ;
 *  vide → la seule ville de ramassage du compte ; sinon erreur qui liste les choix */
async function pickupId(c: SenditCreds, wanted: string): Promise<Res<number>> {
  const r = await call<{ id: number | string; name?: string; ville?: string }[]>(c, '/districts/pickup-cities')
  if (!r.ok) return { ok: false, error: `Ville de ramassage introuvable (${r.error})` }
  const list = (Array.isArray(r.data) ? r.data : []).map(x => ({ id: Number(x.id), name: String(x.name ?? x.ville ?? x.id).trim() })).filter(x => x.id)
  if (!list.length) return { ok: false, error: 'Sendit : aucune ville de ramassage sur votre compte' }
  const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  const w = wanted.trim()
  if (w) {
    const id = Number(w.match(/\((\d+)\)\s*$/)?.[1] ?? (/^\d+$/.test(w) ? w : NaN))
    const hit = list.find(x => x.id === id) ?? list.find(x => fold(x.name) === fold(w)) ?? list.find(x => fold(x.name).startsWith(fold(w)))
    if (hit) return { ok: true, data: hit.id }
    return { ok: false, error: `Sendit : « ${w} » n’est pas une ville de ramassage de votre compte. Choix possibles : ${list.slice(0, 20).map(x => `${x.name} (${x.id})`).join(', ')}${list.length > 20 ? '…' : ''}` }
  }
  if (list.length === 1) return { ok: true, data: list[0].id }
  return { ok: false, error: `Sendit : indiquez la ville de ramassage (Livraison › Sendit › Modifier) : nom ou ID, par ex. ${list.slice(0, 6).map(x => `${x.name} (${x.id})`).join(', ')}…` }
}

export async function senditCreateParcel(c: SenditCreds, p: SenditParcel): Promise<Res<{ code: string }>> {
  const body: Record<string, unknown> = {
    district_id: p.districtId,
    name: p.name,
    phone: p.phone,
    address: p.address,
    amount: p.amount,
    comment: p.comment.slice(0, 250),
    reference: p.reference,
    allow_open: 1,
    allow_try: 0,
    products_from_stock: 0,
    option_exchange: 0,
  }
  const pickup = await pickupId(c, p.pickup ?? '')
  if (!pickup.ok) return pickup
  body.pickup_district_id = pickup.data
  const r = await call<{ code?: string }>(c, '/deliveries', { method: 'POST', body: JSON.stringify(body) })
  if (!r.ok) return r
  if (!r.data?.code) return { ok: false, error: 'Sendit n’a pas renvoyé de code de colis' }
  return { ok: true, data: { code: r.data.code } }
}

/** Libellés des statuts Sendit (PENDING → « En attente »…) — mis en cache */
let statusCache: { at: number; map: Record<string, string> } | null = null
async function statusLabels(c: SenditCreds): Promise<Record<string, string>> {
  if (statusCache && Date.now() - statusCache.at < 24 * 3600e3) return statusCache.map
  const r = await call<Record<string, string>>(c, '/all-status-deliveries')
  if (r.ok && r.data) statusCache = { at: Date.now(), map: r.data }
  return statusCache?.map ?? {}
}

export async function senditTrack(c: SenditCreds, code: string): Promise<Res<unknown>> {
  const [r, labels] = await Promise.all([
    call<Record<string, unknown>>(c, `/deliveries/${encodeURIComponent(code)}`),
    statusLabels(c),
  ])
  if (!r.ok) return r
  const d = r.data ?? {}
  const status = String(d.status ?? '')
  const district = (d.district ?? {}) as Record<string, unknown>
  // Résumé court pour l'assistant
  return {
    ok: true,
    data: {
      code,
      statut: labels[status] ?? status,
      statut_code: status,
      ville: district.name ?? district.ville ?? null,
      delai: district.delais ?? null,
      mis_a_jour: d.last_action_at ?? d.updated_at ?? null,
      commentaire: d.comment ?? null,
    },
  }
}

/** PDF des étiquettes : 10×10 (thermique) et A4. Les liens sont signés et expirent. */
export async function senditLabels(c: SenditCreds, codes: string[]): Promise<Res<{ ticket10: string; a4: string }>> {
  const list = [...new Set(codes.map(s => s.trim()).filter(Boolean))].join(',')
  const get = (printFormat: number) => call<{ fileUrl?: string }>(c, '/deliveries/getlabels', { method: 'POST', body: JSON.stringify({ codesToPrint: list, printFormat }) })
  const [thermal, a4] = await Promise.all([get(1), get(0)])
  if (!thermal.ok) return thermal
  const t10 = thermal.data?.fileUrl
  if (!t10) return { ok: false, error: 'Sendit n’a pas renvoyé de fichier d’étiquettes' }
  return { ok: true, data: { ticket10: t10, a4: (a4.ok && a4.data?.fileUrl) || t10 } }
}

/** Villes de livraison (paginées) : [id, nom], gardées en mémoire 12 h */
const cityCache = new Map<string, { at: number; list: [string, string][] }>()
export async function senditCities(c: SenditCreds): Promise<Res<[string, string][]>> {
  const hit = cityCache.get(c.publicKey)
  if (hit && Date.now() - hit.at < 12 * 3600e3) return { ok: true, data: hit.list }
  const out: [string, string][] = []
  for (let page = 1, last = 1; page <= last && page <= 120; page++) {
    const tok = await login(c)
    if (!tok.ok) return tok
    const r = await raw(`/districts?page=${page}`, { token: tok.data })
    if (!r.ok) return { ok: false, error: r.error }
    if (r.status !== 200) return { ok: false, error: errorText(r.body, r.status) }
    const body = r.body as { data?: { id: string | number; name?: string; ville?: string }[]; last_page?: number }
    for (const d of body.data ?? []) out.push([String(d.id), String(d.name || d.ville || d.id)])
    last = Number(body.last_page) || 1
  }
  if (out.length) cityCache.set(c.publicKey, { at: Date.now(), list: out })
  return { ok: true, data: out }
}
