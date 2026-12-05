import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { indexAnswer, unindexAnswer } from '@/lib/learning'

const ORIGINS = ['unanswered', 'corrected', 'manual'] as const
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const missingTable = (msg: string) => /faq_answers|resolved_at/.test(msg)
  ? 'Exécutez supabase/step5_learning.sql dans Supabase.' : msg

/** Liste des réponses validées */
export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { data, error } = await ctx.admin.from('faq_answers').select('id, question, answer, origin, created_at, updated_at')
    .order('updated_at', { ascending: false }).limit(500)
  if (error) return NextResponse.json({ error: missingTable(error.message) }, { status: 500 })
  return NextResponse.json({ answers: data })
}

/**
 * Ajoute une réponse validée (question sans réponse ou correction d'une réponse jugée pas utile),
 * l'indexe pour l'assistant et retire la question du tableau de bord.
 * Avec { messageId, dismiss: true } : ignore simplement la question.
 */
export async function POST(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json()
  const messageId = typeof body.messageId === 'string' ? body.messageId : null

  if (body.dismiss) {
    if (!messageId) return NextResponse.json({ error: 'messageId manquant' }, { status: 400 })
    const { error } = await ctx.admin.from('messages').update({ resolved_at: new Date().toISOString() }).eq('id', messageId)
    if (error) return NextResponse.json({ error: missingTable(error.message) }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  const question = clean(body.question, 500)
  const answer = clean(body.answer, 4000)
  const origin = ORIGINS.includes(body.origin) ? body.origin : 'manual'
  if (question.length < 3) return NextResponse.json({ error: 'Écrivez la question.' }, { status: 400 })
  if (answer.length < 2) return NextResponse.json({ error: 'Écrivez la réponse.' }, { status: 400 })

  const { data: qa, error } = await ctx.admin.from('faq_answers')
    .insert({ question, answer, origin, message_id: messageId }).select('id, question, answer').single()
  if (error || !qa) return NextResponse.json({ error: missingTable(error?.message || 'Insertion impossible') }, { status: 500 })
  try {
    await indexAnswer(ctx.admin, qa)
  } catch (e) {
    await ctx.admin.from('faq_answers').delete().eq('id', qa.id) // pas de réponse enregistrée sans son index
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Indexation impossible' }, { status: 502 })
  }
  if (messageId) await ctx.admin.from('messages').update({ resolved_at: new Date().toISOString() }).eq('id', messageId)
  return NextResponse.json({ ok: true, id: qa.id })
}

/** Modifie une réponse validée et la réindexe */
export async function PUT(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json()
  const question = clean(body.question, 500)
  const answer = clean(body.answer, 4000)
  if (typeof body.id !== 'string' || question.length < 3 || answer.length < 2) {
    return NextResponse.json({ error: 'Question et réponse obligatoires.' }, { status: 400 })
  }
  const { data: qa, error } = await ctx.admin.from('faq_answers')
    .update({ question, answer, updated_at: new Date().toISOString() }).eq('id', body.id).select('id, question, answer').single()
  if (error || !qa) return NextResponse.json({ error: error?.message || 'Réponse introuvable' }, { status: 404 })
  try { await indexAnswer(ctx.admin, qa) } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Indexation impossible' }, { status: 502 })
  }
  return NextResponse.json({ ok: true })
}

/** Supprime une réponse validée (et son index) */
export async function DELETE(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id manquant' }, { status: 400 })
  await unindexAnswer(ctx.admin, id)
  const { error } = await ctx.admin.from('faq_answers').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
