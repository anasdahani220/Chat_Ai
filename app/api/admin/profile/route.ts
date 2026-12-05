import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'

export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { data } = await ctx.admin.from('profiles').select('full_name').eq('id', ctx.user.id).maybeSingle()
  return NextResponse.json({ full_name: data?.full_name ?? '', email: ctx.user.email, created_at: ctx.user.created_at, last_sign_in_at: ctx.user.last_sign_in_at })
}

/** Met à jour le nom affiché de l'utilisateur connecté */
export async function PUT(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { full_name } = await req.json()
  const name = typeof full_name === 'string' ? full_name.trim().slice(0, 80) : ''
  if (name.length < 2) return NextResponse.json({ error: 'Indiquez votre nom (2 caractères minimum).' }, { status: 400 })
  const { error } = await ctx.admin.from('profiles').update({ full_name: name }).eq('id', ctx.user.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
