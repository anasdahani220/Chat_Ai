import { NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireAdmin } from '@/lib/supabase/admin'
import { isRefusal, type ShopSettings } from '@/lib/prompt'

/**
 * Conversations de tous les canaux réunies : chat de l'application (chat_sessions + messages),
 * widget du site (widget_messages, par visiteur) et WhatsApp (whatsapp_messages, par numéro).
 * GET            → liste (filtres : channel, q, flag=unanswered|disliked)
 * GET ?id=xxx    → messages d'une conversation (id préfixé : app:, web:, wa:)
 */

type Channel = 'app' | 'web' | 'wa'
type Row = { role: string; content: string; created_at: string; feedback?: number | null; id?: string; sources?: unknown }
export type ConversationSummary = {
  id: string; channel: Channel; title: string; preview: string; updated_at: string; started_at: string
  count: number; unanswered: boolean; disliked: boolean; contact: string | null
  /** Texte de tous les messages (minuscules, sans accents) pour la recherche instantanée */
  search: string
}

const LIMIT_ROWS = 4000
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
/** minuscules + sans accents : « Livré » trouve « livre » */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const plain = (s: string) => s.replace(/[*_#`>]/g, '').replace(/\s+/g, ' ').trim()

function summarize(id: string, channel: Channel, rows: Row[], title: string | null, contact: string | null, shop: ShopSettings | null): ConversationSummary {
  const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at))
  const firstUser = sorted.find(r => r.role === 'user')
  const last = sorted[sorted.length - 1]
  return {
    id, channel, contact,
    title: clip(plain(title || firstUser?.content || 'Conversation'), 80),
    preview: clip(plain(last?.content || ''), 120),
    updated_at: last?.created_at || '', started_at: sorted[0]?.created_at || '',
    count: sorted.length,
    unanswered: sorted.some(r => r.role === 'assistant' && isRefusal(r.content, shop)),
    disliked: sorted.some(r => r.feedback === -1),
    search: fold(clip(plain(`${title ?? ''} ${contact ?? ''} ${sorted.map(r => r.content).join(' ')}`), 4000)),
  }
}

async function listAll(db: SupabaseClient): Promise<ConversationSummary[]> {
  const [sessions, appMsgs, webMsgs, waMsgs, profiles, shopRes] = await Promise.all([
    db.from('chat_sessions').select('id, title, user_id, updated_at').order('updated_at', { ascending: false }).limit(300),
    db.from('messages').select('session_id, role, content, created_at, feedback').order('created_at', { ascending: false }).limit(LIMIT_ROWS),
    db.from('widget_messages').select('visitor_id, role, content, created_at').order('created_at', { ascending: false }).limit(LIMIT_ROWS),
    db.from('whatsapp_messages').select('phone, role, content, created_at').order('created_at', { ascending: false }).limit(LIMIT_ROWS),
    db.from('profiles').select('id, full_name'),
    db.from('shop_settings').select('*').eq('id', 1).maybeSingle(),
  ])
  const shop = shopRes.data as ShopSettings | null
  const names = new Map((profiles.data || []).map(p => [p.id, p.full_name as string]))
  const group = <T extends Record<string, unknown>>(rows: T[] | null, key: string) => {
    const m = new Map<string, T[]>()
    for (const r of rows || []) { const k = String(r[key]); m.set(k, [...(m.get(k) || []), r]) }
    return m
  }
  const out: ConversationSummary[] = []

  const app = group(appMsgs.data, 'session_id')
  for (const s of sessions.data || []) {
    const rows = (app.get(s.id) || []) as unknown as Row[]
    if (!rows.length) continue
    out.push(summarize(`app:${s.id}`, 'app', rows, s.title, names.get(s.user_id) || null, shop))
  }
  for (const [visitor, rows] of group(webMsgs.data, 'visitor_id')) {
    out.push(summarize(`web:${visitor}`, 'web', rows as unknown as Row[], null, null, shop))
  }
  for (const [phone, rows] of group(waMsgs.data, 'phone')) {
    out.push(summarize(`wa:${phone}`, 'wa', rows as unknown as Row[], null, '0' + phone.replace(/^212/, ''), shop))
  }
  return out.sort((a, b) => b.updated_at.localeCompare(a.updated_at))
}

async function detail(db: SupabaseClient, id: string) {
  const [channel, key] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]
  if (!key) return null
  if (channel === 'app') {
    const { data } = await db.from('messages').select('id, role, content, created_at, feedback, sources').eq('session_id', key).order('created_at').limit(500)
    return data
  }
  if (channel === 'web') {
    const { data } = await db.from('widget_messages').select('id, role, content, created_at, sources, page_url').eq('visitor_id', key).order('created_at').limit(500)
    return data
  }
  if (channel === 'wa') {
    const { data } = await db.from('whatsapp_messages').select('id, role, content, created_at').eq('phone', key).order('created_at').limit(500)
    return data
  }
  return null
}

export async function GET(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const p = req.nextUrl.searchParams

  const id = p.get('id')
  if (id) {
    const messages = await detail(ctx.admin, id)
    if (!messages) return NextResponse.json({ error: 'Conversation introuvable' }, { status: 404 })
    // Commandes liées (WhatsApp : même numéro)
    let orders: unknown[] = []
    if (id.startsWith('wa:')) {
      const { data } = await ctx.admin.from('orders').select('number, status, total, created_at').eq('phone', id.slice(3)).order('created_at', { ascending: false }).limit(5)
      orders = data || []
    }
    return NextResponse.json({ messages, orders })
  }

  let list = await listAll(ctx.admin)
  const channel = p.get('channel')
  if (channel === 'app' || channel === 'web' || channel === 'wa') list = list.filter(c => c.channel === channel)
  const flag = p.get('flag')
  if (flag === 'unanswered') list = list.filter(c => c.unanswered)
  if (flag === 'disliked') list = list.filter(c => c.disliked)
  const q = fold((p.get('q') || '').trim())
  if (q) list = list.filter(c => c.search.includes(q))
  const limit = Math.min(Number(p.get('limit')) || 100, 300)
  return NextResponse.json({ conversations: list.slice(0, limit), total: list.length })
}
