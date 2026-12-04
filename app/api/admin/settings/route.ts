import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'

const FIELDS = ['shop_name', 'welcome_message', 'whatsapp', 'opening_hours', 'extra_instructions'] as const

export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { data, error } = await ctx.admin.from('shop_settings').select(FIELDS.join(', ')).eq('id', 1).maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ settings: data })
}

export async function PUT(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json()
  const update: Record<string, string> = {}
  for (const f of FIELDS) if (typeof body[f] === 'string') update[f] = body[f].trim().slice(0, 2000)
  if (!update.shop_name) return NextResponse.json({ error: 'Le nom de la boutique est obligatoire' }, { status: 400 })
  const { error } = await ctx.admin.from('shop_settings')
    .upsert({ id: 1, ...update, updated_at: new Date().toISOString() })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
