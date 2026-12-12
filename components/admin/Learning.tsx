'use client'

import { useEffect, useState } from 'react'
import { Check, GraduationCap, Loader2, MessageSquareReply, Pencil, Trash2, X } from 'lucide-react'
import { confirmToast, notify } from '@/lib/toast'
import { languageInstruction } from '@/lib/prompt'
import { BORDER, Card, CardTitle, LoadError, MUTED, SAND, Skeleton } from './ui'
import { locale, t } from '@/lib/i18n'

const isDarija = (text: string) => /darija|arabe/.test(languageInstruction(text).slice(0, 60))

const fmtDate = (d: string) => new Date(d).toLocaleString(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

async function postAnswer(body: Record<string, unknown>) {
  const r = await fetch('/api/admin/answers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(data.error || `Erreur ${r.status}`)
  return data
}

/**
 * Une question du tableau de bord à traiter : le gérant écrit (ou corrige) la réponse,
 * elle est enregistrée et indexée, et l'assistant l'utilisera aux prochaines questions.
 */
export function AnswerItem({ item, mode, onDone }: {
  item: { id: string; question: string; answer?: string; date: string }
  mode: 'unanswered' | 'corrected'
  onDone: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const question = item.question
  const [answer, setAnswer] = useState(mode === 'corrected' ? (item.answer ?? '') : '')
  const [busy, setBusy] = useState<'' | 'save' | 'dismiss'>('')
  const [error, setError] = useState('')
  const qId = `q-${item.id}`, aId = `a-${item.id}`

  const save = async () => {
    setError('')
    if (answer.trim().length < 2) return setError(t('Écrivez la réponse.'))
    setBusy('save')
    try {
      await postAnswer({ messageId: item.id, question, answer, origin: mode })
      notify.success(mode === 'unanswered' ? t('Réponse ajoutée : l’assistant l’utilisera désormais.') : t('Correction enregistrée : l’assistant répondra ainsi désormais.'))
      onDone(item.id)
      window.dispatchEvent(new Event('nv-notifications'))
    } catch (e) { setError(e instanceof Error ? e.message : t('Erreur')); setBusy('') }
  }

  const dismiss = async () => {
    setBusy('dismiss')
    try { await postAnswer({ messageId: item.id, dismiss: true }); onDone(item.id); window.dispatchEvent(new Event('nv-notifications')) }
    catch (e) { notify.error(e instanceof Error ? e.message : t('Erreur')); setBusy('') }
  }

  return (
    <li style={{ padding: '12px 0', borderTop: BORDER, fontSize: '13.5px', listStyle: 'none' }}>
      {!open ? (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: mode === 'corrected' ? 600 : 400 }}>{item.question}</div>
            {mode === 'corrected' && item.answer && (
              <div style={{ color: MUTED, marginTop: '4px', fontSize: '13px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {item.answer.replace(/[*_#`>]/g, '')}
              </div>
            )}
            <div className="nv-num" style={{ fontSize: '12px', color: MUTED, marginTop: '3px' }}>{fmtDate(item.date)}</div>
          </div>
          <button type="button" className="nv-btn nv-btn-soft" style={{ height: '32px', fontSize: '13px', flexShrink: 0 }} onClick={() => setOpen(true)}>
            {mode === 'unanswered' ? <><MessageSquareReply size={14} /> {t("Répondre")}</> : <><Pencil size={14} /> {t("Corriger")}</>}
          </button>
        </div>
      ) : (
        <form onSubmit={e => { e.preventDefault(); save() }} style={{ display: 'grid', gap: '10px' }}
          onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
          <div>
            {/* La question vient du client : affichée, jamais modifiable */}
            <span className="nv-label">{t("Question du client")}</span>
            <div id={qId} aria-readonly="true" style={{ padding: '9px 12px', borderRadius: '10px', background: 'var(--nv-raise-2)', border: '1px solid var(--nv-line)', fontSize: '13.5px', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{question}</div>
          </div>
          <div>
            <label htmlFor={aId} className="nv-label">{mode === 'unanswered' ? t('Votre réponse') : t('Réponse corrigée')}</label>
            <textarea id={aId} className="nv-field" autoFocus rows={4} value={answer} onChange={e => setAnswer(e.target.value)} maxLength={4000}
              placeholder={mode === 'unanswered' ? t('Ex. Oui, nous livrons à Laâyoune du lundi au samedi, en 3 à 5 jours ouvrables.') : ''}
              style={{ height: 'auto', padding: '10px 14px', lineHeight: 1.5, resize: 'vertical' }} />
            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: MUTED }}>
              {isDarija(question)
                ? t('Le client a écrit en darija : écrivez la réponse en français ou en darija, l’assistant répondra toujours en darija à ce client.')
                : t('Écrivez dans la langue de votre choix : l’assistant répond toujours dans la langue du client, pour cette question et les questions proches.')}
            </p>
          </div>
          {error && <p role="alert" style={{ margin: 0, fontSize: '13px', color: 'var(--nv-danger)' }}>{error}</p>}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="submit" className="nv-btn nv-btn-primary" style={{ height: '36px', fontSize: '13.5px' }} disabled={!!busy}>
              {busy === 'save' ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {mode === 'unanswered' ? t('Ajouter la réponse') : t('Enregistrer la correction')}
            </button>
            <button type="button" className="nv-btn" style={{ height: '36px', fontSize: '13.5px', background: 'transparent', color: 'var(--nv-text)', borderColor: 'var(--nv-line-strong)' }}
              onClick={() => setOpen(false)} disabled={!!busy}>{t("Annuler")}</button>
            <button type="button" className="nv-btn" style={{ height: '36px', fontSize: '13px', background: 'transparent', color: MUTED, marginLeft: 'auto' }}
              onClick={dismiss} disabled={!!busy} title={t("Retirer de la liste sans enregistrer de réponse")}>
              {busy === 'dismiss' ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />} {t('Ignorer')}
            </button>
          </div>
        </form>
      )}
    </li>
  )
}

type Qa = { id: string; question: string; answer: string; origin: string; updated_at: string }

/** Liste des réponses apprises (onglet Documents) : modifier ou supprimer */
export function LearnedAnswers() {
  const [items, setItems] = useState<Qa[] | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [editing, setEditing] = useState<Qa | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch('/api/admin/answers').then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error)
      setItems(data.answers); setError('')
    }).catch(e => { setError(String(e.message || e)); setItems([]) })
  }, [version])

  const save = async () => {
    if (!editing) return
    setBusy(true)
    const r = await fetch('/api/admin/answers', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing) })
    const data = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) return notify.error(data.error || t('Enregistrement impossible'))
    setItems(list => list?.map(x => x.id === editing.id ? { ...editing, updated_at: new Date().toISOString() } : x) ?? null)
    setEditing(null)
    notify.success(t('Réponse mise à jour'))
  }

  const remove = async (qa: Qa) => {
    if (!await confirmToast(t('Supprimer cette réponse ?'), { description: t('L’assistant ne l’utilisera plus.'), confirmLabel: t('Supprimer') })) return
    const r = await fetch(`/api/admin/answers?id=${qa.id}`, { method: 'DELETE' })
    if (!r.ok) return notify.error(t('Suppression impossible'))
    setItems(list => list?.filter(x => x.id !== qa.id) ?? null)
  }

  return (
    <Card>
      <CardTitle title={t("Réponses de la boutique")}
        hint={t("Réponses ajoutées ou corrigées depuis le tableau de bord. L’assistant les utilise en priorité.")} />
      {error ? <LoadError message={error} onRetry={() => { setItems(null); setVersion(v => v + 1) }} />
        : !items ? <div style={{ display: 'grid', gap: '10px' }}><Skeleton h={48} /><Skeleton h={48} /></div>
          : items.length === 0 ? (
            <p style={{ margin: 0, fontSize: '13.5px', color: MUTED, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <GraduationCap size={16} color={SAND} /> {t('Aucune pour l’instant. Répondez aux « Questions sans réponse » du tableau de bord pour enrichir l’assistant.')}
            </p>
          ) : (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {items.map((qa, i) => (
                <li key={qa.id} style={{ padding: '12px 0', borderTop: i ? BORDER : 'none', fontSize: '13.5px' }}>
                  {editing?.id === qa.id ? (
                    <form onSubmit={e => { e.preventDefault(); save() }} style={{ display: 'grid', gap: '8px' }} onKeyDown={e => { if (e.key === 'Escape') setEditing(null) }}>
                      <input className="nv-field" style={{ height: '40px' }} aria-label={t("Question")} value={editing.question} onChange={e => setEditing({ ...editing, question: e.target.value })} />
                      <textarea className="nv-field" aria-label={t("Réponse")} rows={3} value={editing.answer} onChange={e => setEditing({ ...editing, answer: e.target.value })}
                        style={{ height: 'auto', padding: '10px 14px', lineHeight: 1.5, resize: 'vertical' }} autoFocus />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button type="submit" className="nv-btn nv-btn-primary" style={{ height: '34px', fontSize: '13px' }} disabled={busy}>
                          {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {t('Enregistrer')}
                        </button>
                        <button type="button" className="nv-btn" onClick={() => setEditing(null)} style={{ height: '34px', fontSize: '13px', background: 'transparent', color: 'var(--nv-text)', borderColor: 'var(--nv-line-strong)' }}>{t("Annuler")}</button>
                      </div>
                    </form>
                  ) : (
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600 }}>{qa.question}</div>
                        <div style={{ color: 'var(--nv-text-2)', marginTop: '4px', whiteSpace: 'pre-wrap' }}>{qa.answer}</div>
                        <div className="nv-num" style={{ fontSize: '12px', color: MUTED, marginTop: '4px' }}>
                          {qa.origin === 'corrected' ? t('Correction') : t('Ajout')} · {fmtDate(qa.updated_at)}
                        </div>
                      </div>
                      <button type="button" className="nv-icon-btn" onClick={() => setEditing(qa)} aria-label={t("Modifier la réponse")} title={t("Modifier")}><Pencil size={15} /></button>
                      <button type="button" className="nv-icon-btn nv-danger-btn" onClick={() => remove(qa)} aria-label={t("Supprimer la réponse")} title={t("Supprimer")}><Trash2 size={15} /></button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
    </Card>
  )
}
