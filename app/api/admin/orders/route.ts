import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { ORDER_STATUS } from '@/lib/orders'
import { sendOrderConfirmation } from '@/lib/whatsapp'

const COLUMNS_OLD = 'id, number, customer_name, phone, city, address, items, subtotal, shipping, total, status, tracking_number, source, notes, created_at, whatsapp_sent_at, carrier_city_id, delivery_note_ref'
const COLUMNS = COLUMNS_OLD + ', carrier, archived_at'

/** Statuts terminés : seules ces commandes peuvent être archivées */
const FINAL = ['livree', 'annulee', 'retournee']

export async function GET(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const status = req.nextUrl.searchParams.get('status')
  const archived = req.nextUrl.searchParams.get('archived') === '1'
  const query = (cols: string, withArchive: boolean) => {
    let q = ctx.admin.from('orders').select(cols).order('created_at', { ascending: false }).limit(200)
    if (status && status in ORDER_STATUS) q = q.eq('status', status)
    if (withArchive) q = archived ? q.not('archived_at', 'is', null) : q.is('archived_at', null)
    return q
  }
  let { data, error } = await query(COLUMNS, true)
  let archiveReady = true
  if (error) { // colonnes de l'étape 6 absentes : liste complète sans archivage
    archiveReady = false
    if (archived) return NextResponse.json({ orders: [], archiveReady })
    ;({ data, error } = await query(COLUMNS_OLD, false))
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ orders: data, archiveReady })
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
  let archive: { archived_at: string | null } | null = null
  if (typeof body.archived === 'boolean') {
    if (body.archived) {
      const { data: o } = await ctx.admin.from('orders').select('status').eq('id', body.id).maybeSingle()
      if (!o) return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 })
      if (!FINAL.includes(o.status)) return NextResponse.json({ error: 'Seules les commandes livrées, annulées ou retournées peuvent être archivées' }, { status: 400 })
    }
    archive = { archived_at: body.archived ? new Date().toISOString() : null }
  }
  const { error } = await ctx.admin.from('orders').update({ ...update, ...archive }).eq('id', body.id)
  if (error) {
    if (archive) return NextResponse.json({ error: 'Archivage indisponible : exécutez supabase/step6b_archive.sql dans Supabase.' }, { status: 500 })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}

/** Envoie (ou renvoie) le message WhatsApp de confirmation avec les boutons Confirmer / Annuler */
export async function POST(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await req.json()
  const { data: o } = await ctx.admin.from('orders').select('number, customer_name, phone, city, address, total, shipping, items').eq('id', id).maybeSingle()
  if (!o) return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 })
  const { data: s } = await ctx.admin.from('shop_settings').select('shop_name').eq('id', 1).maybeSingle()
  const sent = await sendOrderConfirmation(o.phone, o, s?.shop_name ?? 'Nova Store')
  if (!sent.ok) return NextResponse.json({ error: sent.error }, { status: 502 })
  await ctx.admin.from('orders').update({ whatsapp_sent_at: new Date().toISOString() }).eq('id', id)
  return NextResponse.json({ ok: true })
}
