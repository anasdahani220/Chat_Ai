/**
 * Client Ozon Express (API https://api.ozonexpress.ma).
 * Authentification par l'URL : /customers/{ID}/{CLÉ}/{endpoint}, requêtes POST en multipart/form-data.
 * Endpoints repris de github.com/oussama1399/ozonexpress : add-parcel, parcel-info, tracking.
 * Le format exact des réponses n'est pas documenté publiquement : on les renvoie telles quelles.
 */

const BASE = 'https://api.ozonexpress.ma'

export const ozonReady = () => !!(process.env.OZON_CUSTOMER_ID && process.env.OZON_API_KEY)

type Result = { ok: true; data: unknown } | { ok: false; error: string }

async function post(endpoint: string, fields: Record<string, string>): Promise<Result> {
  if (!ozonReady()) return { ok: false, error: 'Ozon Express non configuré (.env.local)' }
  const id = encodeURIComponent(process.env.OZON_CUSTOMER_ID!.trim())
  const key = encodeURIComponent(process.env.OZON_API_KEY!.trim())
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  try {
    const res = await fetch(`${BASE}/customers/${id}/${key}/${endpoint}`, { method: 'POST', body: form, signal: AbortSignal.timeout(20000) })
    const text = await res.text()
    let data: unknown = text
    try { data = JSON.parse(text) } catch { /* réponse non JSON */ }
    // Ne jamais journaliser l'URL : elle contient la clé API
    console.log(`Ozon ${endpoint} → ${res.status} ${text.slice(0, 300)}`)
    if (!res.ok) return { ok: false, error: `Ozon Express a répondu ${res.status}` }
    return { ok: true, data }
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === 'TimeoutError' ? 'Ozon Express ne répond pas' : 'Ozon Express injoignable' }
  }
}

/** Cherche un numéro de suivi dans la réponse (la clé exacte varie) */
export function findTracking(data: unknown): string | null {
  return findKey(data, /tracking[-_ ]?number/i) || null
}

/** Première valeur texte/nombre dont la clé correspond, à n'importe quelle profondeur */
function findKey(data: unknown, key: RegExp): string {
  if (!data || typeof data !== 'object') return ''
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

export function addParcel(p: {
  receiver: string; phone: string; cityId: number; address: string; price: number; note?: string; nature?: string
  products?: { ref: string; qnty: number }[]
}) {
  const fields: Record<string, string> = {
    'parcel-receiver': p.receiver,
    'parcel-phone': p.phone,
    'parcel-city': String(p.cityId),
    'parcel-address': p.address,
    'parcel-price': String(p.price),
    'parcel-stock': '0',      // 0 = ramassage chez le vendeur, 1 = stock Ozon
    'parcel-open': '1',       // ouverture du colis autorisée
    'parcel-fragile': '0',
    'parcel-replace': '0',
  }
  if (p.note) fields['parcel-note'] = p.note.slice(0, 200)
  if (p.nature) fields['parcel-nature'] = p.nature.slice(0, 200)
  if (p.products?.length) fields.products = JSON.stringify(p.products)
  return post('add-parcel', fields)
}

export const parcelInfo = (trackingNumber: string) => post('parcel-info', { 'tracking-number': trackingNumber })
export const trackParcel = (trackingNumber: string) => post('tracking', { 'tracking-number': trackingNumber })

/** Résumé court de la réponse de suivi pour le modèle (taille limitée) */
export function compactTracking(data: unknown): unknown {
  const json = JSON.stringify(data)
  return json.length > 3000 ? json.slice(0, 3000) + '…' : data
}

/** Liens des documents d'un bon de livraison (ouverts dans le navigateur connecté à Ozon) */
export function deliveryNoteLinks(ref: string) {
  const q = `dn-ref=${encodeURIComponent(ref)}`
  return {
    bon: `https://client.ozoneexpress.ma/pdf-delivery-note?${q}`,
    a4: `https://client.ozoneexpress.ma/pdf-delivery-note-tickets?${q}`,
    ticket10: `https://client.ozoneexpress.ma/pdf-delivery-note-tickets-4-4?${q}`,
  }
}

/** Crée un bon de livraison, y ajoute les colis et l'enregistre (3 appels, sans nouvel essai automatique) */
export async function createDeliveryNote(trackingNumbers: string[]): Promise<{ ok: true; ref: string } | { ok: false; error: string; ref?: string }> {
  const codes = [...new Set(trackingNumbers.map(t => t.trim()).filter(Boolean))]
  if (!codes.length) return { ok: false, error: 'Aucun numéro de suivi' }
  const created = await post('add-delivery-note', {})
  if (!created.ok) return { ok: false, error: created.error }
  const ref = findKey(created.data, /^ref$/i)
  if (!ref) {
    console.error('Ozon add-delivery-note sans ref :', JSON.stringify(created.data).slice(0, 300))
    return { ok: false, error: 'Ozon n’a pas renvoyé de référence de bon' }
  }
  const fields: Record<string, string> = { Ref: ref }
  codes.forEach((c, i) => { fields[`Codes[${i}]`] = c })
  const added = await post('add-parcel-to-delivery-note', fields)
  if (!added.ok) return { ok: false, error: `Ajout des colis : ${added.error}`, ref }
  const saved = await post('save-delivery-note', { Ref: ref })
  if (!saved.ok) return { ok: false, error: `Enregistrement du bon : ${saved.error}`, ref }
  return { ok: true, ref }
}
