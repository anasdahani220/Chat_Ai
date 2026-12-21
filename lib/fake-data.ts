/**
 * Mode « données fictives » pour enregistrer des vidéos : NEXT_PUBLIC_FAKE_DATA=1 dans .env.local.
 * Les appels GET /api/admin/* du navigateur reçoivent des données inventées (le serveur n'est pas
 * interrogé) et les modifications sont ignorées. Retirer la variable (et redémarrer) = vraies données.
 */
export const FAKE = process.env.NEXT_PUBLIC_FAKE_DATA === '1'
export const FAKE_NAME = 'Anas'
export const FAKE_EMAIL = 'demo@porterly.app'

const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString()
const day = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)

const PRODUCTS = [
  { id: 'p1', ref: 'NV-101', name: 'Sac à main en cuir synthétique', price: 249, colors: 'noir, beige, marron', sizes: '', description: 'Sac à main élégant, fermeture zippée, 2 compartiments.', in_stock: true },
  { id: 'p2', ref: 'NV-102', name: 'Pochette de soirée brodée', price: 179, colors: 'or, argent, noir', sizes: '', description: 'Pochette brodée avec chaînette amovible.', in_stock: true },
  { id: 'p3', ref: 'NV-103', name: 'Sac à dos pour femme', price: 219, colors: 'noir, rose, gris', sizes: '', description: 'Sac à dos léger, poche pour ordinateur 13 pouces.', in_stock: true },
  { id: 'p4', ref: 'NV-104', name: 'Mocassins en daim', price: 299, colors: 'camel, noir', sizes: '38, 39, 40, 41', description: 'Mocassins souples en daim véritable.', in_stock: true },
  { id: 'p5', ref: 'NV-105', name: 'Montre bracelet acier', price: 199, colors: 'argent, or rose', sizes: '', description: 'Montre étanche 30 m, bracelet acier.', in_stock: false },
]

type Item = { ref: string; name: string; qty: number; color?: string; size?: string }
const order = (n: number, name: string, phone: string, city: string, items: Item[], status: string, min: number, carrier: string | null, tracking: string | null, source = 'whatsapp') => {
  const subtotal = items.reduce((s, i) => s + i.qty * (PRODUCTS.find(p => p.ref === i.ref)?.price ?? 0), 0)
  const shipping = subtotal >= 400 ? 0 : 30
  return { id: `o${n}`, number: `NV-CMD-${10000 + n}`, customer_name: name, phone, city, address: `Quartier ${city}, rue ${n + 4}`, items, subtotal, shipping, total: subtotal + shipping, status,
    tracking_number: tracking, source, notes: null, created_at: ago(min), whatsapp_sent_at: ago(min - 1), carrier_city_id: null, delivery_note_ref: null, carrier, archived_at: null }
}
const ORDERS = [
  order(14, 'Salma El Idrissi', '0600000001', 'Casablanca', [{ ref: 'NV-101', name: PRODUCTS[0].name, qty: 1, color: 'noir' }], 'en_attente', 14, null, null),
  order(13, 'Youssef Benali', '0600000002', 'Marrakech', [{ ref: 'NV-104', name: PRODUCTS[3].name, qty: 1, color: 'camel', size: '41' }], 'confirmee', 95, null, null),
  order(12, 'Imane Charkaoui', '0600000003', 'Rabat', [{ ref: 'NV-102', name: PRODUCTS[1].name, qty: 2, color: 'or' }], 'expediee', 60 * 20, 'ozon', 'OZ4821907'),
  order(11, 'Hamza Alaoui', '0600000004', 'Tanger', [{ ref: 'NV-103', name: PRODUCTS[2].name, qty: 1, color: 'noir' }, { ref: 'NV-101', name: PRODUCTS[0].name, qty: 1, color: 'beige' }], 'expediee', 60 * 30, 'digylog', 'S37E13F8R'),
  order(10, 'Khadija Tazi', '0600000005', 'Agadir', [{ ref: 'NV-101', name: PRODUCTS[0].name, qty: 1, color: 'marron' }], 'livree', 60 * 72, 'ozon', 'OZ4821655'),
  order(9, 'Omar Fassi', '0600000006', 'Fès', [{ ref: 'NV-104', name: PRODUCTS[3].name, qty: 1, color: 'noir', size: '40' }], 'livree', 60 * 96, 'sendit', 'SN90312A'),
  order(8, 'Nadia Berrada', '0600000007', 'Meknès', [{ ref: 'NV-102', name: PRODUCTS[1].name, qty: 1, color: 'argent' }], 'annulee', 60 * 110, null, null, 'widget'),
  order(7, 'Reda Lahlou', '0600000008', 'Oujda', [{ ref: 'NV-103', name: PRODUCTS[2].name, qty: 1, color: 'gris' }], 'retournee', 60 * 140, 'ozon', 'OZ4820112'),
]

const msg = (id: string, role: 'user' | 'assistant', content: string, min: number) => ({ id, role, content, created_at: ago(min) })
const CONVS = [
  { id: 'wa:212600000001', channel: 'wa', contact: '0600000001', min: 14, unanswered: false, disliked: false, msgs: [
    msg('a1', 'user', 'Salam, wach kayn sac noir ?', 22), msg('a2', 'assistant', 'Oui ! NV-101 Sac à main en cuir synthétique : 249 DH (noir, beige, marron).', 21),
    msg('a3', 'user', 'Je le veux en noir, livraison à Casablanca', 16), msg('a4', 'assistant', 'Parfait ! Commande NV-CMD-10014 : 279 DH (249 DH + 30 DH de livraison), paiement à la livraison. Confirmez-vous ?', 15), msg('a5', 'user', 'Confirmer', 14)] },
  { id: 'web:v-demo-1', channel: 'web', contact: null, min: 55, unanswered: false, disliked: false, msgs: [
    msg('b1', 'user', 'Combien coûte la livraison à Agadir ?', 60), msg('b2', 'assistant', 'La livraison à Agadir coûte 30 DH, délai estimé 2 à 3 jours ouvrés. Elle est gratuite dès 400 DH.', 59)] },
  { id: 'wa:212600000002', channel: 'wa', contact: '0600000002', min: 130, unanswered: false, disliked: false, msgs: [
    msg('c1', 'user', 'Bonjour, ma commande est où ?', 140), msg('c2', 'assistant', 'Votre commande NV-CMD-10013 est confirmée et sera expédiée demain.', 139)] },
  { id: 'app:s-demo-1', channel: 'app', contact: 'Anas', min: 300, unanswered: true, disliked: false, msgs: [
    msg('d1', 'user', 'Vous livrez le dimanche ?', 305), msg('d2', 'assistant', 'Je n’ai pas cette information. Contactez notre service client sur WhatsApp du lundi au samedi, de 9h à 19h.', 304)] },
  { id: 'web:v-demo-2', channel: 'web', contact: null, min: 60 * 26, unanswered: false, disliked: true, msgs: [
    msg('e1', 'user', 'Le sac NV-103 existe en quelles couleurs ?', 60 * 26 + 2), msg('e2', 'assistant', 'Le sac à dos NV-103 existe en noir, rose et gris : 219 DH.', 60 * 26)] },
  { id: 'wa:212600000003', channel: 'wa', contact: '0600000003', min: 60 * 30, unanswered: false, disliked: false, msgs: [
    msg('f1', 'user', 'Wach kayn khelass 3ند التسليم ?', 60 * 30 + 3), msg('f2', 'assistant', 'Oui, le paiement se fait à la livraison (cash). Livraison partout au Maroc.', 60 * 30)] },
]

const summary = (c: typeof CONVS[number]) => {
  const last = c.msgs[c.msgs.length - 1]
  return { id: c.id, channel: c.channel, contact: c.contact, title: c.msgs[0].content, preview: last.content.slice(0, 120), updated_at: last.created_at, started_at: c.msgs[0].created_at,
    count: c.msgs.length, unanswered: c.unanswered, disliked: c.disliked, search: c.msgs.map(m => m.content).join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') }
}
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const SETTINGS = {
  id: 1, shop_name: 'Nova Store', welcome_message: '', whatsapp: '0600000000', opening_hours: '', extra_instructions: '', refusal_message: '',
  widget_enabled: true, widget_allowed_domains: '', widget_icon: 'logo', widget_position: 'right', widget_label: 'Besoin d’aide ? Discutons !', widget_custom_icon: '',
}

const PER_DAY = [6, 9, 7, 12, 15, 11, 8, 14, 18, 16, 21, 19, 24, 27]

function route(path: string, q: URLSearchParams): unknown | null {
  switch (path) {
    case '/api/admin/stats': return {
      totals: { users: 41, appUsers: 3, widgetVisitors: 19, waContacts: 19, conversations: 46, appConversations: 8, questions: 218, answers: 218, likes: 57, dislikes: 4,
        widgetQuestions: 74, whatsappQuestions: 128, satisfaction: 93, unansweredRecent: 2 },
      perDay: PER_DAY.map((count, i) => ({ day: day(13 - i), count })),
      unanswered: [{ id: 'u1', question: 'Vous livrez le dimanche ?', date: ago(300) }, { id: 'u2', question: 'Est-ce que vous faites des retours sous 7 jours ?', date: ago(60 * 20) }],
      disliked: [{ id: 'd1', question: 'Le sac NV-103 existe en quelles couleurs ?', answer: 'Le sac à dos NV-103 existe en noir, rose et gris : 219 DH.', date: ago(60 * 26) }],
    }
    case '/api/admin/conversations': {
      const id = q.get('id')
      if (id) {
        const c = CONVS.find(x => x.id === id)
        return c ? { messages: c.msgs, orders: id.startsWith('wa:') ? ORDERS.filter(o => o.phone === c.contact).map(o => ({ number: o.number, status: o.status, total: o.total, created_at: o.created_at })) : [] } : null
      }
      let list = CONVS.map(summary)
      const ch = q.get('channel'); if (ch) list = list.filter(c => c.channel === ch)
      if (q.get('flag') === 'unanswered') list = list.filter(c => c.unanswered)
      if (q.get('flag') === 'disliked') list = list.filter(c => c.disliked)
      const s = fold((q.get('q') || '').trim()); if (s) list = list.filter(c => c.search.includes(s))
      return { conversations: list, total: list.length }
    }
    case '/api/admin/orders': return { orders: q.get('archived') === '1' ? [] : ORDERS.filter(o => !q.get('status') || o.status === q.get('status')), archiveReady: true }
    case '/api/admin/products': return { products: PRODUCTS }
    case '/api/admin/documents': return { documents: [
      { source: 'Conditions de livraison et retours.pdf', type: 'pdf', chunks: 14, pages: 3 }, { source: 'FAQ boutique.md', type: 'md', chunks: 9, pages: 0 }, { source: 'Guide des tailles.txt', type: 'txt', chunks: 4, pages: 0 }] }
    case '/api/admin/answers': return { answers: [
      { id: 'f1', question: 'Faites-vous la livraison en dehors du Maroc ?', answer: 'Non, pour le moment nous livrons uniquement au Maroc.', origin: 'learned', created_at: ago(60 * 48), updated_at: ago(60 * 48) },
      { id: 'f2', question: 'Puis-je échanger un article ?', answer: 'Oui, l’échange est possible sous 7 jours si l’article est intact.', origin: 'learned', created_at: ago(60 * 72), updated_at: ago(60 * 72) }] }
    case '/api/admin/notifications': return {
      counts: { orders: 1, unanswered: 2, disliked: 1 }, total: 4,
      items: [
        { id: 'o-NV-CMD-10014', kind: 'order', title: 'NV-CMD-10014', detail: 'Salma El Idrissi · 279 DH', href: '/commandes', date: ago(14) },
        { id: 'u-u1', kind: 'unanswered', title: '', detail: 'Vous livrez le dimanche ?', href: '/', date: ago(300) },
        { id: 'u-u2', kind: 'unanswered', title: '', detail: 'Est-ce que vous faites des retours sous 7 jours ?', href: '/', date: ago(60 * 20) },
        { id: 'd-d1', kind: 'disliked', title: '', detail: 'Le sac NV-103 existe en quelles couleurs ?', href: '/', date: ago(60 * 26) }] }
    case '/api/admin/channels': return { whatsapp: { configured: true, verifyTokenSet: true, signatureCheck: true, phoneIdEnd: '0000', messages: 128, lastMessageAt: ago(14) } }
    case '/api/admin/carriers': return { tableMissing: false, carriers: [
      { id: 'ozon', enabled: true, isDefault: true, source: 'db', ready: true, values: { customerId: '12345', apiKey: '••••0000' } },
      { id: 'digylog', enabled: true, isDefault: false, source: 'db', ready: true, values: { token: '••••0000', store: 'NovaStore', network: '' } },
      { id: 'sendit', enabled: false, isDefault: false, source: 'db', ready: false, values: { publicKey: '', secretKey: '', pickupDistrictId: '' } }] }
    case '/api/admin/carriers/cities': return { cities: [['1', 'Casablanca'], ['2', 'Rabat'], ['3', 'Marrakech'], ['4', 'Agadir'], ['5', 'Tanger']] }
    case '/api/admin/settings': return { settings: SETTINGS }
    case '/api/admin/profile': return { full_name: FAKE_NAME, avatar_url: '', email: FAKE_EMAIL, created_at: ago(60 * 24 * 90), last_sign_in_at: ago(5) }
    case '/api/admin/search': {
      const s = fold(q.get('q') || ''); if (s.length < 2) return { results: [] }
      return { results: [
        ...ORDERS.filter(o => fold(`${o.number} ${o.customer_name} ${o.city}`).includes(s)).map(o => ({ kind: 'order', title: o.number, detail: `${o.customer_name} · ${o.city} · ${o.total} DH`, href: '/commandes', status: o.status })),
        ...PRODUCTS.filter(p => fold(`${p.ref} ${p.name}`).includes(s)).map(p => ({ kind: 'product', title: `${p.ref} · ${p.name}`, detail: `${p.price} DH`, href: '/catalogue' })),
      ] }
    }
  }
  return null
}

/** Remplace fetch côté navigateur (installé une seule fois, avant le premier rendu des pages) */
export function installFakeFetch() {
  if (!FAKE || typeof window === 'undefined') return
  const w = window as unknown as { __fakeFetch?: boolean }
  if (w.__fakeFetch) return
  w.__fakeFetch = true
  const real = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(raw, window.location.origin)
    if (url.origin === window.location.origin && url.pathname.startsWith('/api/admin/')) {
      const method = (init?.method || (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase()
      const body = method === 'GET' ? route(url.pathname, url.searchParams) : { ok: true }
      if (body !== null) return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
      return new Response(JSON.stringify({ error: 'Données fictives : non disponible' }), { status: 404, headers: { 'Content-Type': 'application/json' } })
    }
    return real(input, init)
  }
}
installFakeFetch()
