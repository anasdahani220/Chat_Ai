import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { ORDER_STATUS } from '@/lib/orders'

const COLUMNS = 'id, number, customer_name, phone, city, address, items, subtotal, shipping, total, status, tracking_number, source, notes, created_at'

export async function GET(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const status = req.nextUrl.searchParams.get('status')
  let q = ctx.admin.from('orders').select(COLUMNS).order('created_at', { ascending: false }).limit(200)
  if (status && status in ORDER_STATUS) q = q.eq('status', status)
  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ orders: data })
}

export async function PUT(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json()
  if (typeof body.id !== 'string') return NextResponse.json({ error: 'id manquant' }, { status: 400 })
  const update: Record<string, string> = { updated_at: new Date().toISOString() }
  if (typeof body.status === 'string') {
    if (!(body.status in ORDER_STATUS)) return NextResponse.json({ error: 'Statut invalide' }, { status: 400 })
    update.status = body.status
  }
  if (typeof body.tracking_number === 'string') update.tracking_number = body.tracking_number.trim().slice(0, 60)
  if (typeof body.notes === 'string') update.notes = body.notes.trim().slice(0, 1000)
  const { error } = await ctx.admin.from('orders').update(update).eq('id', body.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
