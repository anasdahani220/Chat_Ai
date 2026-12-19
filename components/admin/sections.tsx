'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { confirmToast } from '@/lib/toast'
import { CircleAlert, CircleCheck, FileText, Loader2, ThumbsUp, Trash2, Upload } from 'lucide-react'
import { BORDER, Card, CardTitle, LoadError, MUTED, SAND, Skeleton } from './ui'
import { AnswerItem, LearnedAnswers } from './Learning'
import { locale, t } from '@/lib/i18n'

type Stats = {
  totals: {
    users: number; conversations: number; questions: number; answers: number
    likes: number; dislikes: number; widgetQuestions: number; whatsappQuestions?: number; appUsers?: number; widgetVisitors?: number; waContacts?: number; appConversations?: number; satisfaction: number | null; unansweredRecent: number
  }
  perDay: { day: string; count: number }[]
  unanswered: { id: string; question: string; date: string }[]
  disliked: { id: string; question: string; answer: string; date: string }[]
}
type Doc = { source: string; type: string; chunks: number; pages: number }
export function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    fetch('/api/admin/stats').then(async r => {
      if (!r.ok) throw new Error((await r.json()).error || r.statusText)
      setStats(await r.json()); setError('')
    }).catch(e => setError(String(e.message || e)))
  }, [version])

  if (error) return <LoadError message={t('Statistiques indisponibles : {e}', { e: error })} onRetry={() => setVersion(v => v + 1)} />
  if (!stats) return (
    <div style={{ display: 'grid', gap: '20px' }} aria-busy="true" aria-label={t("Chargement des statistiques")}>
      <Skeleton h={96} r={16} /><Skeleton h={240} r={16} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '20px' }}><Skeleton h={180} r={16} /><Skeleton h={180} r={16} /></div>
    </div>
  )

  const tot = stats.totals
  const wa = tot.whatsappQuestions ?? 0
  const total = tot.questions + tot.widgetQuestions + wa
  const perChannel = (a: number, w: number, x: number) => t('{a} app · {w} widget · {x} WhatsApp', { a, w, x })
  const stats4 = [
    { label: t('Questions posées'), value: total.toLocaleString(locale()), sub: perChannel(tot.questions, tot.widgetQuestions, wa) },
    { label: t('Conversations'), value: tot.conversations.toLocaleString(locale()), sub: tot.appConversations !== undefined ? perChannel(tot.appConversations, tot.widgetVisitors ?? 0, tot.waContacts ?? 0) : undefined },
    { label: t('Clients'), value: tot.users.toLocaleString(locale()), sub: tot.appUsers !== undefined ? perChannel(tot.appUsers, tot.widgetVisitors ?? 0, tot.waContacts ?? 0) : undefined },
    { label: t('Satisfaction'), value: tot.satisfaction === null ? t('Pas encore d’avis') : `${tot.satisfaction} %`, sub: tot.likes + tot.dislikes ? t('{l} utiles · {d} pas utiles', { l: tot.likes, d: tot.dislikes }) : undefined },
  ]
  const max = Math.max(1, ...stats.perDay.map(d => d.count))
  const today = new Date().toISOString().slice(0, 10)
  const sum14 = stats.perDay.reduce((a, d) => a + d.count, 0)

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px' }}>
      {/* Chiffres clés : une seule bande, chiffres en couleur de texte, l'accent reste pour les actions */}
      <Card style={{ padding: 0 }}>
        <dl className="nv-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', margin: 0 }}>
          {stats4.map((k, i) => (
            <div key={k.label} style={{ padding: '18px 20px', borderLeft: i ? BORDER : 'none' }} className="nv-stat">
              <dt style={{ fontSize: '13px', color: MUTED }}>{k.label}</dt>
              <dd className="nv-num" style={{ margin: '6px 0 0', fontSize: typeof k.value === 'string' && k.value.length > 8 ? '16px' : '26px', fontWeight: 650, letterSpacing: '-0.02em' }}>{k.value}</dd>
              {k.sub && <dd className="nv-num" style={{ margin: '4px 0 0', fontSize: '12.5px', color: MUTED }}>{k.sub}</dd>}
            </div>
          ))}
        </dl>
      </Card>

      <Card hover="glow">
        <CardTitle title={t("Questions par jour")} hint={t(sum14 > 1 ? '{n} questions sur les 14 derniers jours (app, widget et WhatsApp).' : '{n} question sur les 14 derniers jours (app, widget et WhatsApp).', { n: sum14 })} />
        {sum14 === 0 ? (
          <p style={{ fontSize: '13.5px', color: MUTED, margin: 0 }}>{t("Aucune question pour l’instant. Partagez le chat ou installez le widget (onglet Widget) pour recevoir les premières.")}</p>
        ) : (
          <div role="img" aria-label={t('Questions par jour : {list}', { list: stats.perDay.map(d => `${d.day.slice(8, 10)}/${d.day.slice(5, 7)} ${d.count}`).join(', ') })}
            style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '170px', borderBottom: BORDER }}>
            {stats.perDay.map(d => (
              <div key={d.day} title={t('{date} : {n} question(s)', { date: `${d.day.slice(8, 10)}/${d.day.slice(5, 7)}`, n: d.count })}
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
                {d.day === today ? <><span className="nv-hide-sm">{t('Auj.')}</span><span className="nv-show-sm">{d.day.slice(8, 10)}</span></> : <><span className="nv-hide-sm">{d.day.slice(8, 10)}/{d.day.slice(5, 7)}</span><span className="nv-show-sm">{d.day.slice(8, 10)}</span></>}
              </span>
            ))}
          </div>
        )}
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '20px' }}>
        <Card hover="glow">
          <CardTitle title={t("Questions sans réponse")} hint={t("Écrivez la réponse : l’assistant l’apprend et l’utilisera la prochaine fois.")} />
          {stats.unanswered.length === 0
            ? <p style={{ fontSize: '13.5px', color: MUTED, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}><CircleCheck size={15} color="var(--nv-success)" /> {t("Toutes les questions récentes ont reçu une réponse.")}</p>
            : <ul style={{ margin: '-12px 0 0', padding: 0 }}>{stats.unanswered.map(u => (
              <AnswerItem key={u.id} item={u} mode="unanswered" onDone={id => setStats(s => s && { ...s, unanswered: s.unanswered.filter(x => x.id !== id) })} />
            ))}</ul>}
        </Card>
        <Card hover="glow">
          <CardTitle title={t("Réponses jugées pas utiles")} hint={t("Corrigez la réponse : l’assistant répondra ainsi aux prochaines questions.")} />
          {stats.disliked.length === 0
            ? <p style={{ fontSize: '13.5px', color: MUTED, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}><ThumbsUp size={15} color="var(--nv-success)" /> {t("Aucun avis négatif à traiter.")}</p>
            : <ul style={{ margin: '-12px 0 0', padding: 0 }}>{stats.disliked.map(d => (
              <AnswerItem key={d.id} item={d} mode="corrected" onDone={id => setStats(s => s && { ...s, disliked: s.disliked.filter(x => x.id !== id) })} />
            ))}</ul>}
        </Card>
      </div>
    </div>
  )
}

export function Documents() {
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
    if (!r.ok) { setError(data.error || t('Échec de l’import')); return }
    setNotice({ kind: 'ok', text: t('« {s} » importé : {p} page(s), {c} fragment(s).', { s: data.source, p: data.pages, c: data.chunks }) })
    setFile(null); setSource('')
    if (inputRef.current) inputRef.current.value = ''
    load()
  }

  const remove = async (s: string) => {
    if (!(await confirmToast(t('Supprimer « {s} » ?', { s }), { description: t('Tous ses fragments seront retirés de la base de connaissances.') }))) return
    const r = await fetch(`/api/admin/documents?source=${encodeURIComponent(s)}`, { method: 'DELETE' })
    const data = await r.json()
    if (!r.ok) setError(data.error)
    else { setNotice({ kind: 'deleted', text: t('« {s} » supprimé ({n} fragments).', { s, n: data.deleted }) }); load() }
  }

  const [over, setOver] = useState(false)
  const pick = (f: File | null) => {
    if (f && !/\.(pdf|txt|md)$/i.test(f.name)) { setError(t('Format non pris en charge : PDF, TXT ou MD uniquement.')); return }
    if (f && f.size > 10 * 1024 * 1024) { setError(t('Fichier trop lourd : 10 Mo maximum.')); return }
    setError(''); setFile(f)
    if (f && !source) setSource(f.name.replace(/\.[^.]+$/, ''))
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px' }}>
      <Card>
        <CardTitle title={t("Ajouter un document")} hint={t("PDF, TXT ou MD (10 Mo max.). Le texte est découpé puis utilisé immédiatement par l’assistant.")} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '12px' }}>
          <label className="nv-drop" data-over={over}
            onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
            onDrop={e => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0] || null) }}>
            <input ref={inputRef} type="file" accept=".pdf,.txt,.md" className="sr-only" onChange={e => pick(e.target.files?.[0] || null)} />
            <Upload size={20} color={SAND} />
            {file
              ? <span style={{ color: 'var(--nv-text)' }}>{file.name} <span className="nv-num" style={{ color: MUTED }}>· {(file.size / 1024).toFixed(0)} Ko</span></span>
              : <span><strong style={{ color: 'var(--nv-text)', fontWeight: 500 }}>{t("Choisir un fichier")}</strong> {t("ou le déposer ici")}</span>}
          </label>
          <div style={{ display: 'grid', gap: '10px', alignContent: 'start' }}>
            <label htmlFor="doc-source" className="nv-label" style={{ margin: 0 }}>{t("Nom de la source")}</label>
            <input id="doc-source" className="nv-field" value={source} onChange={e => setSource(e.target.value)} placeholder={t("ex. FAQ Nova Store")} />
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: MUTED, cursor: 'pointer' }}>
              <input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} />
              {t('Remplacer la source si elle existe déjà')}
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
            {busy ? <><Loader2 size={15} className="animate-spin" /> {t("Import en cours…")}</> : <><Upload size={15} /> {t("Importer")}</>}
          </button>
        </div>
      </Card>

      <Card>
        <CardTitle title={t("Base de connaissances")} hint={docs ? t(docs.length > 1 ? '{n} documents utilisés par l’assistant.' : '{n} document utilisé par l’assistant.', { n: docs.length }) : undefined} />
        {!docs ? <div style={{ display: 'grid', gap: '10px' }}><Skeleton h={40} /><Skeleton h={40} /></div>
          : docs.length === 0 ? (
            <p style={{ color: MUTED, fontSize: '13.5px', margin: 0 }}>{t("Aucun document. Importez votre FAQ ou vos conditions de vente pour que l’assistant puisse répondre.")}</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="nv-table">
                <thead><tr><th>{t("Source")}</th><th>{t("Type")}</th><th>{t("Pages")}</th><th>{t("Fragments")}</th><th><span className="sr-only">{t("Actions")}</span></th></tr></thead>
                <tbody>
                  {docs.map(d => (
                    <tr key={d.source}>
                      <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><FileText size={15} color={SAND} /> {d.source}</span></td>
                      <td style={{ color: MUTED, textTransform: 'uppercase', fontSize: '12.5px' }}>{d.type}</td>
                      <td>{d.pages || '—'}</td>
                      <td>{d.chunks}</td>
                      <td style={{ textAlign: 'right', paddingRight: 0 }}>
                        <button type="button" className="nv-icon-btn nv-danger-btn" onClick={() => remove(d.source)} aria-label={`Supprimer « ${d.source} »`} title={t("Supprimer")}>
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

      <LearnedAnswers />
    </div>
  )
}
