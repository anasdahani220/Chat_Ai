import { createHmac, timingSafeEqual } from 'node:crypto'
import { after, NextRequest } from 'next/server'
import { generateText, stepCountIs } from 'ai'
import type { SupabaseClient } from '@supabase/supabase-js'
import { chatModel, chatOptions } from '@/lib/ai'
import { AGENT_INSTRUCTIONS, agentTools } from '@/lib/agent'
import { ORDER_STATUS } from '@/lib/orders'
import { buildSystemPrompt } from '@/lib/prompt'
import { retrieveContext } from '@/lib/rag'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendText } from '@/lib/whatsapp'

export const runtime = 'nodejs'
export const maxDuration = 60

const YES = /^(oui|ok|okay|d'accord|daccord|confirm\w*|wakha|waxa|ah|iyeh|eyy?|na3am|yes|نعم|واخا|اه)\b/i
const NO = /^(non|la+|annul\w*|no|لا|ما بغيتش)\b/i

/** Vérification du webhook par Meta (étape « Verify and save ») */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  if (p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new Response(p.get('hub.challenge') ?? '', { status: 200 })
  }
  return new Response('Forbidden', { status: 403 })
}

function validSignature(raw: string, header: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET
  if (!secret) {
    // En ligne, sans secret, n'importe qui pourrait simuler un message client : on refuse
    if (process.env.NODE_ENV !== 'production') return true
    console.error('WhatsApp webhook refusé : définissez WHATSAPP_APP_SECRET')
    return false
  }
  if (!header?.startsWith('sha256=')) return false
  const expected = Buffer.from(createHmac('sha256', secret).update(raw).digest('hex'))
  const got = Buffer.from(header.slice(7))
  return expected.length === got.length && timingSafeEqual(expected, got)
}

type WaMessage = {
  id: string; from: string; type: string
  text?: { body: string }
  button?: { text: string; payload?: string }
  interactive?: { type: string; button_reply?: { id: string; title: string } }
}

/** Messages entrants : on répond 200 tout de suite, le traitement se fait ensuite */
export async function POST(req: NextRequest) {
  const raw = await req.text()
  if (!validSignature(raw, req.headers.get('x-hub-signature-256'))) return new Response('Bad signature', { status: 401 })
  let body: { entry?: { changes?: { value?: { messages?: WaMessage[] } }[] }[] }
  try { body = JSON.parse(raw) } catch { return new Response('ok') }
  const messages = (body.entry ?? []).flatMap(e => e.changes ?? []).flatMap(c => c.value?.messages ?? [])
  if (messages.length) after(async () => {
    const admin = createAdminClient()
    for (const m of messages) {
      try { await handle(admin, m) } catch (e) { console.error('WhatsApp webhook error:', e) }
    }
  })
  return new Response('ok')
}

async function setStatus(admin: SupabaseClient, phone: string, number: string, status: 'confirmee' | 'annulee') {
  const { data: order } = await admin.from('orders').select('status').eq('number', number).eq('phone', phone).maybeSingle()
  if (!order) return `Je ne trouve pas la commande ${number}.`
  const allowed = status === 'confirmee' ? ['en_attente'] : ['en_attente', 'confirmee']
  if (!allowed.includes(order.status)) return `La commande ${number} est déjà : ${ORDER_STATUS[order.status]}.`
  await admin.from('orders').update({ status, updated_at: new Date().toISOString() }).eq('number', number)
  return status === 'confirmee'
    ? `Merci ! Votre commande ${number} est confirmée. Elle sera préparée et expédiée rapidement. Paiement en espèces à la livraison.`
    : `Votre commande ${number} a bien été annulée.`
}

async function handle(admin: SupabaseClient, m: WaMessage) {
  const phone = m.from.replace(/\D/g, '')
  const text = (m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? '').trim()
  if (!text) return sendText(phone, 'Je ne peux lire que les messages texte pour le moment.')

  // Anti-doublon : Meta peut renvoyer le même message plusieurs fois
  const { error: dup } = await admin.from('whatsapp_messages').insert({ wa_message_id: m.id, phone, role: 'user', content: text.slice(0, 2000) })
  if (dup) return

  let reply: string | null = null

  // 1. Boutons « Confirmer / Annuler » du message de confirmation
  const buttonId = m.interactive?.button_reply?.id
  if (buttonId) {
    const [action, number] = buttonId.split(':')
    if (number) reply = await setStatus(admin, phone, number, action === 'confirm' ? 'confirmee' : 'annulee')
  }

  // 2. Réponse libre « oui / non » à une confirmation envoyée
  if (!reply && (YES.test(text) || NO.test(text)) && text.length < 40) {
    const { data: pending } = await admin.from('orders').select('number').eq('phone', phone).eq('status', 'en_attente')
      .not('whatsapp_sent_at', 'is', null).order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (pending) reply = await setStatus(admin, phone, pending.number, YES.test(text) ? 'confirmee' : 'annulee')
  }

  // 3. Sinon : l'assistant répond (FAQ, catalogue, commandes)
  if (!reply) {
    const { data: recent } = await admin.from('whatsapp_messages').select('role, content')
      .eq('phone', phone).order('created_at', { ascending: false }).limit(10)
    const history = (recent ?? []).reverse().map(r => ({ role: r.role as 'user' | 'assistant', content: r.content }))
    const { context, settings } = await retrieveContext(admin, text, history.slice(0, -1))
    const result = await generateText({
      model: chatModel(),
      ...chatOptions(),
      system: buildSystemPrompt(context, text, settings) + AGENT_INSTRUCTIONS +
        `\n\nCanal : WhatsApp. Le numéro du client est 0${phone.replace(/^212/, '')} : ne le redemande pas. Réponses courtes, sans tableau ni titre markdown.`,
      messages: history,
      tools: agentTools(admin, 'whatsapp', undefined, phone),
      stopWhen: stepCountIs(5),
    })
    reply = result.text.replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/^#+\s*/gm, '').trim() || 'Désolé, je n’ai pas compris. Pouvez-vous reformuler ?'
  }

  const sent = await sendText(phone, reply)
  if (sent.ok) await admin.from('whatsapp_messages').insert({ phone, role: 'assistant', content: reply })
}
