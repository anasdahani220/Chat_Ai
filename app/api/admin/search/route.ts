import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'

/** Recherche rapide (Ctrl+K) : commandes, produits, conversations WhatsApp */
export async function GET(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const q = (req.nextUrl.searchParams.get('q') || '').trim().slice(0, 60)
  if (q.length < 2) return NextResponse.json({ results: [] })
  const like = `%${q.replace(/[%_,()]/g, ' ')}%`
  const digits = q.replace(/\D/g, '').replace(/^0/, '')

  const [orders, products, wa] = await Promise.all([
    ctx.admin.from('orders').select('number, customer_name, city, total, status')
      .or(`number.ilike.${like},customer_name.ilike.${like},city.ilike.${like}${digits.length >= 4 ? `,phone.ilike.%${digits}%` : ''}`).order('created_at', { ascending: false }).limit(5),
    ctx.admin.from('products').select('ref, name, price, in_stock').or(`ref.ilike.${like},name.ilike.${like}`).limit(5),
    digits.length >= 4
      ? ctx.admin.from('whatsapp_messages').select('phone').ilike('phone', `%${digits}%`).limit(50)
      : Promise.resolve({ data: [] as { phone: string }[] }),
  ])
  const phones = [...new Set((wa.data || []).map(r => r.phone))].slice(0, 5)

  return NextResponse.json({
    results: [
      ...(orders.data || []).map(o => ({ kind: 'order', title: o.number, detail: `${o.customer_name} · ${o.city} · ${Number(o.total)} DH`, href: '/commandes', status: o.status })),
      ...(products.data || []).map(p => ({ kind: 'product', title: `${p.ref} · ${p.name}`, detail: `${Number(p.price)} DH${p.in_stock ? '' : ' · rupture'}`, href: '/catalogue' })),
      ...phones.map(ph => ({ kind: 'conversation', title: '0' + ph.replace(/^212/, ''), detail: 'WhatsApp', href: '/conversations' })),
    ],
  })
}
