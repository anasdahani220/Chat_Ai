import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { carrierName } from '@/lib/carriers/catalog'
import { getCarrier } from '@/lib/carriers/server'

/**
 * Tickets : crée un bon de livraison chez le transporteur pour les commandes expédiées données
 * (ou réutilise celui déjà créé) et renvoie les liens PDF (ticket 10×10, A4, bon de livraison).
 */
export async function POST(req: NextRequest) {
  try {
    return await handle(req)
  } catch (e) {
    console.error('Tickets :', e)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erreur serveur' }, { status: 500 })
  }
}

type Row = { id: string; number: string; tracking_number: string; delivery_note_ref: string; carrier?: string }

async function handle(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { ids } = await req.json()
  if (!Array.isArray(ids) || !ids.length || ids.length > 100) return NextResponse.json({ error: 'Sélection invalide' }, { status: 400 })

  let res: { data: unknown[] | null; error: { message: string } | null } =
    await ctx.admin.from('orders').select('id, number, tracking_number, delivery_note_ref, carrier').in('id', ids)
  if (res.error) res = await ctx.admin.from('orders').select('id, number, tracking_number, delivery_note_ref').in('id', ids)
  if (res.error) return NextResponse.json({ error: res.error.message }, { status: 500 })
  const shipped = ((res.data ?? []) as Row[]).filter(o => o.tracking_number)
  if (!shipped.length) return NextResponse.json({ error: 'Aucune commande expédiée dans la sélection' }, { status: 400 })

  // Un bon de livraison regroupe les colis d'un seul transporteur (anciens colis sans transporteur = Ozon)
  const carriers = [...new Set(shipped.map(o => o.carrier || 'ozon'))]
  if (carriers.length > 1) return NextResponse.json({ error: 'Sélectionnez les colis d’un seul transporteur' }, { status: 400 })
  const carrier = carriers[0]
  const c = await getCarrier(ctx.admin, carrier)
  if (!c.ok) return NextResponse.json({ error: c.error }, { status: 400 })
  if (!c.adapter.labels) return NextResponse.json({ error: `${carrierName(carrier)} : tickets à imprimer depuis son espace client` }, { status: 400 })

  const refs = [...new Set(shipped.map(o => o.delivery_note_ref).filter(Boolean))]
  if (c.adapter.labelLinks && shipped.every(o => o.delivery_note_ref) && refs.length === 1) {
    return NextResponse.json({ ok: true, ref: refs[0], links: c.adapter.labelLinks(refs[0]), reused: true })
  }

  // Liens qui expirent (Sendit) : on régénère pour toute la sélection ; sinon seulement les colis sans bon
  const pending = c.adapter.labelLinks ? shipped.filter(o => !o.delivery_note_ref) : shipped
  const result = await c.adapter.labels(c.creds, pending.map(o => o.tracking_number))
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 })
  if (result.data.ref) await ctx.admin.from('orders').update({ delivery_note_ref: result.data.ref }).in('id', pending.map(o => o.id))
  return NextResponse.json({ ok: true, ref: result.data.ref, links: result.data.links, count: pending.length, reused: !result.data.ref })
}
