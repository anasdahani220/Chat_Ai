import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { isRefusal, type ShopSettings } from '@/lib/prompt'


type Msg = { id: string; session_id: string; role: string; content: string; created_at: string; feedback: number | null; resolved_at?: string | null }

export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const db = ctx.admin
  const { data: shop } = await db.from('shop_settings').select('*').eq('id', 1).maybeSingle()
  const refused = (content: string) => isRefusal(content, shop as ShopSettings | null)

  const count = async (table: string, filter?: (q: any) => any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    let q = db.from(table).select('*', { count: 'exact', head: true })
    if (filter) q = filter(q)
    const { count: c } = await q
    return c ?? 0
  }

  const since = new Date(Date.now() - 13 * 86400000)
  since.setHours(0, 0, 0, 0)

  const [users, conversations, questions, answers, likes, dislikes, widgetQuestions, recentRes] = await Promise.all([
    count('profiles'),
    count('chat_sessions'),
    count('messages', q => q.eq('role', 'user')),
    count('messages', q => q.eq('role', 'assistant')),
    count('messages', q => q.eq('feedback', 1)),
    count('messages', q => q.eq('feedback', -1)),
    count('widget_messages', q => q.eq('role', 'user')),
    db.from('messages').select('id, session_id, role, content, created_at, feedback, resolved_at')
      .gte('created_at', since.toISOString()).order('created_at', { ascending: true }).limit(5000),
  ])
  // Widget du site et WhatsApp : questions, conversations (visiteurs / numéros) et activité des 14 derniers jours
  const [whatsappQuestions, widgetRows, waRows] = await Promise.all([
    count('whatsapp_messages', q => q.eq('role', 'user')),
    db.from('widget_messages').select('visitor_id, role, created_at').limit(20000),
    db.from('whatsapp_messages').select('phone, role, created_at').limit(20000),
  ])
  const widgetAll = (widgetRows.error ? [] : widgetRows.data || []) as { visitor_id: string; role: string; created_at: string }[]
  const waAll = (waRows.error ? [] : waRows.data || []) as { phone: string; role: string; created_at: string }[]
  const widgetVisitors = new Set(widgetAll.map(m => m.visitor_id)).size
  const waContacts = new Set(waAll.map(m => m.phone)).size

  let recent = (recentRes.data || []) as Msg[]
  // Avant step5_learning.sql la colonne resolved_at n'existe pas : on relit sans elle
  if (recentRes.error) {
    const { data } = await db.from('messages').select('id, session_id, role, content, created_at, feedback')
      .gte('created_at', since.toISOString()).order('created_at', { ascending: true }).limit(5000)
    recent = (data || []) as Msg[]
  }

  // Questions par jour (14 derniers jours)
  const perDay: { day: string; count: number }[] = []
  for (let i = 0; i < 14; i++) {
    const d = new Date(since.getTime() + i * 86400000)
    perDay.push({ day: d.toISOString().slice(0, 10), count: 0 })
  }
  const sinceIso = since.toISOString()
  for (const m of [...recent, ...widgetAll, ...waAll]) {
    if (m.role !== 'user' || m.created_at < sinceIso) continue
    const slot = perDay.find(p => p.day === m.created_at.slice(0, 10))
    if (slot) slot.count++
  }

  // Associe chaque réponse à la question qui la précède dans la même conversation
  const questionBefore = (a: Msg) => {
    let q: Msg | undefined
    for (const m of recent) {
      if (m.created_at >= a.created_at) break
      if (m.session_id === a.session_id && m.role === 'user') q = m
    }
    return q?.content ?? '(question introuvable)'
  }
  const assistants = recent.filter(m => m.role === 'assistant').reverse()
  const open = (m: Msg) => !m.resolved_at
  const unanswered = assistants.filter(m => refused(m.content) && open(m)).slice(0, 20)
    .map(m => ({ id: m.id, question: questionBefore(m), date: m.created_at }))
  const disliked = assistants.filter(m => m.feedback === -1 && open(m)).slice(0, 20)
    .map(m => ({ id: m.id, question: questionBefore(m), answer: m.content.slice(0, 4000), date: m.created_at }))

  const rated = likes + dislikes
  return NextResponse.json({
    totals: {
      users: users + widgetVisitors + waContacts, appUsers: users, widgetVisitors, waContacts,
      conversations: conversations + widgetVisitors + waContacts, appConversations: conversations,
      questions, answers, likes, dislikes, widgetQuestions, whatsappQuestions,
      satisfaction: rated ? Math.round((100 * likes) / rated) : null,
      unansweredRecent: recent.filter(m => m.role === 'assistant' && refused(m.content)).length,
    },
    perDay, unanswered, disliked,
  })
}
