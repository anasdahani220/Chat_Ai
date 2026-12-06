/**
 * Client Ameex (API https://api.ameex.app/customer, collection Postman « AMEEX Customers API »).
 * Authentification par en-têtes : C-Api-Id + C-Api-Key. Requêtes en multipart/form-data.
 * La collection ne documente pas les réponses : on lit les champs de façon tolérante.
 */

const BASE = 'https://api.ameex.app/customer'

export type AmeexCreds = { apiId: string; apiKey: string }
type Res<T> = { ok: true; data: T } | { ok: false; error: string; status?: number }

const headers = (c: AmeexCreds) => ({ 'C-Api-Id': c.apiId.trim(), 'C-Api-Key': c.apiKey.trim(), Accept: 'application/json' })

/** Première valeur texte/nombre dont la clé correspond, à n'importe quelle profondeur */
export function findKey(data: unknown, key: RegExp): string {
  const stack: unknown[] = [data]
  while (stack.length) {
    const cur = stack.shift()
    if (cur && typeof cur === 'object') {
      for (const [k, v] of Object.entries(cur as Record<string, unknown>)) {
        if (key.test(k) && (typeof v === 'string' || typeof v === 'number') && String(v).trim()) return String(v).trim()
        if (v && typeof v === 'object') stack.push(v)
      }
    }
  }
  return ''
}

/** Erreur signalée dans le corps, à n'importe quel niveau ({ api: { type: 'error', message } }, success=false…) */
function bodyError(body: unknown): string | null {
  const stack: unknown[] = [body]
  while (stack.length) {
    const cur = stack.shift()
    if (!cur || typeof cur !== 'object' || Array.isArray(cur)) continue
    const o = cur as Record<string, unknown>
    const flag = String(o.status ?? o.STATUS ?? o.type ?? o.result ?? o.RESULT ?? '').toLowerCase()
    if (o.success === false || o.error === true || ['error', 'erreur', 'failed', 'fail', 'ko', 'danger', 'warning'].includes(flag)) {
      return findKey(o, /^(message|msg|error|detail)$/i) || 'erreur sans message'
    }
    for (const v of Object.values(o)) if (v && typeof v === 'object') stack.push(v)
  }
  return null
}

async function request(c: AmeexCreds, method: string, path: string, form?: [string, string][]): Promise<Res<unknown>> {
  if (!c.apiId || !c.apiKey) return { ok: false, error: 'Ameex non configuré' }
  let body: FormData | undefined
  if (form) { body = new FormData(); for (const [k, v] of form) body.append(k, v) }
  try {
    const res = await fetch(BASE + path, { method, headers: headers(c), body, signal: AbortSignal.timeout(20000) })
    const text = await res.text()
    let data: unknown = text
    try { data = JSON.parse(text) } catch { /* réponse non JSON */ }
    console.log(`Ameex ${method} ${path.split('?')[0]} → ${res.status} ${typeof data === 'string' ? '' : text.slice(0, 200)}`)
    if (res.status === 401 || res.status === 403) return { ok: false, error: 'Ameex : API ID ou API Key refusé', status: res.status }
    if (!res.ok) return { ok: false, error: `Ameex : ${findKey(data, /^(message|msg|error)$/i) || `réponse ${res.status}`}`, status: res.status }
    const err = bodyError(data)
    if (err) return { ok: false, error: `Ameex : ${err}` }
    return { ok: true, data }
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === 'TimeoutError' ? 'Ameex ne répond pas' : 'Ameex injoignable' }
  }
}

/** Liste des statuts : sert de test de connexion (lecture seule) */
export async function ameexTest(c: AmeexCreds): Promise<Res<null>> {
  const r = await request(c, 'GET', '/Delivery/Parcels/Statuts')
  return r.ok ? { ok: true, data: null } : r
}

export type AmeexParcel = { cityId: string; receiver: string; phone: string; address: string; cod: number; orderNum: string; product: string; comment: string }

export async function ameexCreateParcel(c: AmeexCreds, p: AmeexParcel): Promise<Res<{ code: string }>> {
  const r = await request(c, 'POST', '/Delivery/Parcels/Action/Type/Add', [
    ['type', 'SIMPLE'],
    ['business', c.apiId.trim()],      // « Business ID : API ID »
    ['order_num', p.orderNum],
    ['replace', 'false'],
    ['open', 'YES'],
    ['try', 'NO'],
    ['fragile', '0'],
    ['receiver', p.receiver],
    ['phone', p.phone],
    ['city', p.cityId],
    ['address', p.address],
    ['comment', p.comment.slice(0, 250)],
    ['product', p.product.slice(0, 250)],
    ['cod', String(p.cod)],
  ])
  if (!r.ok) return r
  const code = findKey(r.data, /^(code|parcel_?code|tracking(_?(number|code))?|ref)$/i)
  if (!code) {
    console.error('Ameex Add sans code de colis :', JSON.stringify(r.data).slice(0, 500))
    return { ok: false, error: 'Ameex n’a pas renvoyé de code de colis' }
  }
  return { ok: true, data: { code } }
}

export async function ameexTrack(c: AmeexCreds, code: string): Promise<Res<unknown>> {
  const r = await request(c, 'GET', `/Delivery/Parcels/Tracking?ParcelCode=${encodeURIComponent(code)}`)
  if (!r.ok) return r
  const json = JSON.stringify(r.data)
  return { ok: true, data: json.length > 3000 ? json.slice(0, 3000) + '…' : r.data }
}

/** Bon de livraison : création, ajout des colis, enregistrement → référence */
export async function ameexDeliveryNote(c: AmeexCreds, codes: string[]): Promise<Res<{ ref: string }>> {
  const list = [...new Set(codes.map(s => s.trim()).filter(Boolean))]
  if (!list.length) return { ok: false, error: 'Aucun numéro de suivi' }
  const created = await request(c, 'POST', '/Delivery/DeliveryNotes/Action/Type/Add', [['business', c.apiId.trim()]])
  if (!created.ok) return created
  const ref = findKey(created.data, /^(ref|reference|code)$/i)
  if (!ref) return { ok: false, error: 'Ameex n’a pas renvoyé de référence de bon' }
  const q = `?Ref=${encodeURIComponent(ref)}`
  const added = await request(c, 'POST', `/Delivery/DeliveryNotes/Action/Type/AddParcels${q}`, list.map(code => ['parcels[]', code] as [string, string]))
  if (!added.ok) return { ok: false, error: `Ajout des colis au bon : ${added.error}` }
  const saved = await request(c, 'PUT', `/Delivery/DeliveryNotes/Action/Type/Save${q}`)
  if (!saved.ok) return { ok: false, error: `Enregistrement du bon : ${saved.error}` }
  return { ok: true, data: { ref } }
}

/** Page HTML d'impression (étiquettes ou bon) : protégée par les en-têtes, servie via l'app */
export async function ameexPrint(c: AmeexCreds, ref: string, kind: 'Label_100_100' | 'Label_A4' | 'Note'): Promise<Res<string>> {
  const path = kind === 'Note'
    ? `/Delivery/DeliveryNotes/Print/Type/Note?Ref=${encodeURIComponent(ref)}`
    : `/Delivery/DeliveryNotes/Print/Type/Labels?Ref=${encodeURIComponent(ref)}&LabelType=${kind}`
  try {
    const res = await fetch(BASE + path, { headers: { ...headers(c), Accept: 'text/html' }, signal: AbortSignal.timeout(20000) })
    const html = await res.text()
    if (!res.ok) return { ok: false, error: `Ameex : impression impossible (${res.status})` }
    return { ok: true, data: html }
  } catch {
    return { ok: false, error: 'Ameex injoignable' }
  }
}
