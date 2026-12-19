'use client'

import { useEffect, useRef, useState } from 'react'
import { Archive, ArchiveRestore, Search, SlidersHorizontal, X, CheckCheck, Copy, ExternalLink, Pencil, FileText, Printer, Truck, MapPin, MessageCircle, Package, Phone, RefreshCw } from 'lucide-react'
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
function parseCity(text: string, list: [string, string][]): string | null {
  if (!list.length) return /^\d+$/.test(text.trim()) ? text.trim() : null // pas de liste : identifiant saisi
  const m = text.match(/\(([^()]+)\)\s*$/)
  if (m && list.some(([i]) => i === m[1])) return m[1]
  const needle = text.trim().toLowerCase()
  return list.find(([, n]) => n.toLowerCase() === needle)?.[0] ?? null
}
const cityText = (list: [string, string][], id: string) => {
  const name = list.find(([i]) => i === id)?.[1]
  return name ? `${name} (${id})` : ''
}
const foldCity = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
/** Ville du client → ville du transporteur (nom identique, sinon « Ville - quartier ») */
function guessCity(list: [string, string][], city: string): string | null {
  const c = foldCity(city)
  if (!c) return null
  return (list.find(([, n]) => foldCity(n) === c) ?? list.find(([, n]) => foldCity(n).startsWith(c + ' ')))?.[0] ?? null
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
    fetch(`/api/admin/orders${filter === 'archived' ? '?archived=1' : ''}`).then(async r => {
      const data = await r.json()
      if (!r.ok) { setError(data.error || 'Erreur'); setOrders([]); return }
      setError(''); setOrders(data.orders)
    })
  }, [filter, version])

  const update = async (o: Order, patch: Partial<Pick<Order, 'status' | 'tracking_number'>>) => {
    const r = await fetch('/api/admin/orders', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: o.id, ...patch }) })
    if (!r.ok) return notify.error((await r.json()).error || t('Mise à jour impossible'))
    setOrders(list => list?.map(x => x.id === o.id ? { ...x, ...patch } : x) ?? null)
    if (patch.status) window.dispatchEvent(new Event('nv-notifications'))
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

  const [cityLists, setCityLists] = useState<Record<string, [string, string][]>>({})
  // Transporteurs connectés (page Livraison) ; le premier est celui par défaut
  const [carriers, setCarriers] = useState<string[] | null>(null)
  useEffect(() => {
    fetch('/api/admin/carriers').then(r => r.json()).then(d => {
      const ready = ((d.carriers ?? []) as { id: string; ready: boolean; isDefault: boolean }[]).filter(c => c.ready)
      const ids = ready.sort((a, b) => Number(b.isDefault) - Number(a.isDefault)).map(c => c.id)
      setCarriers(ids)
      // Villes chargées depuis le compte du transporteur (Sendit…)
      for (const id of ids) {
        if (carrierInfo(id)?.cities !== 'api') continue
        fetch(`/api/admin/carriers/cities?id=${id}`).then(r => r.json()).then(d => {
          if (Array.isArray(d.cities)) setCityLists(m => ({ ...m, [id]: d.cities }))
          else if (d.error) notify.error(d.error)
        }).catch(() => {})
      }
    }).catch(() => setCarriers([]))
  }, [])
  const citiesFor = (carrier: string) => cityLists[carrier] ?? carrierCities(carrier)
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
    const list = citiesFor(carrier)
    const id = carrier === 'ozon' ? (o.carrier_city_id ?? guessOzonCity(o.city)) : guessCity(list, o.city)
    return id ? cityText(list, String(id)) : ''
  }
  const ship = async (o: Order) => {
    const carrier = carrierOf(o)
    if (!carrier) return notify.error(t('Aucun transporteur connecté : ouvrez la page Livraison'))
    const cityId = parseCity(cityLabel(o), citiesFor(carrier))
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
  /** Liens d'un bon de livraison déjà créé, selon le transporteur du colis */
  const noteLinks = (o: Order): Links => {
    const ref = o.delivery_note_ref ?? ''
    if (shipper(o) === 'digylog') {
      const u = `/api/admin/carriers/print?carrier=digylog&ref=${encodeURIComponent(ref)}&kind=labels`
      return { ticket10: u, a4: u, bon: u }
    }
    if (shipper(o) === 'ameex') {
      const u = (kind: string) => `/api/admin/carriers/print?carrier=ameex&ref=${encodeURIComponent(ref)}&kind=${kind}`
      return { ticket10: u('Label_100_100'), a4: u('Label_A4'), bon: u('Note') }
    }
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

  // Recherche + filtres (appliqués sur la liste chargée)
  const [query, setQuery] = useState('')
  const [f, setF] = useState<Filters>(NO_FILTERS)
  const [panel, setPanel] = useState(false)
  const active = activeFilters(f)
  const visible = applyFilters(orders ?? [], f, query)

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div style={{ display: 'grid', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <label style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px', display: 'block' }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: MUTED, pointerEvents: 'none' }} />
            <input type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label={t('Rechercher une commande')}
              placeholder={t('Nom, téléphone, n° de commande, ville…')}
              style={{ ...inputStyle, height: '38px', padding: '0 12px 0 36px', fontSize: '13.5px', width: '100%' }} />
          </label>

          <div style={{ position: 'relative' }}>
            <button type="button" onClick={() => setPanel(v => !v)} aria-expanded={panel} aria-haspopup="dialog"
              style={{ ...ghostButton, height: '38px', padding: '0 12px', position: 'relative', ...(active.length ? { borderColor: 'var(--nv-sand-line)', color: 'var(--nv-sand)' } : {}) }}>
              <SlidersHorizontal size={15} /> {t('Filtres')}
              {active.length > 0 && <span style={{ minWidth: 18, height: 18, padding: '0 5px', borderRadius: 999, background: 'var(--nv-sand)', color: 'var(--nv-ink)', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{active.length}</span>}
            </button>
            {panel && <FiltersPanel value={f} counts={counts} onChange={setF} onClose={() => setPanel(false)} />}
          </div>

          <button type="button" onClick={() => { setOrders(null); setFilter(filter === 'archived' ? '' : 'archived') }} aria-pressed={filter === 'archived'}
            title={filter === 'archived' ? t('Revenir aux commandes en cours') : t('Voir les commandes archivées')}
            style={{ ...ghostButton, height: '38px', padding: '0 12px', ...(filter === 'archived' ? { background: 'var(--nv-sand)', color: 'var(--nv-ink)', borderColor: 'transparent' } : {}) }}>
            <Archive size={15} /> {t('Archivées')}
          </button>

          <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {showArchiveAll && (
              <button onClick={() => archive((orders ?? []).filter(o => o.status === 'livree'), true)} disabled={sending === 'archive'}
                style={{ ...ghostButton, height: '38px' }} title={t('Retire les commandes livrées de la liste (elles restent dans « Archivées »)')}>
                <Archive size={14} /> {sending === 'archive' ? t('Archivage…') : t('Archiver les livrées ({n})', { n: (orders ?? []).filter(o => o.status === 'livree').length })}
              </button>
            )}
            {toPrint.length > 0 && (
              <button onClick={() => printTickets(toPrint)} disabled={sending === 'batch'} style={{ ...ghostButton, height: '38px' }}
                title={t("Un seul bon de livraison pour tous les colis expédiés qui n'en ont pas encore")}>
                <Printer size={14} /> {sending === 'batch' ? t('Création…') : t('Tickets ({n})', { n: toPrint.length })}
              </button>
            )}
            <button onClick={() => { setOrders(null); setVersion(v => v + 1) }} aria-label={t('Actualiser')} title={t('Actualiser')}
              style={{ ...ghostButton, height: '38px', width: '38px', padding: 0, justifyContent: 'center' }}>
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        {(active.length > 0 || query) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '12.5px' }}>
            <span style={{ color: MUTED }}>{t('{n} commande(s)', { n: visible.length })}</span>
            {active.map(a => (
              <button key={a.key} type="button" onClick={() => setF(v => ({ ...v, ...a.clear }))} aria-label={t('Retirer le filtre {l}', { l: a.label })}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', height: '26px', padding: '0 8px 0 10px', borderRadius: 999, border: '1px solid var(--nv-sand-line)', background: 'var(--nv-sand-soft)', color: 'var(--nv-sand)', fontSize: '12.5px', cursor: 'pointer' }}>
                {a.label} <X size={12} />
              </button>
            ))}
            {active.length > 0 && (
              <button type="button" onClick={() => setF(NO_FILTERS)} style={{ background: 'none', border: 'none', color: MUTED, cursor: 'pointer', fontSize: '12.5px', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                {t('Tout effacer')}
              </button>
            )}
          </div>
        )}
      </div>

      {(carriers ?? []).map(c => (
        <datalist key={c} id={`cities-${c}`}>
          {citiesFor(c).map(([id, name]) => <option key={id} value={`${name} (${id})`} />)}
        </datalist>
      ))}

      {error && <LoadError message={error.includes('orders') ? t('Table des commandes absente : exécutez supabase/step4_orders.sql dans Supabase.') : error} onRetry={() => { setOrders(null); setVersion(v => v + 1) }} />}
      {!orders && <div style={{ display: 'grid', gap: '12px' }} aria-busy="true"><Skeleton h={120} r={16} /><Skeleton h={120} r={16} /></div>}
      {orders && orders.length > 0 && !visible.length && (
        <Card style={{ textAlign: 'center', color: MUTED, padding: '32px' }}>
          <div>{t('Aucune commande ne correspond à ces filtres.')}</div>
          <button type="button" onClick={() => { setF(NO_FILTERS); setQuery('') }} style={{ ...ghostButton, margin: '12px auto 0' }}>{t('Effacer les filtres')}</button>
        </Card>
      )}
      {orders && !orders.length && !error && (
        <Card style={{ textAlign: 'center', color: MUTED, padding: '40px' }}>
          <Package size={28} style={{ marginBottom: '8px' }} /><div>{filter === 'archived' ? t('Aucune commande archivée.') : t("Aucune commande pour le moment.")}</div>
        </Card>
      )}

      {visible.map(o => (
        <Card key={o.id} hover="glow" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr) 270px', gap: '20px', alignItems: 'start' }}>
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
                {carrierInfo(shipper(o))?.logo ? (
                  <span aria-hidden style={{ width: 26, height: 26, borderRadius: 7, flexShrink: 0, display: 'grid', placeItems: 'center', padding: 3, background: '#FFFDF9', border: '1px solid var(--nv-line)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={carrierInfo(shipper(o))!.logo} alt="" width={18} height={18} style={{ width: 18, height: 18, objectFit: 'contain', display: 'block' }} />
                  </span>
                ) : <Truck size={14} color={SAND} style={{ flexShrink: 0 }} />}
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
                    placeholder={citiesFor(carrierOf(o)).length ? t('Ville {c}…', { c: carrierName(carrierOf(o)) }) : t('ID de la ville {c}', { c: carrierName(carrierOf(o)) })} title={t('Ville de livraison chez {c} (tapez pour chercher)', { c: carrierName(carrierOf(o)) })}
                    style={{ ...inputStyle, padding: '8px 10px', fontSize: '13px', flex: 1, minWidth: 0,
                      borderColor: cityLabel(o) && !parseCity(cityLabel(o), citiesFor(carrierOf(o))) ? 'var(--nv-danger)' : undefined }} />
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
                  <a href={noteLinks(o).ticket10} target="_blank" rel="noreferrer"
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
                    <a href={noteLinks(o).a4} target="_blank" rel="noreferrer" style={{ color: MUTED, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <FileText size={12} /> {t('Tickets A4')}
                    </a>
                    <a href={noteLinks(o).bon} target="_blank" rel="noreferrer" style={{ color: MUTED, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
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

/* ───────────── Filtres ───────────── */
type Filters = { status: string; source: string; period: string; from: string; to: string; min: string; max: string; sort: string }
const NO_FILTERS: Filters = { status: '', source: '', period: '', from: '', to: '', min: '', max: '', sort: 'new' }

const SOURCES: [string, string][] = [['chat', 'App'], ['widget', 'Widget du site'], ['whatsapp', 'WhatsApp'], ['admin', 'Ajout manuel']]
const PERIODS: [string, string][] = [['today', 'Aujourd’hui'], ['7', '7 derniers jours'], ['30', '30 derniers jours'], ['custom', 'Dates précises']]
const SORTS: [string, string][] = [['new', 'Plus récentes'], ['old', 'Plus anciennes'], ['high', 'Montant décroissant'], ['low', 'Montant croissant']]

const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function applyFilters(list: Order[], f: Filters, query: string): Order[] {
  const q = fold(query.trim())
  const digits = query.replace(/\D/g, '')
  const now = new Date()
  const start = f.period === 'today' ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    : f.period === '7' || f.period === '30' ? now.getTime() - Number(f.period) * 864e5
      : f.period === 'custom' && f.from ? new Date(f.from + 'T00:00').getTime() : 0
  const end = f.period === 'custom' && f.to ? new Date(f.to + 'T23:59:59').getTime() : Infinity
  const min = f.min ? Number(f.min) : -Infinity, max = f.max ? Number(f.max) : Infinity
  const out = list.filter(o => {
    if (f.status && o.status !== f.status) return false
    if (f.source && o.source !== f.source) return false
    const at = new Date(o.created_at).getTime()
    if (at < start || at > end) return false
    const total = Number(o.total)
    if (total < min || total > max) return false
    if (q) {
      const hay = fold([o.number, o.customer_name, o.city, o.address, o.tracking_number, ...o.items.map(i => `${i.name} ${i.ref}`)].join(' '))
      const phone = o.phone.replace(/^212/, '0')
      if (!hay.includes(q) && !(digits.length >= 3 && (phone.includes(digits) || o.phone.includes(digits)))) return false
    }
    return true
  })
  const by: Record<string, (a: Order, b: Order) => number> = {
    new: (a, b) => b.created_at.localeCompare(a.created_at),
    old: (a, b) => a.created_at.localeCompare(b.created_at),
    high: (a, b) => Number(b.total) - Number(a.total),
    low: (a, b) => Number(a.total) - Number(b.total),
  }
  return out.sort(by[f.sort] ?? by.new)
}

function activeFilters(f: Filters): { key: string; label: string; clear: Partial<Filters> }[] {
  const out: { key: string; label: string; clear: Partial<Filters> }[] = []
  if (f.status) out.push({ key: 'status', label: t(ORDER_STATUS[f.status]).split(',')[0], clear: { status: '' } })
  if (f.source) out.push({ key: 'source', label: t(SOURCES.find(([k]) => k === f.source)?.[1] ?? f.source), clear: { source: '' } })
  if (f.period && f.period !== 'custom') out.push({ key: 'period', label: t(PERIODS.find(([k]) => k === f.period)![1]), clear: { period: '' } })
  if (f.period === 'custom' && (f.from || f.to)) out.push({ key: 'period', label: `${f.from || '…'} → ${f.to || '…'}`, clear: { period: '', from: '', to: '' } })
  if (f.min || f.max) out.push({ key: 'price', label: f.min && f.max ? `${f.min}–${f.max} DH` : f.min ? `≥ ${f.min} DH` : `≤ ${f.max} DH`, clear: { min: '', max: '' } })
  if (f.sort !== 'new') out.push({ key: 'sort', label: t(SORTS.find(([k]) => k === f.sort)![1]), clear: { sort: 'new' } })
  return out
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, height: 30, padding: '0 11px', borderRadius: 999, fontSize: 12.5, cursor: 'pointer', whiteSpace: 'nowrap',
      background: on ? 'var(--nv-sand)' : 'var(--nv-raise)', color: on ? 'var(--nv-ink)' : 'var(--nv-text-2)',
      border: on ? '1px solid transparent' : BORDER, fontWeight: on ? 600 : 400,
    }}>{children}</button>
  )
}

function FiltersPanel({ value, counts, onChange, onClose }: { value: Filters; counts: Record<string, number>; onChange: (f: Filters) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.parentElement?.contains(e.target as Node)) onClose() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [onClose])
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch })
  const toggle = (k: keyof Filters, v: string) => set({ [k]: value[k] === v ? '' : v })
  const section = (title: string, children: React.ReactNode) => (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: MUTED, textTransform: 'uppercase', letterSpacing: '.04em' }}>{title}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{children}</div>
    </div>
  )
  const field: React.CSSProperties = { ...inputStyle, height: 34, padding: '0 10px', fontSize: 13, flex: 1, minWidth: 0 }

  return (
    <div ref={ref} role="dialog" aria-label={t('Filtres')} style={{
      position: 'absolute', top: 'calc(100% + 8px)', left: 0, zIndex: 50, width: 'min(380px, calc(100vw - 32px))', maxHeight: '70vh', overflowY: 'auto',
      display: 'grid', gap: 16, padding: 16, borderRadius: 14, background: 'var(--nv-menu-bg)', border: '1px solid var(--nv-line-strong)', boxShadow: '0 18px 50px var(--nv-shadow)',
    }}>
      {section(t('Statut'), Object.entries(ORDER_STATUS).map(([k, label]) => (
        <Chip key={k} on={value.status === k} onClick={() => toggle('status', k)}>{t(label).split(',')[0]}{counts[k] ? ` · ${counts[k]}` : ''}</Chip>
      )))}
      {section(t('Provenance'), SOURCES.map(([k, label]) => <Chip key={k} on={value.source === k} onClick={() => toggle('source', k)}>{t(label)}</Chip>))}
      {section(t('Date'), <>
        {PERIODS.map(([k, label]) => <Chip key={k} on={value.period === k} onClick={() => toggle('period', k)}>{t(label)}</Chip>)}
        {value.period === 'custom' && (
          <div style={{ display: 'flex', gap: 8, width: '100%', alignItems: 'center' }}>
            <input type="date" aria-label={t('Du')} value={value.from} max={value.to || undefined} onChange={e => set({ from: e.target.value })} style={field} />
            <span style={{ color: MUTED }}>→</span>
            <input type="date" aria-label={t('Au')} value={value.to} min={value.from || undefined} onChange={e => set({ to: e.target.value })} style={field} />
          </div>
        )}
      </>)}
      {section(t('Montant (DH)'), (
        <div style={{ display: 'flex', gap: 8, width: '100%', alignItems: 'center' }}>
          <input type="number" min={0} inputMode="numeric" placeholder={t('Min')} aria-label={t('Montant minimum')} value={value.min} onChange={e => set({ min: e.target.value })} style={field} />
          <span style={{ color: MUTED }}>–</span>
          <input type="number" min={0} inputMode="numeric" placeholder={t('Max')} aria-label={t('Montant maximum')} value={value.max} onChange={e => set({ max: e.target.value })} style={field} />
        </div>
      ))}
      {section(t('Trier par'), SORTS.map(([k, label]) => <Chip key={k} on={value.sort === k} onClick={() => set({ sort: k })}>{t(label)}</Chip>))}
      <div style={{ display: 'flex', gap: 8, borderTop: BORDER, paddingTop: 12 }}>
        <button type="button" onClick={() => onChange(NO_FILTERS)} style={{ ...ghostButton, background: 'transparent' }}>{t('Réinitialiser')}</button>
        <button type="button" className="nv-btn nv-btn-primary" onClick={onClose} style={{ marginLeft: 'auto', height: 34, fontSize: 13 }}>{t('Voir les résultats')}</button>
      </div>
    </div>
  )
}
