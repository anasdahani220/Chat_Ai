import { NextRequest } from 'next/server'
import { stepCountIs, streamText } from 'ai'
import { AGENT_INSTRUCTIONS, agentTools } from '@/lib/agent'
import { chatModel, chatOptions } from '@/lib/ai'
import { demoConsume, demoMode } from '@/lib/demo'
import { buildSystemPrompt } from '@/lib/prompt'
import { retrieveContext } from '@/lib/rag'
import { createAdminClient } from '@/lib/supabase/admin'
import { isAllowedPage, loadWidgetConfig, rateLimited } from '@/lib/widget'

type Turn = { role: 'user' | 'assistant'; content: string }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Chat public du widget : visiteurs sans compte, historique envoyé par le navigateur */
export async function POST(req: NextRequest) {
  try {
    const { message, visitorId, history, pageUrl } = await req.json()
    if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
      return new Response('Message invalide (1000 caractères max.)', { status: 400 })
    }
    if (typeof visitorId !== 'string' || !UUID.test(visitorId)) return new Response('Visiteur invalide', { status: 400 })

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
    if (rateLimited(`v:${visitorId}`) || rateLimited(`ip:${ip}`, 60)) {
      return new Response('Trop de questions, réessayez dans quelques minutes.', { status: 429 })
    }

    const admin = createAdminClient()
    const cfg = await loadWidgetConfig(admin)
    if (!cfg.widget_enabled) return new Response('Le widget est désactivé.', { status: 403 })
    if (!isAllowedPage(pageUrl, cfg.widget_allowed_domains)) return new Response('Site non autorisé.', { status: 403 })

    let remaining: number | null = null
    if (demoMode()) {
      const d = await demoConsume(admin, visitorId, ip)
      if (!d.ok) return new Response(d.message, { status: 429 })
      remaining = d.remaining
    }

    const turns: Turn[] = (Array.isArray(history) ? history : [])
      .filter((t: Turn) => (t?.role === 'user' || t?.role === 'assistant') && typeof t.content === 'string')
      .slice(-10)
      .map((t: Turn) => ({ role: t.role, content: t.content.slice(0, 2000) }))
    turns.push({ role: 'user', content: message })
    const { context, sources, settings } = await retrieveContext(admin, message, turns.slice(0, -1))

    const page = typeof pageUrl === 'string' ? pageUrl.slice(0, 500) : null
    const result = streamText({
      model: chatModel(),
      ...chatOptions(),
      system: buildSystemPrompt(context, message, settings) + AGENT_INSTRUCTIONS,
      tools: agentTools(admin, 'widget'),
      stopWhen: stepCountIs(5),
      messages: turns,
      onError: ({ error }) => console.error('Widget LLM error:', error),
      onFinish: async ({ steps }) => {
        const text = steps.map(s => s.text).join('')
        await admin.from('widget_messages').insert([
          { visitor_id: visitorId, role: 'user', content: message, page_url: page },
          { visitor_id: visitorId, role: 'assistant', content: text, sources, page_url: page },
        ])
      },
    })

    return result.toTextStreamResponse({
      headers: {
        'x-sources': encodeURIComponent(JSON.stringify(sources)),
        ...(remaining !== null ? { 'x-demo-remaining': String(remaining) } : {}),
      },
    })
  } catch (error) {
    console.error('Widget API error:', error)
    return new Response('Erreur du serveur', { status: 500 })
  }
}
