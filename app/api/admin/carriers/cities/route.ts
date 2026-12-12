import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { citiesOf, getCarrier } from '@/lib/carriers/server'

/** Villes d'un transporteur (clés enregistrées, même déconnecté : lecture seule) : [[id, nom], …] */
export async function GET(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const id = req.nextUrl.searchParams.get('id') ?? ''
  const c = await getCarrier(ctx.admin, id, { evenDisabled: true })
  if (!c.ok) return NextResponse.json({ error: c.error }, { status: 400 })
  const r = await citiesOf(id, c.adapter, c.creds)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 })
  return NextResponse.json({ cities: r.data }, { headers: { 'Cache-Control': 'private, max-age=3600' } })
}
