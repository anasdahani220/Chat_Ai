import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'

const COLUMNS = 'id, ref, name, price, colors, sizes, description, in_stock'

function clean(body: Record<string, unknown>) {
  const ref = String(body.ref ?? '').trim().toUpperCase()
  const name = String(body.name ?? '').trim()
  const price = Number(body.price)
  if (!ref || !name) return { error: 'Référence et nom obligatoires' }
  if (!Number.isFinite(price) || price < 0) return { error: 'Prix invalide' }
  return {
    row: {
      ref, name, price,
      colors: String(body.colors ?? '').trim(),
      sizes: String(body.sizes ?? '').trim(),
      description: String(body.description ?? '').trim(),
      in_stock: body.in_stock !== false,
      updated_at: new Date().toISOString(),
    },
  }
}

export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { data, error } = await ctx.admin.from('products').select(COLUMNS).order('ref')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ products: data })
}

export async function POST(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const c = clean(await req.json())
  if ('error' in c) return NextResponse.json({ error: c.error }, { status: 400 })
  const { data, error } = await ctx.admin.from('products').insert(c.row).select(COLUMNS).single()
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'Cette référence existe déjà' : error.message }, { status: 400 })
  return NextResponse.json({ product: data })
}

export async function PUT(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json()
  if (!body.id) return NextResponse.json({ error: 'Identifiant manquant' }, { status: 400 })
  const c = clean(body)
  if ('error' in c) return NextResponse.json({ error: c.error }, { status: 400 })
  const { data, error } = await ctx.admin.from('products').update(c.row).eq('id', body.id).select(COLUMNS).single()
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'Cette référence existe déjà' : error.message }, { status: 400 })
  return NextResponse.json({ product: data })
}

export async function DELETE(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Identifiant manquant' }, { status: 400 })
  const { error } = await ctx.admin.from('products').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
