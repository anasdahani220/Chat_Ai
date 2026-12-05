import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { isCustomIcon, isWidgetIcon, isWidgetPosition } from '@/lib/widget-icons'

const FIELDS = ['shop_name', 'welcome_message', 'whatsapp', 'opening_hours', 'extra_instructions', 'widget_allowed_domains', 'widget_label', 'refusal_message'] as const

export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { data, error } = await ctx.admin.from('shop_settings').select('*').eq('id', 1).maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ settings: data })
}

export async function PUT(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json()
  const update: Record<string, string | boolean> = {}
  for (const f of FIELDS) if (typeof body[f] === 'string') update[f] = body[f].trim().slice(0, 2000)
  if (typeof body.widget_enabled === 'boolean') update.widget_enabled = body.widget_enabled
  if (isWidgetIcon(body.widget_icon)) update.widget_icon = body.widget_icon
  if (isWidgetPosition(body.widget_position)) update.widget_position = body.widget_position
  if (body.widget_custom_icon === '' || isCustomIcon(body.widget_custom_icon)) update.widget_custom_icon = body.widget_custom_icon
  else if (body.widget_custom_icon !== undefined) return NextResponse.json({ error: 'Image invalide ou trop lourde' }, { status: 400 })
  if ('shop_name' in update && !update.shop_name) return NextResponse.json({ error: 'Le nom de la boutique est obligatoire' }, { status: 400 })
  const { error } = await ctx.admin.from('shop_settings')
    .upsert({ id: 1, ...update, updated_at: new Date().toISOString() })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
