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
    if (!res.ok) return { ok: false, error: `Ozon Express a répondu ${res.status}` }
    return { ok: true, data }
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === 'TimeoutError' ? 'Ozon Express ne répond pas' : 'Ozon Express injoignable' }
  }
}

/** Cherche un numéro de suivi dans la réponse (la clé exacte varie) */
export function findTracking(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const stack: unknown[] = [data]
  while (stack.length) {
    const cur = stack.pop()
    if (cur && typeof cur === 'object') {
      for (const [k, v] of Object.entries(cur as Record<string, unknown>)) {
        if (/tracking[-_ ]?number/i.test(k) && (typeof v === 'string' || typeof v === 'number') && String(v).trim()) return String(v).trim()
        if (v && typeof v === 'object') stack.push(v)
      }
    }
  }
  return null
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
