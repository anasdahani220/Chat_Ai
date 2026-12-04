'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import SettingsTab from './SettingsTab'
import { confirmToast } from '@/lib/toast'
import CatalogueTab from './CatalogueTab'
import OrdersTab from './OrdersTab'
import WidgetTab from './WidgetTab'
import { ArrowLeft, ThumbsUp, ThumbsDown, FileText, CircleCheck, Trash2, CircleAlert, Sparkles } from 'lucide-react'

const CHARCOAL = '#1E1E1C'
const SAND = '#D8CBB3'
const CARD = 'rgba(255,255,255,0.04)'
const BORDER = '1px solid rgba(255,255,255,0.08)'
const MUTED = 'rgba(255,255,255,0.55)'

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

const fmtDate = (d: string) => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export default function AdminPanel({ email }: { email: string }) {
  const [tab, setTab] = useState<'dashboard' | 'orders' | 'documents' | 'catalogue' | 'settings' | 'widget'>('dashboard')

  return (
    <div style={{ minHeight: '100vh', background: `radial-gradient(125% 125% at 50% 101%, rgba(216,203,179,0.25) 0%, ${CHARCOAL} 55%)`, color: 'white' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: '20px', padding: '16px 32px', borderBottom: BORDER, background: 'rgba(24,24,22,0.9)' }}>
        <img src="/logo-full.png" alt="Nova Store" style={{ height: '30px', width: 'auto' }} />
        <span style={{ fontSize: '13px', color: SAND, border: '1px solid rgba(216,203,179,0.4)', padding: '3px 10px', borderRadius: '999px' }}>
          Administration
        </span>
        <nav style={{ display: 'flex', gap: '6px', marginLeft: '12px' }}>
          {(['dashboard', 'orders', 'documents', 'catalogue', 'settings', 'widget'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '8px 14px', borderRadius: '10px', fontSize: '14px', cursor: 'pointer',
              background: tab === t ? 'rgba(216,203,179,0.15)' : 'transparent',
              border: tab === t ? '1px solid rgba(216,203,179,0.35)' : '1px solid transparent',
              color: tab === t ? SAND : MUTED,
            }}>
              {{ dashboard: 'Tableau de bord', orders: 'Commandes', documents: 'Documents', catalogue: 'Catalogue', settings: 'Personnalisation', widget: 'Widget' }[t]}
            </button>
          ))}
        </nav>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px', color: MUTED }}>
          <span>{email}</span>
          <Link href="/" style={{ color: SAND, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><ArrowLeft size={15} /> Retour au chat</Link>
        </div>
      </header>
      <main style={{ maxWidth: tab === 'widget' ? '1400px' : '1100px', margin: '0 auto', padding: tab === 'widget' ? '24px 32px 16px' : '32px' }}>
        {tab === 'dashboard' && <Dashboard />}
        {tab === 'orders' && <OrdersTab />}
        {tab === 'documents' && <Documents />}
        {tab === 'catalogue' && <CatalogueTab />}
        {tab === 'settings' && <SettingsTab />}
        {tab === 'widget' && <WidgetTab />}
      </main>
    </div>
  )
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background: CARD, border: BORDER, borderRadius: '16px', padding: '20px', ...style }}>{children}</div>
}

function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/admin/stats').then(async r => {
      if (!r.ok) throw new Error((await r.json()).error || r.statusText)
      setStats(await r.json())
    }).catch(e => setError(String(e.message || e)))
  }, [])

  if (error) return <p style={{ color: '#f87171' }}>Erreur : {error}</p>
  if (!stats) return <p style={{ color: MUTED }}>Chargement…</p>

  const t = stats.totals
  const kpis = [
    { label: 'Questions posées', value: t.questions + t.widgetQuestions, sub: `${t.questions} dans l’app · ${t.widgetQuestions} via le widget` },
    { label: 'Conversations', value: t.conversations },
    { label: 'Utilisateurs', value: t.users },
    { label: 'Satisfaction', value: t.satisfaction === null ? '—' : `${t.satisfaction} %`, sub: <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>{t.likes} <ThumbsUp size={12} /> · {t.dislikes} <ThumbsDown size={12} /></span> },
  ]
  const max = Math.max(1, ...stats.perDay.map(d => d.count))

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
        {kpis.map(k => (
          <Card key={k.label}>
            <div style={{ fontSize: '13px', color: MUTED }}>{k.label}</div>
            <div style={{ fontSize: '32px', fontWeight: 700, color: SAND, marginTop: '6px' }}>{k.value}</div>
            {k.sub && <div style={{ fontSize: '12px', color: MUTED, marginTop: '4px' }}>{k.sub}</div>}
          </Card>
        ))}
      </div>

      <Card>
        <div style={{ fontSize: '15px', fontWeight: 600, marginBottom: '16px' }}>Questions par jour (14 derniers jours)</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', height: '160px' }}>
          {stats.perDay.map(d => (
            <div key={d.day} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', height: '100%', justifyContent: 'flex-end' }}
              title={`${d.day} : ${d.count} question(s)`}>
              <span style={{ fontSize: '11px', color: MUTED }}>{d.count || ''}</span>
              <div style={{ width: '100%', maxWidth: '36px', height: `${(d.count / max) * 120}px`, minHeight: d.count ? '4px' : '2px',
                background: d.count ? SAND : 'rgba(255,255,255,0.08)', borderRadius: '6px 6px 2px 2px' }} />
              <span style={{ fontSize: '10px', color: MUTED }}>{d.day.slice(8, 10)}/{d.day.slice(5, 7)}</span>
            </div>
          ))}
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        <Card>
          <div style={{ fontSize: '15px', fontWeight: 600 }}>Questions sans réponse</div>
          <div style={{ fontSize: '12px', color: MUTED, margin: '4px 0 12px' }}>
            Informations à ajouter dans la base de connaissances
          </div>
          {stats.unanswered.length === 0
            ? <p style={{ fontSize: '13px', color: MUTED, display: 'flex', alignItems: 'center', gap: '6px' }}><Sparkles size={14} color={SAND} /> Aucune question sans réponse</p>
            : stats.unanswered.map((u, i) => (
              <div key={i} style={{ padding: '10px 0', borderTop: i ? BORDER : 'none', fontSize: '13.5px' }}>
                <div>{u.question}</div>
                <div style={{ fontSize: '11px', color: MUTED, marginTop: '2px' }}>{fmtDate(u.date)}</div>
              </div>
            ))}
        </Card>
        <Card>
          <div style={{ fontSize: '15px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>Réponses jugées pas utiles <ThumbsDown size={15} color={SAND} /></div>
          <div style={{ fontSize: '12px', color: MUTED, margin: '4px 0 12px' }}>À vérifier et corriger</div>
          {stats.disliked.length === 0
            ? <p style={{ fontSize: '13px', color: MUTED }}>Aucun avis négatif</p>
            : stats.disliked.map((d, i) => (
              <div key={i} style={{ padding: '10px 0', borderTop: i ? BORDER : 'none', fontSize: '13.5px' }}>
                <div style={{ fontWeight: 600 }}>{d.question}</div>
                <div style={{ color: MUTED, marginTop: '4px', fontSize: '12.5px' }}>{d.answer.replace(/[*_#`>]/g, '')}</div>
                <div style={{ fontSize: '11px', color: MUTED, marginTop: '2px' }}>{fmtDate(d.date)}</div>
              </div>
            ))}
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

  const input: React.CSSProperties = {
    width: '100%', padding: '10px 12px', borderRadius: '10px', fontSize: '14px', color: 'white',
    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', outline: 'none',
  }

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <Card>
        <div style={{ fontSize: '15px', fontWeight: 600, marginBottom: '4px' }}>Ajouter un document</div>
        <div style={{ fontSize: '12px', color: MUTED, marginBottom: '16px' }}>
          PDF, TXT ou MD (10 Mo max.). Le texte est découpé, vectorisé puis utilisé immédiatement par l’assistant.
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <input ref={inputRef} type="file" accept=".pdf,.txt,.md"
            onChange={e => { const f = e.target.files?.[0] || null; setFile(f); if (f && !source) setSource(f.name.replace(/\.[^.]+$/, '')) }}
            style={{ ...input, padding: '8px' }} />
          <input value={source} onChange={e => setSource(e.target.value)} placeholder="Nom de la source (ex. FAQ Nova Store)" style={input} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '14px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: MUTED, cursor: 'pointer' }}>
            <input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} />
            Remplacer la source si elle existe déjà
          </label>
          <button onClick={upload} disabled={!file || busy} style={{
            marginLeft: 'auto', padding: '10px 18px', borderRadius: '10px', fontSize: '14px', fontWeight: 600,
            background: SAND, color: CHARCOAL, border: 'none', cursor: file && !busy ? 'pointer' : 'not-allowed', opacity: file && !busy ? 1 : 0.5,
          }}>
            {busy ? 'Import en cours…' : 'Importer'}
          </button>
        </div>
        {notice && (
          <p style={{ marginTop: '12px', fontSize: '13px', color: SAND, display: 'flex', alignItems: 'center', gap: '6px' }}>
            {notice.kind === 'ok' ? <CircleCheck size={15} /> : <Trash2 size={15} />} {notice.text}
          </p>
        )}
        {error && <p style={{ marginTop: '12px', fontSize: '13px', color: '#f87171', display: 'flex', alignItems: 'center', gap: '6px' }}><CircleAlert size={15} /> {error}</p>}
      </Card>

      <Card>
        <div style={{ fontSize: '15px', fontWeight: 600, marginBottom: '12px' }}>Base de connaissances</div>
        {!docs ? <p style={{ color: MUTED, fontSize: '13px' }}>Chargement…</p>
          : docs.length === 0 ? <p style={{ color: MUTED, fontSize: '13px' }}>Aucun document indexé.</p>
            : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead>
                  <tr style={{ color: MUTED, fontSize: '12px', textAlign: 'left' }}>
                    <th style={{ padding: '8px 0', fontWeight: 500 }}>Source</th>
                    <th style={{ fontWeight: 500 }}>Type</th>
                    <th style={{ fontWeight: 500 }}>Pages</th>
                    <th style={{ fontWeight: 500 }}>Fragments</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {docs.map(d => (
                    <tr key={d.source} style={{ borderTop: BORDER }}>
                      <td style={{ padding: '12px 0' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><FileText size={15} color={SAND} /> {d.source}</span></td>
                      <td style={{ color: MUTED }}>{d.type}</td>
                      <td>{d.pages || '—'}</td>
                      <td>{d.chunks}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button onClick={() => remove(d.source)} style={{
                          padding: '6px 12px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer',
                          background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171',
                        }}>Supprimer</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
      </Card>
    </div>
  )
}
