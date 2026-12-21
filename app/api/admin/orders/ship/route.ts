import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { carrierName } from '@/lib/carriers/catalog'
import { getCarrier, loadAccounts, validCity } from '@/lib/carriers/server'

/** Crée le colis chez le transporteur choisi (par défaut celui de la boutique) pour une commande confirmée */
export async function POST(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id, cityId, carrier: asked } = await req.json()

  let carrier = typeof asked === 'string' ? asked : ''
  if (!carrier) carrier = (await loadAccounts(ctx.admin)).accounts.find(a => a.isDefault)?.id ?? ''
  if (!carrier) return NextResponse.json({ error: 'Aucun transporteur connecté : ouvrez la page Livraison' }, { status: 400 })
  const c = await getCarrier(ctx.admin, carrier)
  if (!c.ok) return NextResponse.json({ error: c.error }, { status: 400 })
  const city = String(cityId ?? '')
  if (!await validCity(carrier, c.adapter, c.creds, city)) return NextResponse.json({ error: `Ville ${carrierName(carrier)} inconnue` }, { status: 400 })

  const { data: o } = await ctx.admin.from('orders')
    .select('number, customer_name, phone, city, address, total, items, status, tracking_number, source').eq('id', id).maybeSingle()
  if (!o) return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 })
  // Exception ponctuelle (enregistrement vidéo) : ALLOW_DEMO_SHIP=NV-CMD-10018,… dans .env.local autorise ces commandes démo précises
  const allowedDemo = (process.env.ALLOW_DEMO_SHIP || '').split(',').map(x => x.trim()).filter(Boolean)
  if (o.source === 'demo' && !allowedDemo.includes(o.number)) return NextResponse.json({ error: 'Commande de démonstration : elle ne peut pas être expédiée' }, { status: 400 })
  if (o.status !== 'confirmee') return NextResponse.json({ error: 'Seules les commandes confirmées peuvent être expédiées' }, { status: 400 })
  if (o.tracking_number) return NextResponse.json({ error: `Déjà expédiée (${o.tracking_number})` }, { status: 400 })

  const items = o.items as { ref: string; name: string; qty: number }[]
  const result = await c.adapter.createParcel(c.creds, {
    orderNumber: o.number,
    receiver: o.customer_name,
    phone: '0' + String(o.phone).replace(/^212/, ''),
    cityId: city,
    address: `${o.address}, ${o.city}`,
    price: Number(o.total),
    nature: items.map(i => `${i.qty} x ${i.name}`).join(', '),
    items: items.map(i => ({ name: i.name, qty: i.qty, ref: i.ref })),
  })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 })

  const tracking = result.data.tracking
  const now = new Date().toISOString()
  const patch = { tracking_number: tracking, status: 'expediee', carrier, carrier_city_id: /^\d+$/.test(city) ? Number(city) : null, shipped_at: now, updated_at: now }
  const { error } = await ctx.admin.from('orders').update(patch).eq('id', id)
  if (error) {
    // Colonne « carrier » absente (step6 pas exécuté) : on enregistre quand même le suivi
    const { carrier: _omit, ...rest } = patch; void _omit
    await ctx.admin.from('orders').update(rest).eq('id', id)
  }
  return NextResponse.json({ ok: true, tracking_number: tracking, carrier })
}
