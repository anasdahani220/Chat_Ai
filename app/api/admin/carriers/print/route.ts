import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { digylogCreds, getCarrier } from '@/lib/carriers/server'
import { ameexPrint } from '@/lib/ameex'
import { digylogLabels } from '@/lib/digylog'

const AMEEX_KINDS = ['Label_100_100', 'Label_A4', 'Note'] as const

/**
 * Étiquettes / bon de livraison dont les pages exigent les clés du transporteur (Ameex, Digylog) :
 * l'app les récupère côté serveur et les affiche.
 */
export async function GET(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return new NextResponse('Accès refusé', { status: 403 })
  const sp = req.nextUrl.searchParams
  const carrier = sp.get('carrier') ?? ''
  const ref = sp.get('ref') ?? ''
  if (!ref) return new NextResponse('Paramètres invalides', { status: 400 })

  if (carrier === 'ameex') {
    const kind = AMEEX_KINDS.find(k => k === sp.get('kind'))
    if (!kind) return new NextResponse('Paramètres invalides', { status: 400 })
    const c = await getCarrier(ctx.admin, 'ameex')
    if (!c.ok) return new NextResponse(c.error, { status: 400 })
    const r = await ameexPrint({ apiId: c.creds.apiId ?? '', apiKey: c.creds.apiKey ?? '' }, ref, kind)
    if (!r.ok) return new NextResponse(r.error, { status: 502 })
    // Les images et styles de la page pointent vers Ameex
    const html = r.data.includes('<head') ? r.data.replace(/<head[^>]*>/i, m => `${m}<base href="https://api.ameex.app/">`) : r.data
    return new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } })
  }

  if (carrier === 'digylog') {
    const trackings = ref.split(',').map(s => s.trim()).filter(s => /^[\w-]{3,40}$/.test(s)).slice(0, 100)
    if (!trackings.length) return new NextResponse('Paramètres invalides', { status: 400 })
    const c = await getCarrier(ctx.admin, 'digylog')
    if (!c.ok) return new NextResponse(c.error, { status: 400 })
    const r = await digylogLabels(digylogCreds(c.creds), trackings)
    if (!r.ok) return new NextResponse(r.error, { status: 502 })
    // Réponse JSON avec un lien vers le PDF : on redirige vers ce lien
    if (r.data.type.includes('json')) {
      const text = new TextDecoder().decode(r.data.body)
      const url = text.match(/https?:\/\/[^"\s]+/)?.[0]?.replace(/\\\//g, '/')
      if (url) return NextResponse.redirect(url)
      return new NextResponse(`Digylog : réponse inattendue ${text.slice(0, 300)}`, { status: 502 })
    }
    return new NextResponse(r.data.body, { headers: { 'Content-Type': r.data.type, 'Content-Disposition': 'inline; filename="etiquettes-digylog.pdf"', 'Cache-Control': 'private, no-store' } })
  }

  return new NextResponse('Transporteur non pris en charge', { status: 400 })
}
