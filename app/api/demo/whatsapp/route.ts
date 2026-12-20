import { createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { generateText, stepCountIs } from 'ai'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AGENT_INSTRUCTIONS, agentTools, normalizePhone, type DemoCtx } from '@/lib/agent'
import { chatModel, chatOptions } from '@/lib/ai'
import { demoConsume } from '@/lib/demo'
import { ORDER_STATUS } from '@/lib/orders'
import { buildSystemPrompt } from '@/lib/prompt'
import { retrieveContext } from '@/lib/rag'
import { createAdminClient, requireAdmin } from '@/lib/supabase/admin'
import { orderConfirmationText } from '@/lib/whatsapp'
import { rateLimited } from '@/lib/widget'

export const runtime = 'nodejs'
export const maxDuration = 60

/** Simulateur WhatsApp public : même assistant que WhatsApp, mais sans compte, sans Meta, sans transporteur. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const YES = /^(oui|ok|okay|d'accord|daccord|confirm\w*|wakha|waxa|yes|نعم|واخا)\b/i
const NO = /^(non|annul\w*|no|لا)\b/i
type Turn = { role: 'user' | 'assistant'; content: string }

/** Numéro fictif (06…) propre au visiteur : le visiteur ne saisit jamais de vrai numéro */
function fakePhone(visitorId: string): string {
  const n = parseInt(createHash('sha256').update('demo:' + visitorId).digest('hex').slice(0, 12), 16) % 100000000
  return normalizePhone('06' + String(n).padStart(8, '0'))!
}

type Lang = 'fr' | 'en'
const STATUS_EN: Record<string, string> = { en_attente: 'pending', confirmee: 'confirmed', annulee: 'cancelled', expediee: 'shipped', livree: 'delivered', retournee: 'returned' }

async function setStatus(admin: SupabaseClient, phone: string, number: string, status: 'confirmee' | 'annulee', lang: Lang = 'fr') {
  const en = lang === 'en'
  const { data: order } = await admin.from('orders').select('status').eq('number', number).eq('phone', phone).eq('source', 'demo').maybeSingle()
  if (!order) return en ? `I can't find order ${number}.` : `Je ne trouve pas la commande ${number}.`
  const allowed = status === 'confirmee' ? ['en_attente'] : ['en_attente', 'confirmee']
  if (!allowed.includes(order.status)) return en ? `Order ${number} is already: ${STATUS_EN[order.status] ?? order.status}.` : `La commande ${number} est déjà : ${ORDER_STATUS[order.status]}.`
  await admin.from('orders').update({ status, updated_at: new Date().toISOString() }).eq('number', number).eq('source', 'demo')
  if (en) return status === 'confirmee'
    ? `Thank you! Your order ${number} is confirmed. It will be prepared and shipped soon. Payment in cash on delivery.`
    : `Your order ${number} has been cancelled.`
  return status === 'confirmee'
    ? `Merci ! Votre commande ${number} est confirmée. Elle sera préparée et expédiée rapidement. Paiement en espèces à la livraison.`
    : `Votre commande ${number} a bien été annulée.`
}

export async function POST(req: NextRequest) {
  try {
    const { message, action, number, visitorId, history, lang: askedLang } = await req.json()
    const lang: Lang = askedLang === 'en' ? 'en' : 'fr'
    if (typeof visitorId !== 'string' || !UUID.test(visitorId)) return new Response('Visiteur invalide', { status: 400 })
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
    if (rateLimited(`demo:${visitorId}`, 40) || rateLimited(`demoip:${ip}`, 120)) return new Response('Trop de requêtes, réessayez dans quelques minutes.', { status: 429 })

    const admin = createAdminClient()
    const phone = fakePhone(visitorId)
    // Nettoyage : les commandes de démonstration de plus de 24 h sont supprimées
    await admin.from('orders').delete().eq('source', 'demo').lt('created_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString())

    // Boutons « Confirmer / Annuler » du message de confirmation : pas d'IA, pas de quota
    if (action === 'confirm' || action === 'cancel') {
      if (typeof number !== 'string' || !/^NV-CMD-\d+$/.test(number)) return new Response('Commande invalide', { status: 400 })
      return NextResponse.json({ reply: await setStatus(admin, phone, number, action === 'confirm' ? 'confirmee' : 'annulee', lang) })
    }

    if (typeof message !== 'string' || !message.trim() || message.length > 500) return new Response('Message invalide (500 caractères max.)', { status: 400 })
    const text = message.trim()

    // Réponse libre « oui / non » à une confirmation en attente : pas d'IA, pas de quota
    if (text.length < 40 && (YES.test(text) || NO.test(text))) {
      const { data: pending } = await admin.from('orders').select('number').eq('phone', phone).eq('source', 'demo').eq('status', 'en_attente')
        .order('created_at', { ascending: false }).limit(1).maybeSingle()
      if (pending) return NextResponse.json({ reply: await setStatus(admin, phone, pending.number, YES.test(text) ? 'confirmee' : 'annulee', lang) })
    }

    // Quota de la démo : toujours appliqué sur cette page publique (même sans DEMO_MODE).
    // Seul un administrateur connecté (rôle « admin » vérifié côté serveur) peut tester sans limite.
    const unlimited = !!(await requireAdmin())
    const d = unlimited ? { ok: true as const, remaining: null } : await demoConsume(admin, visitorId, ip, lang)
    if (!d.ok) return new Response(d.message, { status: 429 })

    const turns: Turn[] = (Array.isArray(history) ? history : [])
      .filter((t: Turn) => (t?.role === 'user' || t?.role === 'assistant') && typeof t.content === 'string')
      .slice(-10).map((t: Turn) => ({ role: t.role, content: t.content.slice(0, 1500) }))
    turns.push({ role: 'user', content: text })

    let confirmation: { number: string; text: string } | null = null
    const demo: DemoCtx = { phone, onOrder: o => { confirmation = { number: o.number, text: orderConfirmationText(o, undefined, lang) } } }
    const { context, settings } = await retrieveContext(admin, text, turns.slice(0, -1))
    const result = await generateText({
      model: chatModel(),
      ...chatOptions(),
      system: buildSystemPrompt(context, text, settings) + AGENT_INSTRUCTIONS +
        `\n\nCanal : WhatsApp (démonstration publique). Le numéro du client est 0${phone.replace(/^212/, '')} : ne le redemande pas. Réponses courtes, sans tableau ni titre markdown.`,
      messages: turns,
      tools: agentTools(admin, 'demo', demo),
      stopWhen: stepCountIs(5),
    })
    const reply = result.text.replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/^#+\s*/gm, '').trim() || 'Désolé, je n’ai pas compris. Pouvez-vous reformuler ?'
    return NextResponse.json({ reply, remaining: d.remaining, unlimited, confirmation })
  } catch (e) {
    console.error('Demo WhatsApp error:', e)
    return new Response('Erreur du serveur', { status: 500 })
  }
}
