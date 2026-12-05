import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { createDeliveryNote, deliveryNoteLinks, ozonReady } from '@/lib/ozon'

/**
 * Tickets Ozon Express : crée un bon de livraison pour les commandes expédiées données
 * (ou réutilise celui déjà créé) et renvoie les liens PDF (ticket 10×10, A4, bon de livraison).
 */
export async function POST(req: NextRequest) {
  try {
    return await handle(req)
  } catch (e) {
    console.error('Ticket Ozon :', e)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erreur serveur' }, { status: 500 })
  }
}

async function handle(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!ozonReady()) return NextResponse.json({ error: 'Ajoutez OZON_CUSTOMER_ID et OZON_API_KEY dans .env.local' }, { status: 400 })
  const { ids } = await req.json()
  if (!Array.isArray(ids) || !ids.length || ids.length > 100) return NextResponse.json({ error: 'Sélection invalide' }, { status: 400 })

  const { data: orders, error } = await ctx.admin.from('orders').select('id, number, tracking_number, delivery_note_ref').in('id', ids)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const shipped = (orders ?? []).filter(o => o.tracking_number)
  if (!shipped.length) return NextResponse.json({ error: 'Aucune commande expédiée dans la sélection' }, { status: 400 })

  // Une seule commande déjà dans un bon : on réutilise ses liens
  const refs = [...new Set(shipped.map(o => o.delivery_note_ref).filter(Boolean))]
  if (shipped.every(o => o.delivery_note_ref) && refs.length === 1) {
    return NextResponse.json({ ok: true, ref: refs[0], links: deliveryNoteLinks(refs[0]), reused: true })
  }

  const pending = shipped.filter(o => !o.delivery_note_ref)
  const result = await createDeliveryNote(pending.map(o => o.tracking_number))
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 })
  await ctx.admin.from('orders').update({ delivery_note_ref: result.ref }).in('id', pending.map(o => o.id))
  return NextResponse.json({ ok: true, ref: result.ref, links: deliveryNoteLinks(result.ref), count: pending.length })
}
