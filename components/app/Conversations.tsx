'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowRight, Check, CircleHelp, Globe, Loader2, MessageCircle, Package, Pencil, Search, Smartphone, ThumbsDown, X } from 'lucide-react'
import { notify } from '@/lib/toast'
import { ORDER_STATUS } from '@/lib/orders'
import { Card, CardTitle, LoadError, MUTED, Skeleton } from '@/components/admin/ui'
import { locale, t } from '@/lib/i18n'

type Channel = 'app' | 'web' | 'wa'
type Conversation = {
  id: string; channel: Channel; title: string; preview: string; updated_at: string; started_at: string
  count: number; unanswered: boolean; disliked: boolean; contact: string | null
}
type Msg = { id: string; role: 'user' | 'assistant'; content: string; created_at: string; feedback?: number | null; page_url?: string | null }
type OrderRef = { number: string; status: string; total: number; created_at: string }

export const CHANNELS: Record<Channel, { label: string; icon: typeof Globe; color: string }> = {
  wa: { label: 'WhatsApp', icon: MessageCircle, color: 'var(--nv-success)' },
  web: { label: 'Site', icon: Globe, color: 'var(--nv-info)' },
  app: { label: 'App', icon: Smartphone, color: '#D8CBB3' },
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
  const [query, setQuery] = useState('')
  const [version, setVersion] = useState(0)
  const [open, setOpen] = useState<Conversation | null>(null)

  // Recherche : on attend la fin de la frappe
  useEffect(() => { const timer = setTimeout(() => setQuery(q), 300); return () => clearTimeout(timer) }, [q])

  useEffect(() => {
    const p = new URLSearchParams({ limit: compact ? '6' : '100' })
    if (channel) p.set('channel', channel)
    if (flag) p.set('flag', flag)
    if (query) p.set('q', query)
    fetch(`/api/admin/conversations?${p}`).then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || r.statusText)
      setItems(data.conversations); setTotal(data.total); setError('')
    }).catch(e => { setError(String(e.message || e)); setItems([]) })
  }, [compact, channel, flag, query, version])

  const filters = (
    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
      {([['', t('Tous les canaux')], ['wa', 'WhatsApp'], ['web', 'Site'], ['app', 'App']] as const).map(([k, label]) => (
        <button key={k} type="button" className="nv-filter" aria-pressed={channel === k} onClick={() => { setItems(null); setChannel(k) }}>{t(label)}</button>
      ))}
      <span aria-hidden style={{ width: '1px', height: '20px', background: 'var(--nv-line-strong)', margin: '0 4px' }} />
      {([['unanswered', t('Sans réponse')], ['disliked', t('Pas utiles')]] as const).map(([k, label]) => (
        <button key={k} type="button" className="nv-filter" aria-pressed={flag === k} onClick={() => { setItems(null); setFlag(f => f === k ? '' : k) }}>{t(label)}</button>
      ))}
    </div>
  )

  const body = error ? <LoadError message={error} onRetry={() => { setItems(null); setVersion(v => v + 1) }} />
    : !items ? <div style={{ display: 'grid', gap: '8px' }}>{[0, 1, 2, 3].map(i => <Skeleton key={i} h={74} r={12} />)}</div>
      : items.length === 0 ? (
        <p style={{ margin: 0, padding: '12px 0', fontSize: '13.5px', color: MUTED }}>
          {query || channel || flag ? t('Aucune conversation ne correspond à ces filtres.') : t('Aucune conversation pour l’instant. Installez le widget ou connectez WhatsApp (page Canaux) pour recevoir les premières.')}
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '2px' }}>
          {items.map(c => <ConversationRow key={c.id} c={c} active={open?.id === c.id} onOpen={() => setOpen(c)} />)}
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
            {filters}
          </div>
          <Card style={{ padding: '8px' }}>
            {items && items.length > 0 && <p className="nv-num" style={{ margin: '6px 12px 8px', fontSize: '12.5px', color: MUTED }}>{total} conversation{total > 1 ? 's' : ''}</p>}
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
  const [question, setQuestion] = useState(q0)
  const [answer, setAnswer] = useState(a0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    setError('')
    if (question.trim().length < 3 || answer.trim().length < 2) return setError(t('Question et réponse obligatoires.'))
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
      <label className="nv-label" htmlFor="fix-q" style={{ margin: 0 }}>{t("Question du client")}</label>
      <input id="fix-q" className="nv-field" style={{ height: '38px' }} value={question} onChange={e => setQuestion(e.target.value)} />
      <label className="nv-label" htmlFor="fix-a" style={{ margin: '4px 0 0' }}>{t("Réponse corrigée")}</label>
      <textarea id="fix-a" className="nv-field" rows={4} autoFocus value={answer} onChange={e => setAnswer(e.target.value)}
        style={{ height: 'auto', padding: '10px 14px', lineHeight: 1.5, resize: 'vertical' }} />
      <p style={{ margin: 0, fontSize: '12px', color: MUTED }}>{t("L’assistant répondra ainsi à cette question et aux questions proches, dans la langue du client.")}</p>
      {error && <p role="alert" style={{ margin: 0, fontSize: '13px', color: 'var(--nv-danger)' }}>{error}</p>}
      <div style={{ display: 'flex', gap: '8px' }}>
        <button type="submit" className="nv-btn nv-btn-primary" style={{ height: '34px', fontSize: '13px' }} disabled={busy}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Enregistrer
        </button>
        <button type="button" onClick={onCancel} className="nv-btn" style={{ height: '34px', fontSize: '13px', background: 'transparent', color: 'var(--nv-text)', borderColor: 'var(--nv-line-strong)' }}>{t("Annuler")}</button>
      </div>
    </form>
  )
}
