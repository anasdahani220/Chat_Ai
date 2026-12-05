import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { addParcel, findTracking, ozonError, ozonReady } from '@/lib/ozon'
import { OZON_CITIES } from '@/lib/ozon-cities'

/** Crée le colis chez Ozon Express pour une commande confirmée */
export async function POST(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!ozonReady()) return NextResponse.json({ error: 'Ajoutez OZON_CUSTOMER_ID et OZON_API_KEY dans .env.local' }, { status: 400 })
  const { id, cityId } = await req.json()
  const city = Number(cityId)
  if (!Number.isInteger(city) || !OZON_CITIES.some(([id]) => id === city)) return NextResponse.json({ error: 'Ville Ozon Express inconnue' }, { status: 400 })

  const { data: o } = await ctx.admin.from('orders')
    .select('number, customer_name, phone, city, address, total, items, status, tracking_number').eq('id', id).maybeSingle()
  if (!o) return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 })
  if (o.status !== 'confirmee') return NextResponse.json({ error: 'Seules les commandes confirmées peuvent être expédiées' }, { status: 400 })
  if (o.tracking_number) return NextResponse.json({ error: `Déjà expédiée (${o.tracking_number})` }, { status: 400 })

  const items = o.items as { ref: string; name: string; qty: number }[]
  const result = await addParcel({
    receiver: o.customer_name,
    phone: '0' + String(o.phone).replace(/^212/, ''),
    cityId: city,
    address: `${o.address}, ${o.city}`,
    price: Number(o.total),
    note: `Commande ${o.number}`,
    nature: items.map(i => `${i.qty} x ${i.name}`).join(', '),
  })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 })

  const providerError = ozonError(result.data)
  if (providerError) return NextResponse.json({ error: `Ozon : ${providerError}` }, { status: 502 })
  const tracking = findTracking(result.data)
  if (!tracking) {
    console.error('Ozon add-parcel sans numéro de suivi :', JSON.stringify(result.data).slice(0, 500))
    return NextResponse.json({ error: 'Ozon n’a pas renvoyé de numéro de suivi', provider: result.data }, { status: 502 })
  }
  const now = new Date().toISOString()
  await ctx.admin.from('orders').update({ tracking_number: tracking, status: 'expediee', carrier_city_id: city, shipped_at: now, updated_at: now }).eq('id', id)
  return NextResponse.json({ ok: true, tracking_number: tracking })
}
