/*
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const { message, sessionId } = await req.json()

    if (!message || !sessionId) {
      return NextResponse.json(
        { error: 'Missing message or sessionId' },
        { status: 400 }
      )
    }

    // Verify the user is logged in
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch the session to get n8n's session_id AND verify ownership
    const { data: session, error: sessionError } = await supabase
      .from('chat_sessions')
      .select('session_id, user_id')
      .eq('id', sessionId)
      .single()

    if (sessionError || !session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    if (session.user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Send to n8n with the session_id (n8n's memory key)
    const n8nResponse = await fetch(process.env.N8N_WEBHOOK_URL!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        sessionId: session.session_id, // ← n8n's memory key, not the DB primary id
      }),
    })

    if (!n8nResponse.ok) {
      throw new Error(`n8n returned ${n8nResponse.status}`)
    }

    const data = await n8nResponse.json()

    // n8n might return { output } or { reply } or { response } — adapt to what yours returns
    const reply = data.output || data.reply || data.response || 'No response from AI'

    return NextResponse.json({ reply })

  } catch (error) {
    console.error('Chat API error:', error)
    return NextResponse.json(
      { error: 'Failed to process message' },
      { status: 500 }
    )
  }
}

*/

import { stepCountIs, streamText } from 'ai'
import { chatModel, chatOptions } from '@/lib/ai'
import { AGENT_INSTRUCTIONS, agentTools } from '@/lib/agent'
import { createAdminClient, requireAdmin } from '@/lib/supabase/admin'
import { buildSystemPrompt } from '@/lib/prompt'
import { retrieveContext } from '@/lib/rag'
import { createClient } from '@/lib/supabase/server'
import { NextRequest } from 'next/server'

// Node.js (pas Edge) : l'agent utilise les transporteurs, dont les clés sont déchiffrées avec node:crypto.
// En Edge, la route plantait au chargement → page d'erreur HTML 500 au premier message.
export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { message, sessionId } = await req.json()

    if (!message || !sessionId) {
      return new Response('Missing message or sessionId', { status: 400 })
    }

    const supabase = await createClient()
    // Réservé à l'administrateur : ces outils lisent et modifient les commandes (un compte « client » ne suffit pas)
    if (!(await requireAdmin())) return new Response('Forbidden', { status: 403 })

    const assistantMessageId = crypto.randomUUID()

    // 3. Load the most recent 10 messages, then put them back in chronological order
    const { data: recent } = await supabase
      .from('messages')
      .select('role, content, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(10)
    const history = (recent || []).slice().reverse()

    // Make sure the current question is the last message the model sees, even if
    // the client hasn't persisted it yet or it fell outside the window.
    const last = history[history.length - 1]
    if (!last || last.role !== 'user' || last.content !== message) {
      history.push({ role: 'user', content: message, created_at: new Date().toISOString() })
    }

    // 1-4. Récupération : documents, références produits (aussi ceux cités plus haut), catalogue, paramètres
    // Clé serveur : la base de connaissances n'est plus lisible depuis le navigateur (RLS, step11)
    const { context, sources, settings } = await retrieveContext(createAdminClient(), message, history.slice(0, -1))

    // 4. Stream the response
    const result = streamText({
      model: chatModel(),
      ...chatOptions(),
      system: buildSystemPrompt(context, message, settings) + AGENT_INSTRUCTIONS,
      tools: agentTools(createAdminClient(), 'chat'),
      stopWhen: stepCountIs(5),
      messages: history.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
      onError: ({ error }) => {
        console.error('LLM stream error:', error)
      },
      onFinish: async ({ steps }) => {
        const text = steps.map(s => s.text).join('')
        await supabase.from('messages').insert({
          id: assistantMessageId,
          session_id: sessionId,
          role: 'assistant',
          content: text,
          sources,
        })
        await supabase
          .from('chat_sessions')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', sessionId)
      },
    })

    return result.toTextStreamResponse({
      headers: {
        'x-message-id': assistantMessageId,
        'x-sources': encodeURIComponent(JSON.stringify(sources)),
      },
    })
  } catch (error) {
    console.error('Chat API error:', error)
    const msg = error instanceof Error ? error.message : 'Unknown error'
    return new Response(`Chat error: ${msg}`, { status: 500 })
  }
}

