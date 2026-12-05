'use client'

import { useEffect, useState } from 'react'
import { CheckCheck, ExternalLink, Truck, MapPin, MessageCircle, Package, Phone, RefreshCw } from 'lucide-react'
import { notify } from '@/lib/toast'
import { ORDER_STATUS } from '@/lib/orders'
import { BORDER, CHARCOAL, Card, MUTED, SAND, ghostButton, inputStyle } from './ui'

type Item = { ref: string; name: string; qty: number; price: number; color?: string; size?: string }
type Order = {
  id: string; number: string; customer_name: string; phone: string; city: string; address: string; items: Item[]
  subtotal: number; shipping: number; total: number; status: string; tracking_number: string; source: string; created_at: string; whatsapp_sent_at?: string | null; carrier_city_id?: number | null
}

const STATUS_COLORS: Record<string, string> = {
  en_attente: '#fbbf24', confirmee: '#60a5fa', expediee: SAND, livree: '#4ade80', annulee: '#f87171', retournee: '#f87171',
}

const fmtDate = (d: string) => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const localPhone = (p: string) => '0' + p.replace(/^212/, '')

/** Lien WhatsApp avec un message de confirmation déjà rédigé (confirmation COD) */
function whatsappLink(o: Order, shop = 'Nova Store') {
  const lines = o.items.map(i => `- ${i.qty} × ${i.name}${i.color ? ` (${i.color}${i.size ? `, ${i.size}` : ''})` : i.size ? ` (${i.size})` : ''}`)
  const text = `Bonjour ${o.customer_name}, ici ${shop}.\nNous confirmons votre commande ${o.number} :\n${lines.join('\n')}\nTotal à payer à la livraison : ${Number(o.total)} DH${Number(o.shipping) ? ` (livraison ${Number(o.shipping)} DH incluse)` : ' (livraison gratuite)'}.\nAdresse : ${o.address}, ${o.city}.\nRépondez OUI pour confirmer. Merci !`
  return `https://wa.me/${o.phone}?text=${encodeURIComponent(text)}`
}

export default function OrdersTab() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [filter, setFilter] = useState('')
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`/api/admin/orders${filter ? `?status=${filter}` : ''}`).then(async r => {
      const data = await r.json()
      if (!r.ok) { setError(data.error || 'Erreur'); setOrders([]); return }
      setError(''); setOrders(data.orders)
    })
  }, [filter, version])

  const update = async (o: Order, patch: Partial<Pick<Order, 'status' | 'tracking_number'>>) => {
    const r = await fetch('/api/admin/orders', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: o.id, ...patch }) })
    if (!r.ok) return notify.error((await r.json()).error || 'Mise à jour impossible')
    setOrders(list => list?.map(x => x.id === o.id ? { ...x, ...patch } : x) ?? null)
    notify.success(patch.status ? `${o.number} : ${ORDER_STATUS[patch.status]}` : 'Numéro de suivi enregistré')
  }

  const [sending, setSending] = useState('')
  const sendWhatsapp = async (o: Order) => {
    setSending(o.id)
    const r = await fetch('/api/admin/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: o.id }) })
    setSending('')
    if (!r.ok) return notify.error((await r.json()).error || 'Envoi impossible')
    setOrders(list => list?.map(x => x.id === o.id ? { ...x, whatsapp_sent_at: new Date().toISOString() } : x) ?? null)
    notify.success(`Confirmation envoyée sur WhatsApp à ${o.customer_name}`)
  }

  const [cityIds, setCityIds] = useState<Record<string, string>>({})
  const ship = async (o: Order) => {
    const cityId = cityIds[o.id] ?? (o.carrier_city_id ? String(o.carrier_city_id) : '')
    if (!cityId) return notify.error('Indiquez l’ID de la ville Ozon Express')
    setSending(o.id)
    const r = await fetch('/api/admin/orders/ship', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: o.id, cityId }) })
    const data = await r.json()
    setSending('')
    if (!r.ok) return notify.error(data.error || 'Expédition impossible')
    setOrders(list => list?.map(x => x.id === o.id ? { ...x, status: 'expediee', tracking_number: data.tracking_number } : x) ?? null)
    notify.success(`${o.number} expédiée : suivi ${data.tracking_number}`)
  }

  const counts = (orders ?? []).reduce<Record<string, number>>((acc, o) => ({ ...acc, [o.status]: (acc[o.status] ?? 0) + 1 }), {})

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {[['', 'Toutes'], ...Object.entries(ORDER_STATUS)].map(([key, label]) => (
          <button key={key} onClick={() => { setOrders(null); setFilter(key) }} style={{
            padding: '7px 12px', borderRadius: '999px', fontSize: '13px', cursor: 'pointer',
            background: filter === key ? SAND : 'rgba(255,255,255,0.04)', color: filter === key ? CHARCOAL : MUTED,
            border: filter === key ? 'none' : BORDER, fontWeight: filter === key ? 600 : 400,
          }}>
            {key ? label.split(',')[0] : label}{!filter && key && counts[key] ? ` · ${counts[key]}` : ''}
          </button>
        ))}
        <button onClick={() => { setOrders(null); setVersion(v => v + 1) }} style={{ ...ghostButton, marginLeft: 'auto' }}>
          <RefreshCw size={13} /> Actualiser
        </button>
      </div>

      {error && <p style={{ color: '#f87171', fontSize: '14px' }}>{error.includes('orders') ? 'Exécutez supabase/step4_orders.sql dans Supabase.' : error}</p>}
      {!orders && <p style={{ color: MUTED }}>Chargement…</p>}
      {orders && !orders.length && !error && (
        <Card style={{ textAlign: 'center', color: MUTED, padding: '40px' }}>
          <Package size={28} style={{ marginBottom: '8px' }} /><div>Aucune commande pour le moment.</div>
        </Card>
      )}

      {orders?.map(o => (
        <Card key={o.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr) 220px', gap: '20px', alignItems: 'start' }}>
          <div style={{ display: 'grid', gap: '6px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, color: SAND }}>{o.number}</span>
              <span style={{ fontSize: '12px', color: MUTED }}>{fmtDate(o.created_at)} · via {o.source}</span>
            </div>
            {o.items.map((i, k) => (
              <div key={k} style={{ fontSize: '13.5px' }}>
                {i.qty} × {i.name} <span style={{ color: MUTED }}>({i.ref}{i.color ? `, ${i.color}` : ''}{i.size ? `, ${i.size}` : ''})</span>
              </div>
            ))}
            <div style={{ fontSize: '13px', color: MUTED }}>
              Sous-total {Number(o.subtotal)} DH · Livraison {Number(o.shipping) ? `${Number(o.shipping)} DH` : 'gratuite'} ·{' '}
              <strong style={{ color: 'white' }}>Total {Number(o.total)} DH</strong>
            </div>
          </div>

          <div style={{ display: 'grid', gap: '6px', fontSize: '13.5px', minWidth: 0 }}>
            <div style={{ fontWeight: 600 }}>{o.customer_name}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: MUTED }}><Phone size={13} /> {localPhone(o.phone)}</div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: MUTED }}><MapPin size={13} style={{ marginTop: '3px', flexShrink: 0 }} /> {o.address}, {o.city}</div>
          </div>

          <div style={{ display: 'grid', gap: '8px' }}>
            <select value={o.status} onChange={e => update(o, { status: e.target.value })} style={{
              ...inputStyle, padding: '8px 10px', cursor: 'pointer', color: STATUS_COLORS[o.status] ?? 'white', background: CHARCOAL,
            }}>
              {Object.entries(ORDER_STATUS).map(([k, label]) => <option key={k} value={k} style={{ color: 'white' }}>{label}</option>)}
            </select>
            <input defaultValue={o.tracking_number} placeholder="N° de suivi" style={{ ...inputStyle, padding: '8px 10px', fontSize: '13px' }}
              onBlur={e => { if (e.target.value.trim() !== o.tracking_number) update(o, { tracking_number: e.target.value.trim() }) }} />
            {o.status === 'confirmee' && !o.tracking_number && (
              <div style={{ display: 'flex', gap: '6px' }}>
                <input value={cityIds[o.id] ?? (o.carrier_city_id ? String(o.carrier_city_id) : '')} inputMode="numeric"
                  onChange={e => setCityIds(m => ({ ...m, [o.id]: e.target.value.replace(/\D/g, '') }))}
                  placeholder="ID ville" title="ID de la ville dans votre espace Ozon Express"
                  style={{ ...inputStyle, padding: '8px 10px', fontSize: '13px', width: '82px' }} />
                <button onClick={() => ship(o)} disabled={sending === o.id} style={{ ...ghostButton, flex: 1, justifyContent: 'center', padding: '8px 10px' }}>
                  <Truck size={14} /> {sending === o.id ? 'Envoi…' : 'Expédier (Ozon)'}
                </button>
              </div>
            )}
            {o.status === 'en_attente' && (
              <>
                <button onClick={() => sendWhatsapp(o)} disabled={sending === o.id} style={{ ...ghostButton, justifyContent: 'center', padding: '8px 10px' }}>
                  <MessageCircle size={14} /> {sending === o.id ? 'Envoi…' : o.whatsapp_sent_at ? 'Renvoyer la confirmation' : 'Envoyer la confirmation'}
                </button>
                {o.whatsapp_sent_at && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: MUTED }}>
                    <CheckCheck size={13} /> Envoyée le {fmtDate(o.whatsapp_sent_at)}, en attente de réponse
                  </span>
                )}
                <a href={whatsappLink(o)} target="_blank" rel="noreferrer" style={{ fontSize: '11.5px', color: MUTED, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <ExternalLink size={12} /> Ouvrir dans WhatsApp
                </a>
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}
