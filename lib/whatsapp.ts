/** Envoi de messages via l'API WhatsApp Cloud (Meta) */

const GRAPH = 'https://graph.facebook.com/v23.0'

export const whatsappReady = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)

async function send(to: string, payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  if (!whatsappReady()) return { ok: false, error: 'WhatsApp non configuré (.env.local)' }
  const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, ...payload }),
  })
  if (res.ok) return { ok: true }
  const data = await res.json().catch(() => ({}))
  const err = data?.error
  console.error('WhatsApp API error:', JSON.stringify(err))
  // 131047 : plus de 24 h sans message du client → seul un modèle (template) approuvé peut être envoyé
  if (err?.code === 131047) return { ok: false, error: 'Le client doit d’abord écrire au numéro WhatsApp (fenêtre de 24 h).' }
  if (err?.code === 131030) return { ok: false, error: 'Numéro non autorisé : ajoutez-le aux destinataires de test dans Meta.' }
  return { ok: false, error: err?.message || `Erreur WhatsApp ${res.status}` }
}

export const sendText = (to: string, text: string) =>
  send(to, { type: 'text', text: { preview_url: false, body: text.slice(0, 4096) } })

type OrderForWa = {
  number: string; customer_name: string; city: string; address: string; total: number; shipping: number
  items: { name: string; qty: number; color?: string; size?: string }[]
}

/** Texte du message de confirmation COD (réutilisé par la démo publique) */
export function orderConfirmationText(o: OrderForWa, shop = 'Nova Store', lang: 'fr' | 'en' = 'fr'): string {
  const lines = o.items.map(i => `• ${i.qty} × ${i.name}${[i.color, i.size].filter(Boolean).length ? ` (${[i.color, i.size].filter(Boolean).join(', ')})` : ''}`)
  if (lang === 'en') {
    return [
      `Hello ${o.customer_name},`,
      `Thank you for your order *${o.number}* at ${shop}:`,
      ...lines,
      `Total to pay on delivery: *${Number(o.total)} DH*${Number(o.shipping) ? ` (delivery ${Number(o.shipping)} DH included)` : ' (free delivery)'}`,
      `Address: ${o.address}, ${o.city}`,
      '',
      'Do you confirm the order?',
    ].join('\n')
  }
  return [
    `Bonjour ${o.customer_name},`,
    `Merci pour votre commande *${o.number}* chez ${shop} :`,
    ...lines,
    `Total à payer à la livraison : *${Number(o.total)} DH*${Number(o.shipping) ? ` (livraison ${Number(o.shipping)} DH incluse)` : ' (livraison gratuite)'}`,
    `Adresse : ${o.address}, ${o.city}`,
    '',
    'Confirmez-vous la commande ?',
  ].join('\n')
}

/** Message de confirmation COD avec deux boutons (Confirmer / Annuler) */
export function sendOrderConfirmation(to: string, o: OrderForWa, shop = 'Nova Store') {
  const body = orderConfirmationText(o, shop)
  return send(to, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: body.slice(0, 1024) },
      action: {
        buttons: [
          { type: 'reply', reply: { id: `confirm:${o.number}`, title: 'Confirmer' } },
          { type: 'reply', reply: { id: `cancel:${o.number}`, title: 'Annuler' } },
        ],
      },
    },
  })
}
