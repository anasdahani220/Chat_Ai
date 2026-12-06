import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { getCarrier } from '@/lib/carriers/server'
import { ameexPrint } from '@/lib/ameex'

const KINDS = ['Label_100_100', 'Label_A4', 'Note'] as const

/** Étiquettes / bon de livraison Ameex : la page d'impression exige les clés, l'app la récupère et l'affiche */
export async function GET(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return new NextResponse('Accès refusé', { status: 403 })
  const sp = req.nextUrl.searchParams
  const ref = sp.get('ref') ?? ''
  const kind = KINDS.find(k => k === sp.get('kind'))
  if (sp.get('carrier') !== 'ameex' || !ref || !kind) return new NextResponse('Paramètres invalides', { status: 400 })
  const c = await getCarrier(ctx.admin, 'ameex')
  if (!c.ok) return new NextResponse(c.error, { status: 400 })
  const r = await ameexPrint({ apiId: c.creds.apiId ?? '', apiKey: c.creds.apiKey ?? '' }, ref, kind)
  if (!r.ok) return new NextResponse(r.error, { status: 502 })
  // Les images et styles de la page pointent vers Ameex
  const html = r.data.includes('<head') ? r.data.replace(/<head[^>]*>/i, m => `${m}<base href="https://api.ameex.app/">`) : r.data
  return new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } })
}
