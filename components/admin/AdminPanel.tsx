'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import SettingsTab from './SettingsTab'
import { confirmToast } from '@/lib/toast'
import CatalogueTab from './CatalogueTab'
import OrdersTab from './OrdersTab'
import WidgetTab from './WidgetTab'
import { ArrowLeft, CircleAlert, Loader2, CircleCheck, FileText, LayoutDashboard, MessageCircle, Package, ShoppingBag, SlidersHorizontal, ThumbsDown, ThumbsUp, Trash2, Upload } from 'lucide-react'
import { BORDER, Card, CardTitle, LoadError, MUTED, SAND, Skeleton } from './ui'

type Stats = {
  totals: {
    users: number; conversations: number; questions: number; answers: number
    likes: number; dislikes: number; widgetQuestions: number; satisfaction: number | null; unansweredRecent: number
  }
  perDay: { day: string; count: number }[]
  unanswered: { question: string; date: string }[]
  disliked: { question: string; answer: string; date: string }[]
}
type Doc = { source: string; type: string; chunks: number; pages: number }
type Tab = 'dashboard' | 'orders' | 'documents' | 'catalogue' | 'settings' | 'widget'

const fmtDate = (d: string) => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

const TABS: { key: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { key: 'orders', label: 'Commandes', icon: Package },
  { key: 'documents', label: 'Documents', icon: FileText },
  { key: 'catalogue', label: 'Catalogue', icon: ShoppingBag },
  { key: 'settings', label: 'Personnalisation', icon: SlidersHorizontal },
  { key: 'widget', label: 'Widget', icon: MessageCircle },
]

export default function AdminPanel({ email }: { email: string }) {
  const [tab, setTab] = useState<Tab>('dashboard')
  useEffect(() => {
    const h = window.location.hash.slice(1) as Tab
    if (TABS.some(t => t.key === h)) setTab(h) // eslint-disable-line react-hooks/set-state-in-effect
  }, [])
  // L'onglet est gardé dans l'adresse (#commandes…) : rechargement et lien direct
  const choose = (t: Tab) => { setTab(t); history.replaceState(null, '', `#${t}`) }

  return (
    <div style={{ minHeight: '100dvh', background: 'radial-gradient(120% 90% at 50% 115%, rgba(216,203,179,0.16) 0%, transparent 60%), var(--nv-ink)', color: 'var(--nv-text)' }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(24,24,22,0.94)', borderBottom: BORDER }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '12px 24px' }}>
          <img src="/logo-full.png" alt="Nova Store" style={{ height: '26px', width: 'auto' }} />
          <span className="nv-hide-sm" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--nv-text-2)' }}>Administration</span>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px', color: MUTED, minWidth: 0 }}>
            <span className="nv-admin-email" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</span>
            <Link href="/" className="nv-btn nv-btn-soft" style={{ height: '34px', fontSize: '13px', textDecoration: 'none' }}>
              <ArrowLeft size={15} /> <span className="nv-hide-sm">Retour au chat</span><span className="sr-only">Retour au chat</span>
            </Link>
          </div>
        </div>
        <nav role="tablist" aria-label="Sections de l’administration" style={{ display: 'flex', gap: '4px', padding: '0 20px 10px', overflowX: 'auto' }}>
          {TABS.map(({ key, label, icon: Icon }) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className="nv-tab" onClick={() => choose(key)}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </nav>
      </header>
      <main style={{ maxWidth: tab === 'widget' ? '1400px' : '1100px', margin: '0 auto', padding: tab === 'widget' ? '20px 24px 16px' : '28px 24px 48px' }}>
        {tab === 'dashboard' && <Dashboard onOpen={choose} />}
        {tab === 'orders' && <OrdersTab />}
        {tab === 'documents' && <Documents />}
        {tab === 'catalogue' && <CatalogueTab />}
        {tab === 'settings' && <SettingsTab />}
        {tab === 'widget' && <WidgetTab />}
      </main>
    </div>
  )
}

function Dashboard({ onOpen }: { onOpen: (t: Tab) => void }) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    fetch('/api/admin/stats').then(async r => {
      if (!r.ok) throw new Error((await r.json()).error || r.statusText)
      setStats(await r.json()); setError('')
    }).catch(e => setError(String(e.message || e)))
  }, [version])

  if (error) return <LoadError message={`Statistiques indisponibles : ${error}`} onRetry={() => setVersion(v => v + 1)} />
  if (!stats) return (
    <div style={{ display: 'grid', gap: '20px' }} aria-busy="true" aria-label="Chargement des statistiques">
      <Skeleton h={96} r={16} /><Skeleton h={240} r={16} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '20px' }}><Skeleton h={180} r={16} /><Skeleton h={180} r={16} /></div>
    </div>
  )

  const t = stats.totals
  const total = t.questions + t.widgetQuestions
  const stats4 = [
    { label: 'Questions posées', value: total.toLocaleString('fr-FR'), sub: `${t.questions} dans l’app · ${t.widgetQuestions} widget` },
    { label: 'Conversations', value: t.conversations.toLocaleString('fr-FR') },
    { label: 'Utilisateurs', value: t.users.toLocaleString('fr-FR') },
    { label: 'Satisfaction', value: t.satisfaction === null ? 'Pas encore d’avis' : `${t.satisfaction} %`, sub: t.likes + t.dislikes ? `${t.likes} utiles · ${t.dislikes} pas utiles` : undefined },
  ]
  const max = Math.max(1, ...stats.perDay.map(d => d.count))
  const today = new Date().toISOString().slice(0, 10)
  const sum14 = stats.perDay.reduce((a, d) => a + d.count, 0)

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px' }}>
      {/* Chiffres clés : une seule bande, chiffres en couleur de texte, l'accent reste pour les actions */}
      <Card style={{ padding: 0 }}>
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', margin: 0 }}>
          {stats4.map((k, i) => (
            <div key={k.label} style={{ padding: '18px 20px', borderLeft: i ? BORDER : 'none' }} className="nv-stat">
              <dt style={{ fontSize: '13px', color: MUTED }}>{k.label}</dt>
              <dd className="nv-num" style={{ margin: '6px 0 0', fontSize: typeof k.value === 'string' && k.value.length > 8 ? '16px' : '26px', fontWeight: 650, letterSpacing: '-0.02em' }}>{k.value}</dd>
              {k.sub && <dd className="nv-num" style={{ margin: '4px 0 0', fontSize: '12.5px', color: MUTED }}>{k.sub}</dd>}
            </div>
          ))}
        </dl>
      </Card>

      <Card>
        <CardTitle title="Questions par jour" hint={`${sum14} question${sum14 > 1 ? 's' : ''} sur les 14 derniers jours (app et widget).`} />
        {sum14 === 0 ? (
          <p style={{ fontSize: '13.5px', color: MUTED, margin: 0 }}>Aucune question pour l’instant. Partagez le chat ou installez le widget (onglet Widget) pour recevoir les premières.</p>
        ) : (
          <div role="img" aria-label={`Questions par jour : ${stats.perDay.map(d => `${d.day.slice(8, 10)}/${d.day.slice(5, 7)} ${d.count}`).join(', ')}`}
            style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '170px', borderBottom: BORDER }}>
            {stats.perDay.map(d => (
              <div key={d.day} title={`${d.day.slice(8, 10)}/${d.day.slice(5, 7)} : ${d.count} question(s)`}
                style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                <span className="nv-num" style={{ fontSize: '11.5px', color: MUTED }}>{d.count || ''}</span>
                <div style={{ width: '100%', maxWidth: '32px', height: `${(d.count / max) * 120}px`, minHeight: d.count ? '4px' : '0',
                  background: d.day === today ? SAND : 'rgba(216,203,179,0.45)', borderRadius: '6px 6px 0 0' }} />
              </div>
            ))}
          </div>
        )}
        {sum14 > 0 && (
          <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }} aria-hidden>
            {stats.perDay.map(d => (
              <span key={d.day} className="nv-num nv-axis" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textAlign: 'center', fontSize: '11px', color: d.day === today ? SAND : MUTED }}>
                {d.day === today ? 'Auj.' : <><span className="nv-hide-sm">{d.day.slice(8, 10)}/{d.day.slice(5, 7)}</span><span className="nv-show-sm">{d.day.slice(8, 10)}</span></>}
              </span>
            ))}
          </div>
        )}
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '20px' }}>
        <Card>
          <CardTitle title="Questions sans réponse" hint="L’assistant n’a pas trouvé l’information : ajoutez-la dans un document."
            action={stats.unanswered.length > 0 ? <button type="button" className="nv-btn nv-btn-soft" style={{ height: '32px', fontSize: '13px' }} onClick={() => onOpen('documents')}><Upload size={14} /> Ajouter</button> : undefined} />
          {stats.unanswered.length === 0
            ? <p style={{ fontSize: '13.5px', color: MUTED, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}><CircleCheck size={15} color="var(--nv-success)" /> Toutes les questions récentes ont reçu une réponse.</p>
            : <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{stats.unanswered.map((u, i) => (
              <li key={i} style={{ padding: '10px 0', borderTop: i ? BORDER : 'none', fontSize: '13.5px' }}>
                <div>{u.question}</div>
                <div className="nv-num" style={{ fontSize: '12px', color: MUTED, marginTop: '2px' }}>{fmtDate(u.date)}</div>
              </li>
            ))}</ul>}
        </Card>
        <Card>
          <CardTitle title="Réponses jugées pas utiles" hint="Vérifiez la réponse, puis corrigez le document ou le catalogue." />
          {stats.disliked.length === 0
            ? <p style={{ fontSize: '13.5px', color: MUTED, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}><ThumbsUp size={15} color="var(--nv-success)" /> Aucun avis négatif.</p>
            : <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{stats.disliked.map((d, i) => (
              <li key={i} style={{ padding: '10px 0', borderTop: i ? BORDER : 'none', fontSize: '13.5px' }}>
                <div style={{ fontWeight: 600 }}>{d.question}</div>
                <div style={{ color: MUTED, marginTop: '4px', fontSize: '13px', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{d.answer.replace(/[*_#`>]/g, '')}</div>
                <div className="nv-num" style={{ fontSize: '12px', color: MUTED, marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}><ThumbsDown size={12} /> {fmtDate(d.date)}</div>
              </li>
            ))}</ul>}
        </Card>
      </div>
    </div>
  )
}

function Documents() {
  const [docs, setDocs] = useState<Doc[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'deleted'; text: string } | null>(null)
  const [source, setSource] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [replace, setReplace] = useState(true)
  const inputRef = useRef<HTMLInputElement>(null)

  const [version, setVersion] = useState(0)
  const load = useCallback(() => setVersion(v => v + 1), [])
  useEffect(() => {
    let cancelled = false
    fetch('/api/admin/documents').then(async r => {
      const data = await r.json()
      if (cancelled) return
      if (!r.ok) setError(data.error || r.statusText)
      else setDocs(data.documents)
    })
    return () => { cancelled = true }
  }, [version])

  const upload = async () => {
    if (!file) return
    setBusy(true); setNotice(null); setError('')
    const form = new FormData()
    form.append('file', file)
    form.append('source', source)
    form.append('replace', String(replace))
    const r = await fetch('/api/admin/documents', { method: 'POST', body: form })
    const data = await r.json()
    setBusy(false)
    if (!r.ok) { setError(data.error || 'Échec de l’import'); return }
    setNotice({ kind: 'ok', text: `« ${data.source} » importé : ${data.pages} page(s), ${data.chunks} fragment(s).` })
    setFile(null); setSource('')
    if (inputRef.current) inputRef.current.value = ''
    load()
  }

  const remove = async (s: string) => {
    if (!(await confirmToast(`Supprimer « ${s} » ?`, { description: 'Tous ses fragments seront retirés de la base de connaissances.' }))) return
    const r = await fetch(`/api/admin/documents?source=${encodeURIComponent(s)}`, { method: 'DELETE' })
    const data = await r.json()
    if (!r.ok) setError(data.error)
    else { setNotice({ kind: 'deleted', text: `« ${s} » supprimé (${data.deleted} fragments).` }); load() }
  }

  const [over, setOver] = useState(false)
  const pick = (f: File | null) => {
    if (f && !/\.(pdf|txt|md)$/i.test(f.name)) { setError('Format non pris en charge : PDF, TXT ou MD uniquement.'); return }
    if (f && f.size > 10 * 1024 * 1024) { setError('Fichier trop lourd : 10 Mo maximum.'); return }
    setError(''); setFile(f)
    if (f && !source) setSource(f.name.replace(/\.[^.]+$/, ''))
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px' }}>
      <Card>
        <CardTitle title="Ajouter un document" hint="PDF, TXT ou MD (10 Mo max.). Le texte est découpé puis utilisé immédiatement par l’assistant." />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '12px' }}>
          <label className="nv-drop" data-over={over}
            onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
            onDrop={e => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0] || null) }}>
            <input ref={inputRef} type="file" accept=".pdf,.txt,.md" className="sr-only" onChange={e => pick(e.target.files?.[0] || null)} />
            <Upload size={20} color={SAND} />
            {file
              ? <span style={{ color: 'var(--nv-text)' }}>{file.name} <span className="nv-num" style={{ color: MUTED }}>· {(file.size / 1024).toFixed(0)} Ko</span></span>
              : <span><strong style={{ color: 'var(--nv-text)', fontWeight: 500 }}>Choisir un fichier</strong> ou le déposer ici</span>}
          </label>
          <div style={{ display: 'grid', gap: '10px', alignContent: 'start' }}>
            <label htmlFor="doc-source" className="nv-label" style={{ margin: 0 }}>Nom de la source</label>
            <input id="doc-source" className="nv-field" value={source} onChange={e => setSource(e.target.value)} placeholder="ex. FAQ Nova Store" />
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: MUTED, cursor: 'pointer' }}>
              <input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} />
              Remplacer la source si elle existe déjà
            </label>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '16px', flexWrap: 'wrap' }}>
          <div aria-live="polite" style={{ flex: 1, minWidth: 0 }}>
            {notice && (
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--nv-success)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                {notice.kind === 'ok' ? <CircleCheck size={15} /> : <Trash2 size={15} />} {notice.text}
              </p>
            )}
            {error && <p role="alert" style={{ margin: 0, fontSize: '13px', color: 'var(--nv-danger)', display: 'flex', alignItems: 'center', gap: '6px' }}><CircleAlert size={15} /> {error}</p>}
          </div>
          <button type="button" onClick={upload} disabled={!file || busy} className="nv-btn nv-btn-primary">
            {busy ? <><Loader2 size={15} className="animate-spin" /> Import en cours…</> : <><Upload size={15} /> Importer</>}
          </button>
        </div>
      </Card>

      <Card>
        <CardTitle title="Base de connaissances" hint={docs ? `${docs.length} document${docs.length > 1 ? 's' : ''} utilisé${docs.length > 1 ? 's' : ''} par l’assistant.` : undefined} />
        {!docs ? <div style={{ display: 'grid', gap: '10px' }}><Skeleton h={40} /><Skeleton h={40} /></div>
          : docs.length === 0 ? (
            <p style={{ color: MUTED, fontSize: '13.5px', margin: 0 }}>Aucun document. Importez votre FAQ ou vos conditions de vente pour que l’assistant puisse répondre.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="nv-table">
                <thead><tr><th>Source</th><th>Type</th><th>Pages</th><th>Fragments</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {docs.map(d => (
                    <tr key={d.source}>
                      <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><FileText size={15} color={SAND} /> {d.source}</span></td>
                      <td style={{ color: MUTED, textTransform: 'uppercase', fontSize: '12.5px' }}>{d.type}</td>
                      <td>{d.pages || '—'}</td>
                      <td>{d.chunks}</td>
                      <td style={{ textAlign: 'right', paddingRight: 0 }}>
                        <button type="button" className="nv-icon-btn nv-danger-btn" onClick={() => remove(d.source)} aria-label={`Supprimer « ${d.source} »`} title="Supprimer">
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Card>
    </div>
  )
}
