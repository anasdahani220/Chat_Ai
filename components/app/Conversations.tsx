'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowRight, Check, CircleHelp, Globe, Loader2, MessageCircle, Package, Pencil, Search, SlidersHorizontal, Smartphone, ThumbsDown, X } from 'lucide-react'
import { notify } from '@/lib/toast'
import { ORDER_STATUS } from '@/lib/orders'
import { Card, CardTitle, LoadError, MUTED, Skeleton } from '@/components/admin/ui'
import { locale, t } from '@/lib/i18n'

type Channel = 'app' | 'web' | 'wa'
type Conversation = {
  id: string; channel: Channel; title: string; preview: string; updated_at: string; started_at: string
  count: number; unanswered: boolean; disliked: boolean; contact: string | null; search?: string
}

/** minuscules + sans accents */
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
type Msg = { id: string; role: 'user' | 'assistant'; content: string; created_at: string; feedback?: number | null; page_url?: string | null }
type OrderRef = { number: string; status: string; total: number; created_at: string }

export const CHANNELS: Record<Channel, { label: string; icon: typeof Globe; color: string }> = {
  wa: { label: 'WhatsApp', icon: MessageCircle, color: 'var(--nv-success)' },
  web: { label: 'Site', icon: Globe, color: 'var(--nv-info)' },
  app: { label: 'App', icon: Smartphone, color: 'var(--nv-sand)' },
}

/** « il y a 5 min », « hier », « 04/12 » */
export function ago(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return t('à l’instant')
  if (diff < 3600) return t('il y a {n} min', { n: Math.floor(diff / 60) })
  if (diff < 86400) return t('il y a {n} h', { n: Math.floor(diff / 3600) })
  if (diff < 172800) return t('hier')
  return new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' })
}

function ChannelChip({ channel }: { channel: Channel }) {
  const c = CHANNELS[channel]
  return (
    <span className="nv-chip" style={{ color: c.color, background: 'var(--nv-raise)', border: '1px solid var(--nv-line)' }}>
      <c.icon size={12} /> {t(c.label)}
    </span>
  )
}

function ConversationRow({ c, active, onOpen }: { c: Conversation; active: boolean; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className="nv-conv" onClick={onOpen} aria-current={active}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '14px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</span>
          </div>
          <div style={{ fontSize: '13px', color: MUTED, marginTop: '3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.preview}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
            <ChannelChip channel={c.channel} />
            {c.contact && <span style={{ fontSize: '12px', color: MUTED }}>{c.contact}</span>}
            {c.unanswered && <span className="nv-chip" style={{ color: 'var(--nv-warning)', background: 'var(--nv-sand-soft)' }}><CircleHelp size={12} /> {t("Sans réponse")}</span>}
            {c.disliked && <span className="nv-chip" style={{ color: 'var(--nv-danger)', background: 'rgba(240,138,128,0.1)' }}><ThumbsDown size={12} /> {t("Pas utile")}</span>}
          </div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div className="nv-num" style={{ fontSize: '12px', color: MUTED }}>{ago(c.updated_at)}</div>
          <div className="nv-num" style={{ fontSize: '12px', color: 'var(--nv-text-3)', marginTop: '4px' }}>{t('{n} msg', { n: c.count })}</div>
        </div>
      </button>
    </li>
  )
}

/**
 * Liste des conversations (tous canaux) avec panneau de lecture à droite.
 * compact : carte du tableau de bord (dernières conversations, lien « Tout voir »).
 */
export function ConversationList({ compact = false }: { compact?: boolean }) {
  const [items, setItems] = useState<Conversation[] | null>(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [channel, setChannel] = useState<'' | Channel>('')
  const [flag, setFlag] = useState<'' | 'unanswered' | 'disliked'>('')
  const [q, setQ] = useState('')
  const [version, setVersion] = useState(0)
  const [open, setOpen] = useState<Conversation | null>(null)
  const [period, setPeriod] = useState<Period>({ kind: '', from: '', to: '' })
  const [sort, setSort] = useState<Sort>('new')
  const [panel, setPanel] = useState(false)

  useEffect(() => {
    const p = new URLSearchParams({ limit: compact ? '6' : '300' })
    if (channel) p.set('channel', channel)
    if (flag) p.set('flag', flag)
    fetch(`/api/admin/conversations?${p}`).then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || r.statusText)
      setItems(data.conversations); setTotal(data.total); setError('')
    }).catch(e => { setError(String(e.message || e)); setItems([]) })
  }, [compact, channel, flag, version])

  // Recherche instantanée : filtre dès la première lettre, dans tous les messages, le numéro et le titre
  const needle = fold(q.trim())
  const found = (list: Conversation[]) => !needle ? list
    : list.filter(c => (c.search ?? fold(`${c.title} ${c.preview} ${c.contact ?? ''}`)).includes(needle))
  const shown = items ? (compact ? items : arrange(found(items), period, sort)) : []

  const label = (list: readonly (readonly [string, string])[], k: string) => t(list.find(([x]) => x === k)?.[1] ?? k)
  const activeChips: { key: string; label: string; clear: () => void }[] = [
    ...(channel ? [{ key: 'c', label: label(CHANNEL_OPTIONS, channel), clear: () => { setItems(null); setChannel('') } }] : []),
    ...(flag ? [{ key: 'f', label: label(FLAG_OPTIONS, flag), clear: () => { setItems(null); setFlag('') } }] : []),
    ...(period.kind && period.kind !== 'custom' ? [{ key: 'p', label: label(PERIODS, period.kind), clear: () => setPeriod({ kind: '', from: '', to: '' }) }] : []),
    ...(period.kind === 'custom' && (period.from || period.to) ? [{ key: 'p', label: `${period.from || '…'} → ${period.to || '…'}`, clear: () => setPeriod({ kind: '', from: '', to: '' }) }] : []),
    ...(sort !== 'new' ? [{ key: 's', label: label(SORTS, sort), clear: () => setSort('new') }] : []),
  ]
  const activeCount = activeChips.length
  const reset = () => { if (channel || flag) setItems(null); setChannel(''); setFlag(''); setPeriod({ kind: '', from: '', to: '' }); setSort('new') }

  const body = error ? <LoadError message={error} onRetry={() => { setItems(null); setVersion(v => v + 1) }} />
    : !items ? <div style={{ display: 'grid', gap: '8px' }}>{[0, 1, 2, 3].map(i => <Skeleton key={i} h={74} r={12} />)}</div>
      : shown.length === 0 ? (
        <p style={{ margin: 0, padding: '12px 0', fontSize: '13.5px', color: MUTED }}>
          {needle || channel || flag || period.kind ? t('Aucune conversation ne correspond à ces filtres.') : t('Aucune conversation pour l’instant. Installez le widget ou connectez WhatsApp (page Canaux) pour recevoir les premières.')}
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '2px' }}>
          {shown.map(c => <ConversationRow key={c.id} c={c} active={open?.id === c.id} onOpen={() => setOpen(c)} />)}
        </ul>
      )

  return (
    <>
      {compact ? (
        <Card>
          <CardTitle title={t("Conversations récentes")} hint={t("Tous les canaux : WhatsApp, site et application.")}
            action={<Link href="/conversations" className="nv-btn nv-btn-soft" style={{ height: '32px', fontSize: '13px', textDecoration: 'none' }}>{t("Tout voir")} <ArrowRight size={14} /></Link>} />
          <div style={{ margin: '0 -12px' }}>{body}</div>
        </Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '360px' }}>
              <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--nv-text-3)' }} />
              <input className="nv-field" style={{ height: '38px', paddingLeft: '34px', fontSize: '13.5px' }} value={q} onChange={e => setQ(e.target.value)}
                placeholder={t("Rechercher un message, un numéro…")} aria-label={t("Rechercher une conversation")} />
            </div>
            <div style={{ position: 'relative' }}>
              <button type="button" className="nv-filter" onClick={() => setPanel(v => !v)} aria-expanded={panel} aria-haspopup="dialog"
                style={{ height: '38px', display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '0 14px', ...(activeCount ? { borderColor: 'var(--nv-sand-line)', color: 'var(--nv-sand)' } : {}) }}>
                <SlidersHorizontal size={15} /> {t('Filtres')}
                {activeCount > 0 && <span style={{ minWidth: 18, height: 18, padding: '0 5px', borderRadius: 999, background: 'var(--nv-sand)', color: 'var(--nv-ink)', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{activeCount}</span>}
              </button>
              {panel && (
                <FilterPanel onClose={() => setPanel(false)} onReset={reset}>
                  <PanelSection title={t('Canal')}>
                    {CHANNEL_OPTIONS.map(([k, label]) => <PanelChip key={k} on={channel === k} onClick={() => { setItems(null); setChannel(c => c === k ? '' : k) }}>{t(label)}</PanelChip>)}
                  </PanelSection>
                  <PanelSection title={t('À traiter')}>
                    {FLAG_OPTIONS.map(([k, label]) => <PanelChip key={k} on={flag === k} onClick={() => { setItems(null); setFlag(f => f === k ? '' : k) }}>{t(label)}</PanelChip>)}
                  </PanelSection>
                  <PanelSection title={t('Dernier message')}>
                    {PERIODS.map(([k, label]) => <PanelChip key={k} on={period.kind === k} onClick={() => setPeriod(p => ({ ...p, kind: p.kind === k ? '' : k }))}>{t(label)}</PanelChip>)}
                    {period.kind === 'custom' && (
                      <div style={{ display: 'flex', gap: 8, width: '100%', alignItems: 'center' }}>
                        <input type="date" className="nv-field" aria-label={t('Du')} value={period.from} max={period.to || undefined} onChange={e => setPeriod(p => ({ ...p, from: e.target.value }))} style={{ height: 34, fontSize: 13, flex: 1, minWidth: 0 }} />
                        <span style={{ color: MUTED }}>→</span>
                        <input type="date" className="nv-field" aria-label={t('Au')} value={period.to} min={period.from || undefined} onChange={e => setPeriod(p => ({ ...p, to: e.target.value }))} style={{ height: 34, fontSize: 13, flex: 1, minWidth: 0 }} />
                      </div>
                    )}
                  </PanelSection>
                  <PanelSection title={t('Trier par')}>
                    {SORTS.map(([k, label]) => <PanelChip key={k} on={sort === k} onClick={() => setSort(k)}>{t(label)}</PanelChip>)}
                  </PanelSection>
                </FilterPanel>
              )}
            </div>
          </div>
          {activeCount > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '12.5px', marginTop: '-6px' }}>
              {activeChips.map(a => (
                <button key={a.key} type="button" onClick={a.clear} aria-label={t('Retirer le filtre {l}', { l: a.label })}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', height: '26px', padding: '0 8px 0 10px', borderRadius: 999, border: '1px solid var(--nv-sand-line)', background: 'var(--nv-sand-soft)', color: 'var(--nv-sand)', fontSize: '12.5px', cursor: 'pointer' }}>
                  {a.label} <X size={12} />
                </button>
              ))}
              <button type="button" onClick={reset} style={{ background: 'none', border: 'none', color: MUTED, cursor: 'pointer', fontSize: '12.5px', textDecoration: 'underline', textUnderlineOffset: 3 }}>{t('Tout effacer')}</button>
            </div>
          )}
          <Card style={{ padding: '8px' }}>
            {items && items.length > 0 && (() => { const n = period.kind || needle ? shown.length : total; return <p className="nv-num" style={{ margin: '6px 12px 8px', fontSize: '12.5px', color: MUTED }}>{n} conversation{n > 1 ? 's' : ''}</p> })()}
            {body}
          </Card>
        </div>
      )}
      {open && <ConversationPanel conversation={open} onClose={() => setOpen(null)} />}
    </>
  )
}

/** Panneau de droite : la conversation complète, avec correction d'une réponse */
export function ConversationPanel({ conversation: c, onClose }: { conversation: Conversation; onClose: () => void }) {
  const [messages, setMessages] = useState<Msg[] | null>(null)
  const [orders, setOrders] = useState<OrderRef[]>([])
  const [error, setError] = useState('')
  const [fixing, setFixing] = useState<string | null>(null)

  const load = useCallback(() => {
    fetch(`/api/admin/conversations?id=${encodeURIComponent(c.id)}`).then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || r.statusText)
      setMessages(data.messages); setOrders(data.orders || []); setError('')
    }).catch(e => setError(String(e.message || e)))
  }, [c.id])
  useEffect(() => { load() }, [load])

  // Échap ferme le panneau ; le défilement de la page est bloqué pendant l'ouverture
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !fixing) onClose() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose, fixing])

  const questionBefore = (i: number) => {
    for (let j = i - 1; j >= 0; j--) if (messages![j].role === 'user') return messages![j].content
    return ''
  }

  return (
    <>
      <div className="nv-panel-scrim" onClick={onClose} aria-hidden />
      <section className="nv-panel" role="dialog" aria-modal="true" aria-label={`Conversation : ${c.title}`}>
        <header style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '18px 20px', borderBottom: '1px solid var(--nv-line)' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ fontSize: '16px', fontWeight: 600, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', flexWrap: 'wrap', fontSize: '12.5px', color: MUTED }}>
              <ChannelChip channel={c.channel} />
              {c.contact && <span>{c.contact}</span>}
              <span className="nv-num">{t('{n} messages', { n: c.count })} · {new Date(c.started_at).toLocaleString(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>
          <button type="button" className="nv-icon-btn" onClick={onClose} aria-label={t("Fermer la conversation")} autoFocus><X size={18} /></button>
        </header>

        {orders.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', padding: '12px 20px', borderBottom: '1px solid var(--nv-line)' }}>
            {orders.map(o => (
              <Link key={o.number} href="/commandes" className="nv-chip" style={{ height: '28px', textDecoration: 'none', color: 'var(--nv-text)', background: 'var(--nv-raise-2)', border: '1px solid var(--nv-line-strong)' }}>
                <Package size={13} color="var(--nv-sand)" /> {o.number} · {t(ORDER_STATUS[o.status] ?? o.status).split(',')[0]} · <span className="nv-num">{Number(o.total)} DH</span>
              </Link>
            ))}
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {error && <LoadError message={error} onRetry={load} />}
          {!messages && !error && [70, 50, 80].map((w, i) => <div key={i} style={{ alignSelf: i % 2 ? 'flex-end' : 'flex-start', width: `${w}%` }}><Skeleton h={48} r={14} /></div>)}
          {messages?.map((m, i) => m.role === 'user' ? (
            <div key={m.id} style={{ alignSelf: 'flex-end', maxWidth: '82%' }}>
              <div style={{ padding: '10px 14px', borderRadius: '16px 16px 4px 16px', background: 'var(--nv-sand-soft)', border: '1px solid rgba(216,203,179,0.2)', fontSize: '14px', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.content}</div>
              <div className="nv-num" style={{ fontSize: '11.5px', color: 'var(--nv-text-3)', textAlign: 'right', marginTop: '4px' }}>
                {new Date(m.created_at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          ) : (
            <div key={m.id} style={{ alignSelf: 'flex-start', maxWidth: '88%', width: fixing === m.id ? '100%' : undefined }}>
              <div style={{ padding: '10px 14px', borderRadius: '16px 16px 16px 4px', background: 'var(--nv-raise-2)', border: m.feedback === -1 ? '1px solid rgba(240,138,128,0.4)' : '1px solid var(--nv-line)', fontSize: '14px', lineHeight: 1.55, overflowWrap: 'anywhere' }}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                  p: ({ children }) => <p style={{ margin: '4px 0' }}>{children}</p>,
                  ul: ({ children }) => <ul style={{ paddingLeft: '18px', margin: '4px 0', listStyle: 'disc' }}>{children}</ul>,
                  ol: ({ children }) => <ol style={{ paddingLeft: '18px', margin: '4px 0', listStyle: 'decimal' }}>{children}</ol>,
                  strong: ({ children }) => <strong style={{ color: 'var(--nv-sand-hi)' }}>{children}</strong>,
                }}>{m.content}</ReactMarkdown>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px', fontSize: '11.5px', color: 'var(--nv-text-3)' }}>
                <span className="nv-num">{new Date(m.created_at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}</span>
                {m.feedback === -1 && <span style={{ color: 'var(--nv-danger)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}><ThumbsDown size={11} /> {t("jugée pas utile")}</span>}
                {fixing !== m.id && (
                  <button type="button" onClick={() => setFixing(m.id)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--nv-sand)', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Pencil size={11} /> {t('Corriger cette réponse')}
                  </button>
                )}
              </div>
              {fixing === m.id && (
                <FixForm question={questionBefore(i)} answer={m.content} messageId={c.channel === 'app' ? m.id : null}
                  onCancel={() => setFixing(null)} onSaved={() => setFixing(null)} />
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

function FixForm({ question: q0, answer: a0, messageId, onCancel, onSaved }: {
  question: string; answer: string; messageId: string | null; onCancel: () => void; onSaved: () => void
}) {
  const question = q0
  const [answer, setAnswer] = useState(a0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    setError('')
    if (answer.trim().length < 2) return setError(t('Écrivez la réponse.'))
    setBusy(true)
    const r = await fetch('/api/admin/answers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, answer, origin: 'corrected', messageId }) })
    const data = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) return setError(data.error || t('Enregistrement impossible'))
    notify.success(t('Correction enregistrée : l’assistant répondra ainsi désormais.'))
    onSaved()
  }

  return (
    <form onSubmit={e => { e.preventDefault(); save() }} style={{ display: 'grid', gap: '8px', marginTop: '10px', padding: '14px', borderRadius: '12px', background: 'var(--nv-raise)', border: '1px solid var(--nv-sand-line)' }}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onCancel() } }}>
      {/* La question vient du client : affichée, jamais modifiable */}
      <span className="nv-label" style={{ margin: 0 }}>{t("Question du client")}</span>
      <div id={"fix-q"} aria-readonly="true" style={{ padding: '9px 12px', borderRadius: '10px', background: 'var(--nv-raise-2)', border: '1px solid var(--nv-line)', fontSize: '13.5px', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{question || '—'}</div>
      <label className="nv-label" htmlFor="fix-a" style={{ margin: '4px 0 0' }}>{t("Réponse corrigée")}</label>
      <textarea id="fix-a" className="nv-field" rows={4} autoFocus value={answer} onChange={e => setAnswer(e.target.value)}
        style={{ height: 'auto', padding: '10px 14px', lineHeight: 1.5, resize: 'vertical' }} />
      <p style={{ margin: 0, fontSize: '12px', color: MUTED }}>{t("L’assistant répondra ainsi à cette question et aux questions proches, dans la langue du client.")}</p>
      {error && <p role="alert" style={{ margin: 0, fontSize: '13px', color: 'var(--nv-danger)' }}>{error}</p>}
      <div style={{ display: 'flex', gap: '8px' }}>
        <button type="submit" className="nv-btn nv-btn-primary" style={{ height: '34px', fontSize: '13px' }} disabled={busy}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {t("Enregistrer")}
        </button>
        <button type="button" onClick={onCancel} className="nv-btn" style={{ height: '34px', fontSize: '13px', background: 'transparent', color: 'var(--nv-text)', borderColor: 'var(--nv-line-strong)' }}>{t("Annuler")}</button>
      </div>
    </form>
  )
}

/* ───────────── Filtres ───────────── */
type Period = { kind: '' | 'today' | '7' | '30' | 'custom'; from: string; to: string }
type Sort = 'new' | 'old' | 'long'
const CHANNEL_OPTIONS = [['wa', 'WhatsApp'], ['web', 'Site'], ['app', 'App']] as const
const FLAG_OPTIONS = [['unanswered', 'Sans réponse'], ['disliked', 'Pas utiles']] as const
const PERIODS = [['today', 'Aujourd’hui'], ['7', '7 derniers jours'], ['30', '30 derniers jours'], ['custom', 'Dates précises']] as const
const SORTS = [['new', 'Plus récentes'], ['old', 'Plus anciennes'], ['long', 'Plus de messages']] as const

/** Période (sur le dernier message) et tri, appliqués à la liste chargée */
function arrange(list: Conversation[], p: Period, sort: Sort): Conversation[] {
  const now = new Date()
  const start = p.kind === 'today' ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    : p.kind === '7' || p.kind === '30' ? now.getTime() - Number(p.kind) * 864e5
      : p.kind === 'custom' && p.from ? new Date(p.from + 'T00:00').getTime() : 0
  const end = p.kind === 'custom' && p.to ? new Date(p.to + 'T23:59:59').getTime() : Infinity
  const out = list.filter(c => { const at = new Date(c.updated_at).getTime(); return at >= start && at <= end })
  if (sort === 'old') return [...out].sort((a, b) => a.updated_at.localeCompare(b.updated_at))
  if (sort === 'long') return [...out].sort((a, b) => b.count - a.count)
  return out
}

function PanelChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} style={{
      display: 'inline-flex', alignItems: 'center', height: 30, padding: '0 11px', borderRadius: 999, fontSize: 12.5, cursor: 'pointer', whiteSpace: 'nowrap',
      background: on ? 'var(--nv-sand)' : 'var(--nv-raise)', color: on ? 'var(--nv-ink)' : 'var(--nv-text-2)',
      border: on ? '1px solid transparent' : '1px solid var(--nv-line)', fontWeight: on ? 600 : 400,
    }}>{children}</button>
  )
}

function PanelSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: MUTED, textTransform: 'uppercase', letterSpacing: '.04em' }}>{title}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{children}</div>
    </div>
  )
}

function FilterPanel({ onClose, onReset, children }: { onClose: () => void; onReset: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.parentElement?.contains(e.target as Node)) onClose() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [onClose])
  return (
    <div ref={ref} role="dialog" aria-label={t('Filtres')} style={{
      position: 'absolute', top: 'calc(100% + 8px)', left: 0, zIndex: 50, width: 'min(380px, calc(100vw - 32px))', maxHeight: '70vh', overflowY: 'auto',
      display: 'grid', gap: 16, padding: 16, borderRadius: 14, background: 'var(--nv-menu-bg)', border: '1px solid var(--nv-line-strong)', boxShadow: '0 18px 50px var(--nv-shadow)',
    }}>
      {children}
      <div style={{ display: 'flex', gap: 8, borderTop: '1px solid var(--nv-line)', paddingTop: 12 }}>
        <button type="button" className="nv-btn" onClick={onReset} style={{ height: 34, fontSize: 13, background: 'transparent', color: 'var(--nv-text)', borderColor: 'var(--nv-line-strong)' }}>{t('Réinitialiser')}</button>
        <button type="button" className="nv-btn nv-btn-primary" onClick={onClose} style={{ marginLeft: 'auto', height: 34, fontSize: 13 }}>{t('Voir les résultats')}</button>
      </div>
    </div>
  )
}
