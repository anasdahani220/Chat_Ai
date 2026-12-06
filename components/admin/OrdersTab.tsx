'use client'

import { useEffect, useState } from 'react'
import { Archive, ArchiveRestore, CheckCheck, Copy, ExternalLink, Pencil, FileText, Printer, Truck, MapPin, MessageCircle, Package, Phone, RefreshCw } from 'lucide-react'
import { notify } from '@/lib/toast'
import { ORDER_STATUS } from '@/lib/orders'
import { guessOzonCity } from '@/lib/ozon-cities'
import { carrierCities, carrierInfo, carrierName } from '@/lib/carriers/catalog'
import { BORDER, CHARCOAL, Card, MUTED, SAND, ghostButton, inputStyle, LoadError, Skeleton } from './ui'
import { locale, t } from '@/lib/i18n'

type Item = { ref: string; name: string; qty: number; price: number; color?: string; size?: string }
type Order = {
  id: string; number: string; customer_name: string; phone: string; city: string; address: string; items: Item[]
  subtotal: number; shipping: number; total: number; status: string; tracking_number: string; source: string; created_at: string; whatsapp_sent_at?: string | null; carrier_city_id?: number | null; delivery_note_ref?: string; carrier?: string; archived_at?: string | null
}

const STATUS_COLORS: Record<string, string> = {
  en_attente: 'var(--nv-warning)', confirmee: 'var(--nv-info)', expediee: SAND, livree: 'var(--nv-success)', annulee: 'var(--nv-danger)', retournee: 'var(--nv-danger)',
}

const fmtDate = (d: string) => new Date(d).toLocaleString(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
/** « ZAGORA (1033) » ou « ZAGORA » → '1033' (dans la liste du transporteur) */
function parseCity(text: string, carrier: string): string | null {
  const list = carrierCities(carrier)
  const m = text.match(/\(([^()]+)\)\s*$/)
  if (m && list.some(([i]) => i === m[1])) return m[1]
  const needle = text.trim().toLowerCase()
  return list.find(([, n]) => n.toLowerCase() === needle)?.[0] ?? null
}
const cityText = (carrier: string, id: string) => {
  const name = carrierCities(carrier).find(([i]) => i === id)?.[1]
  return name ? `${name} (${id})` : ''
}

const localPhone = (p: string) => '0' + p.replace(/^212/, '')

/** Lien WhatsApp avec un message de confirmation déjà rédigé (confirmation COD) */
function whatsappLink(o: Order, shop = 'Nova Store') { // message au client : reste en français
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
    fetch(`/api/admin/orders${filter === 'archived' ? '?archived=1' : filter ? `?status=${filter}` : ''}`).then(async r => {
      const data = await r.json()
      if (!r.ok) { setError(data.error || 'Erreur'); setOrders([]); return }
      setError(''); setOrders(data.orders)
    })
  }, [filter, version])

  const update = async (o: Order, patch: Partial<Pick<Order, 'status' | 'tracking_number'>>) => {
    const r = await fetch('/api/admin/orders', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: o.id, ...patch }) })
    if (!r.ok) return notify.error((await r.json()).error || t('Mise à jour impossible'))
    setOrders(list => list?.map(x => x.id === o.id ? { ...x, ...patch } : x) ?? null)
    notify.success(patch.status ? `${o.number} : ${t(ORDER_STATUS[patch.status])}` : t('Numéro de suivi enregistré'))
  }

  const [sending, setSending] = useState('')
  const sendWhatsapp = async (o: Order) => {
    setSending(o.id)
    const r = await fetch('/api/admin/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: o.id }) })
    setSending('')
    if (!r.ok) return notify.error((await r.json()).error || t('Envoi impossible'))
    setOrders(list => list?.map(x => x.id === o.id ? { ...x, whatsapp_sent_at: new Date().toISOString() } : x) ?? null)
    notify.success(t('Confirmation envoyée sur WhatsApp à {name}', { name: o.customer_name }))
  }

  // Transporteurs connectés (page Livraison) ; le premier est celui par défaut
  const [carriers, setCarriers] = useState<string[] | null>(null)
  useEffect(() => {
    fetch('/api/admin/carriers').then(r => r.json()).then(d => {
      const ready = ((d.carriers ?? []) as { id: string; ready: boolean; isDefault: boolean }[]).filter(c => c.ready)
      setCarriers(ready.sort((a, b) => Number(b.isDefault) - Number(a.isDefault)).map(c => c.id))
    }).catch(() => setCarriers([]))
  }, [])
  const FINAL = ['livree', 'annulee', 'retournee']
  const archive = async (list: Order[], archived: boolean) => {
    setSending(list.length === 1 ? list[0].id : 'archive')
    const results = await Promise.all(list.map(o => fetch('/api/admin/orders', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: o.id, archived }) })
      .then(async r => r.ok ? '' : ((await r.json().catch(() => ({}))).error || t('Erreur')))))
    setSending('')
    const failed = results.find(Boolean)
    const done = list.filter((_, i) => !results[i])
    if (done.length) {
      setOrders(all => all?.filter(x => !done.some(o => o.id === x.id)) ?? null)
      notify.success(archived
        ? (done.length > 1 ? t('{n} commandes archivées', { n: done.length }) : t('{n} archivée', { n: done[0].number }))
        : t('{n} restaurée', { n: done[0].number }))
    }
    if (failed) notify.error(failed)
  }
  const [carrierFor, setCarrierFor] = useState<Record<string, string>>({})
  const [manual, setManual] = useState<Record<string, boolean>>({}) // saisie manuelle du n° de suivi
  const carrierOf = (o: Order) => carrierFor[o.id] ?? carriers?.[0] ?? ''

  const [cityIds, setCityIds] = useState<Record<string, string>>({})
  /** Texte du champ ville : saisie de l'admin, sinon ville devinée depuis l'adresse du client */
  const cityLabel = (o: Order) => {
    if (cityIds[o.id] !== undefined) return cityIds[o.id]
    const carrier = carrierOf(o)
    if (carrier !== 'ozon') return ''
    const id = o.carrier_city_id ?? guessOzonCity(o.city)
    return id ? cityText(carrier, String(id)) : ''
  }
  const ship = async (o: Order) => {
    const carrier = carrierOf(o)
    if (!carrier) return notify.error(t('Aucun transporteur connecté : ouvrez la page Livraison'))
    const cityId = parseCity(cityLabel(o), carrier)
    if (!cityId) return notify.error(t('Choisissez la ville dans la liste {c}', { c: carrierName(carrier) }))
    setSending(o.id)
    const r = await fetch('/api/admin/orders/ship', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: o.id, cityId, carrier }) })
    const data = await r.json()
    setSending('')
    if (!r.ok) return notify.error(data.error || t('Expédition impossible'))
    setOrders(list => list?.map(x => x.id === o.id ? { ...x, status: 'expediee', tracking_number: data.tracking_number, carrier } : x) ?? null)
    notify.success(t('{n} expédiée : suivi {s}', { n: o.number, s: data.tracking_number }))
  }

  type Links = { bon: string; a4: string; ticket10: string }
  /** Crée (ou réutilise) le bon de livraison Ozon puis ouvre le PDF demandé dans un nouvel onglet */
  const printTickets = async (list: Order[], format: keyof Links = 'ticket10') => {
    const tab = window.open('', '_blank') // ouvert tout de suite pour éviter le blocage des pop-ups
    setSending(list.length === 1 ? list[0].id : 'batch')
    const r = await fetch('/api/admin/orders/ticket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: list.map(o => o.id) }) })
    const raw = await r.text()
    let data: { error?: string; ref?: string; links?: Links; reused?: boolean; count?: number } = {}
    try { data = JSON.parse(raw) } catch { data = { error: t('Réponse inattendue du serveur ({s})', { s: r.status }) } }
    setSending('')
    if (!r.ok || !data.links) { tab?.close(); return notify.error(data.error || t('Ticket impossible')) }
    setOrders(all => all?.map(x => list.some(o => o.id === x.id) && x.tracking_number && !x.delivery_note_ref ? { ...x, delivery_note_ref: data.ref } : x) ?? null)
    const url = data.links[format]
    if (tab) tab.location.href = url; else window.open(url, '_blank')
    if (!data.reused) notify.success((data.count ?? 0) > 1 ? t('Bon de livraison {r} créé ({n} colis)', { r: data.ref ?? '', n: data.count ?? 0 }) : t('Bon de livraison {r} créé', { r: data.ref ?? '' }))
  }
  const noteLinks = (ref: string): Links => {
    const q = `dn-ref=${encodeURIComponent(ref)}`
    return {
      bon: `https://client.ozoneexpress.ma/pdf-delivery-note?${q}`,
      a4: `https://client.ozoneexpress.ma/pdf-delivery-note-tickets?${q}`,
      ticket10: `https://client.ozoneexpress.ma/pdf-delivery-note-tickets-4-4?${q}`,
    }
  }
  const shipper = (o: Order) => o.carrier || 'ozon' // colis d'avant la page Livraison : Ozon
  const hasLabels = (o: Order) => !!carrierInfo(shipper(o))?.features.labels
  // Un bon de livraison par transporteur : on regroupe ceux du premier transporteur concerné
  const printable = (orders ?? []).filter(o => o.tracking_number && !o.delivery_note_ref && o.status === 'expediee' && hasLabels(o))
  const toPrint = printable.filter(o => shipper(o) === (printable[0] && shipper(printable[0])))

  const showArchiveAll = filter === '' && (orders ?? []).some(o => o.status === 'livree')
  const counts = (orders ?? []).reduce<Record<string, number>>((acc, o) => ({ ...acc, [o.status]: (acc[o.status] ?? 0) + 1 }), {})

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {[['', 'Toutes'], ...Object.entries(ORDER_STATUS), ['archived', 'Archivées']].map(([key, label]) => (
          <button key={key} onClick={() => { setOrders(null); setFilter(key) }} style={{
            padding: '7px 12px', borderRadius: '999px', fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap',
            background: filter === key ? SAND : 'var(--nv-raise)', color: filter === key ? 'var(--nv-ink)' : MUTED,
            border: filter === key ? 'none' : BORDER, fontWeight: filter === key ? 600 : 400,
          }}>
            {key === 'archived' && <Archive size={12} style={{ marginRight: 5 }} />}{key && key !== 'archived' ? t(label).split(',')[0] : t(label)}{!filter && key && counts[key] ? ` · ${counts[key]}` : ''}
          </button>
        ))}
        {showArchiveAll && (
          <button onClick={() => archive((orders ?? []).filter(o => o.status === 'livree'), true)} disabled={sending === 'archive'}
            style={{ ...ghostButton, marginLeft: 'auto' }} title={t('Retire les commandes livrées de la liste (elles restent dans « Archivées »)')}>
            <Archive size={13} /> {sending === 'archive' ? t('Archivage…') : t('Archiver les livrées ({n})', { n: (orders ?? []).filter(o => o.status === 'livree').length })}
          </button>
        )}
        {toPrint.length > 0 && (
          <button onClick={() => printTickets(toPrint)} disabled={sending === 'batch'} style={{ ...ghostButton, marginLeft: showArchiveAll ? 0 : 'auto' }}
            title={t("Un seul bon de livraison pour tous les colis expédiés qui n'en ont pas encore")}>
            <Printer size={13} /> {sending === 'batch' ? t('Création…') : t('Tickets des colis expédiés ({n})', { n: toPrint.length })}
          </button>
        )}
        <button onClick={() => { setOrders(null); setVersion(v => v + 1) }} style={{ ...ghostButton, marginLeft: toPrint.length || showArchiveAll ? 0 : 'auto' }}>
          <RefreshCw size={13} /> {t('Actualiser')}
        </button>
      </div>

      {(carriers ?? []).map(c => (
        <datalist key={c} id={`cities-${c}`}>
          {carrierCities(c).map(([id, name]) => <option key={id} value={`${name} (${id})`} />)}
        </datalist>
      ))}

      {error && <LoadError message={error.includes('orders') ? t('Table des commandes absente : exécutez supabase/step4_orders.sql dans Supabase.') : error} onRetry={() => { setOrders(null); setVersion(v => v + 1) }} />}
      {!orders && <div style={{ display: 'grid', gap: '12px' }} aria-busy="true"><Skeleton h={120} r={16} /><Skeleton h={120} r={16} /></div>}
      {orders && !orders.length && !error && (
        <Card style={{ textAlign: 'center', color: MUTED, padding: '40px' }}>
          <Package size={28} style={{ marginBottom: '8px' }} /><div>{filter === 'archived' ? t('Aucune commande archivée.') : t("Aucune commande pour le moment.")}</div>
        </Card>
      )}

      {orders?.map(o => (
        <Card key={o.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr) 270px', gap: '20px', alignItems: 'start' }}>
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
              <strong style={{ color: 'var(--nv-text)' }}>{t("Total")} {Number(o.total)} DH</strong>
            </div>
          </div>

          <div style={{ display: 'grid', gap: '6px', fontSize: '13.5px', minWidth: 0 }}>
            <div style={{ fontWeight: 600 }}>{o.customer_name}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: MUTED }}><Phone size={13} /> {localPhone(o.phone)}</div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: MUTED }}><MapPin size={13} style={{ marginTop: '3px', flexShrink: 0 }} /> {o.address}, {o.city}</div>
          </div>

          <div style={{ display: 'grid', gap: '8px' }}>
            <select value={o.status} onChange={e => update(o, { status: e.target.value })} style={{
              ...inputStyle, padding: '8px 10px', cursor: 'pointer', color: STATUS_COLORS[o.status] ?? 'var(--nv-text)', background: 'var(--nv-menu-bg)',
            }}>
              {Object.entries(ORDER_STATUS).map(([k, label]) => <option key={k} value={k} style={{ color: 'var(--nv-text)' }}>{t(label)}</option>)}
            </select>
            {manual[o.id] ? (
              <input autoFocus defaultValue={o.tracking_number} placeholder={t('N° de suivi donné par le transporteur')} aria-label={t('N° de suivi')}
                style={{ ...inputStyle, padding: '8px 10px', fontSize: '13px' }}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setManual(m => ({ ...m, [o.id]: false })) }}
                onBlur={e => {
                  const v = e.target.value.trim()
                  setManual(m => ({ ...m, [o.id]: false }))
                  if (v !== o.tracking_number) update(o, { tracking_number: v })
                }} />
            ) : o.tracking_number ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', borderRadius: '10px', border: BORDER, background: 'var(--nv-raise)', fontSize: '13px', minWidth: 0 }}>
                <Truck size={14} color={SAND} style={{ flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '11.5px', color: MUTED }}>{carrierName(shipper(o))}</div>
                  <div className="nv-num" style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.tracking_number}</div>
                </div>
                <button type="button" className="nv-icon-btn" aria-label={t('Copier le n° de suivi')} title={t('Copier')} style={{ width: 28, height: 28 }}
                  onClick={async () => { try { await navigator.clipboard.writeText(o.tracking_number); notify.success(t('Copié')) } catch { notify.error(t('Copie impossible')) } }}>
                  <Copy size={13} />
                </button>
                <button type="button" className="nv-icon-btn" aria-label={t('Modifier le n° de suivi')} title={t('Modifier')} style={{ width: 28, height: 28 }}
                  onClick={() => setManual(m => ({ ...m, [o.id]: true }))}>
                  <Pencil size={13} />
                </button>
              </div>
            ) : null}
            {o.status === 'confirmee' && !o.tracking_number && carriers && (carriers.length === 0 ? (
              <a href="/livraison" style={{ ...ghostButton, justifyContent: 'center', textDecoration: 'none', padding: '8px 10px' }}>
                <Truck size={14} /> {t('Connecter un transporteur')}
              </a>
            ) : (
              <div style={{ display: 'grid', gap: '6px' }}>
                {carriers.length > 1 && (
                  <select value={carrierOf(o)} aria-label={t('Transporteur')}
                    onChange={e => { const v = e.target.value; setCarrierFor(m => ({ ...m, [o.id]: v })); setCityIds(m => { const n = { ...m }; delete n[o.id]; return n }) }}
                    style={{ ...inputStyle, padding: '8px 10px', fontSize: '13px', cursor: 'pointer', background: 'var(--nv-menu-bg)' }}>
                    {carriers.map(c => <option key={c} value={c}>{carrierName(c)}</option>)}
                  </select>
                )}
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input value={cityLabel(o)} list={`cities-${carrierOf(o)}`}
                    onChange={e => setCityIds(m => ({ ...m, [o.id]: e.target.value }))}
                    placeholder={t('Ville {c}…', { c: carrierName(carrierOf(o)) })} title={t('Ville de livraison chez {c} (tapez pour chercher)', { c: carrierName(carrierOf(o)) })}
                    style={{ ...inputStyle, padding: '8px 10px', fontSize: '13px', flex: 1, minWidth: 0,
                      borderColor: cityLabel(o) && !parseCity(cityLabel(o), carrierOf(o)) ? 'var(--nv-danger)' : undefined }} />
                  <button onClick={() => ship(o)} disabled={sending === o.id} title={t('Expédier avec {c}', { c: carrierName(carrierOf(o)) })}
                    style={{ ...ghostButton, flexShrink: 0, justifyContent: 'center', padding: '8px 10px' }}>
                    <Truck size={14} /> {sending === o.id ? t('Envoi…') : t('Expédier')}
                  </button>
                </div>
              </div>
            ))}
            {['confirmee', 'expediee'].includes(o.status) && !o.tracking_number && !manual[o.id] && (
              <button type="button" onClick={() => setManual(m => ({ ...m, [o.id]: true }))}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: '11.5px', color: MUTED, textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
                {t('Colis déjà créé chez le transporteur ? Saisir son n° de suivi')}
              </button>
            )}
            {o.tracking_number && hasLabels(o) && ['expediee', 'livree', 'retournee'].includes(o.status) && (
              <div style={{ display: 'grid', gap: '5px' }}>
                {o.delivery_note_ref ? (
                  <a href={noteLinks(o.delivery_note_ref).ticket10} target="_blank" rel="noreferrer"
                    style={{ ...ghostButton, justifyContent: 'center', textDecoration: 'none', padding: '8px 10px' }}>
                    <Printer size={14} /> {t('Imprimer le ticket')}
                  </a>
                ) : (
                  <button onClick={() => printTickets([o])} disabled={sending === o.id} style={{ ...ghostButton, justifyContent: 'center', padding: '8px 10px' }}>
                    <Printer size={14} /> {sending === o.id ? t('Création du bon…') : t('Imprimer le ticket')}
                  </button>
                )}
                {o.delivery_note_ref && (
                  <div style={{ display: 'flex', gap: '12px', fontSize: '11.5px' }}>
                    <a href={noteLinks(o.delivery_note_ref).a4} target="_blank" rel="noreferrer" style={{ color: MUTED, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <FileText size={12} /> {t('Tickets A4')}
                    </a>
                    <a href={noteLinks(o.delivery_note_ref).bon} target="_blank" rel="noreferrer" style={{ color: MUTED, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <FileText size={12} /> {t("Bon")} {o.delivery_note_ref}
                    </a>
                  </div>
                )}
              </div>
            )}
            {filter === 'archived' ? (
              <button onClick={() => archive([o], false)} disabled={sending === o.id} style={{ ...ghostButton, justifyContent: 'center', padding: '8px 10px' }}>
                <ArchiveRestore size={14} /> {t('Restaurer')}
              </button>
            ) : FINAL.includes(o.status) && (
              <button onClick={() => archive([o], true)} disabled={sending === o.id}
                style={{ ...ghostButton, justifyContent: 'center', padding: '8px 10px', background: 'transparent', color: MUTED }}>
                <Archive size={14} /> {t('Archiver')}
              </button>
            )}
            {o.status === 'en_attente' && (
              <>
                <button onClick={() => sendWhatsapp(o)} disabled={sending === o.id} style={{ ...ghostButton, justifyContent: 'center', padding: '8px 10px' }}>
                  <MessageCircle size={14} /> {sending === o.id ? t('Envoi…') : o.whatsapp_sent_at ? t('Renvoyer la confirmation') : t('Envoyer la confirmation')}
                </button>
                {o.whatsapp_sent_at && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: MUTED }}>
                    <CheckCheck size={13} /> {t("Envoyée le")} {fmtDate(o.whatsapp_sent_at)}, en attente de réponse
                  </span>
                )}
                <a href={whatsappLink(o)} target="_blank" rel="noreferrer" style={{ fontSize: '11.5px', color: MUTED, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <ExternalLink size={12} /> {t('Ouvrir dans WhatsApp')}
                </a>
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}
