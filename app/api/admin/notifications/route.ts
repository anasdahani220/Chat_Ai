import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { isRefusal, type ShopSettings } from '@/lib/prompt'

/**
 * Ce qui demande une action du gérant : commandes à confirmer, questions sans réponse,
 * réponses jugées pas utiles (30 derniers jours, non traitées).
 */
export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const db = ctx.admin
  const since = new Date(Date.now() - 30 * 86400000).toISOString()

  const [orders, shop, msgs] = await Promise.all([
    db.from('orders').select('number, customer_name, total, created_at').eq('status', 'en_attente').neq('source', 'demo').order('created_at', { ascending: false }).limit(20),
    db.from('shop_settings').select('*').eq('id', 1).maybeSingle(),
    db.from('messages').select('id, session_id, role, content, created_at, feedback, resolved_at').gte('created_at', since).order('created_at', { ascending: false }).limit(2000),
  ])
  const settings = shop.data as ShopSettings | null
  const all = msgs.error ? [] : msgs.data || []
  const rows = all.filter(m => m.role === 'assistant' && !m.resolved_at)
  // Question du client = dernier message client avant la réponse, dans la même conversation
  const questionOf = (m: { session_id: string; created_at: string }) =>
    all.find(u => u.role === 'user' && u.session_id === m.session_id && u.created_at <= m.created_at)?.content ?? ''
  const clip = (text: string, n: number) => { const v = text.replace(/[*_#`>]/g, '').replace(/\s+/g, ' ').trim(); return v.length > n ? v.slice(0, n - 1) + '…' : v }
  const unanswered = rows.filter(m => isRefusal(m.content, settings))
  const disliked = rows.filter(m => m.feedback === -1)

  type Item = { id: string; kind: 'order' | 'unanswered' | 'disliked'; title: string; detail: string; href: string; date: string }
  const items: Item[] = [
    ...(orders.data || []).map(o => ({ id: `o-${o.number}`, kind: 'order' as const, title: o.number, detail: `${o.customer_name} · ${Number(o.total)} DH`, href: '/commandes', date: o.created_at })),
    ...unanswered.map(m => ({ id: `u-${m.id}`, kind: 'unanswered' as const, title: '', detail: clip(questionOf(m), 90), href: '/', date: m.created_at })),
    ...disliked.map(m => ({ id: `d-${m.id}`, kind: 'disliked' as const, title: '', detail: clip(questionOf(m) || m.content, 90), href: '/', date: m.created_at })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  return NextResponse.json({
    counts: { orders: orders.data?.length ?? 0, unanswered: unanswered.length, disliked: disliked.length },
    total: (orders.data?.length ?? 0) + unanswered.length + disliked.length,
    items: items.slice(0, 12),
  })
}
