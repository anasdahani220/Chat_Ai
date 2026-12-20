'use client'

import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUp, FileText, X } from 'lucide-react'
import type { Source } from '@/lib/types'

const CHARCOAL = '#1E1E1C'
const SAND = '#D8CBB3'

type Turn = { role: 'user' | 'assistant'; content: string; sources?: Source[] }

function visitorId(): string {
  try {
    const saved = localStorage.getItem('nova_widget_visitor')
    if (saved) return saved
    const id = crypto.randomUUID()
    localStorage.setItem('nova_widget_visitor', id)
    return id
  } catch {
    return crypto.randomUUID()
  }
}

/** Fenêtre de discussion affichée dans le widget (iframe) sur le site de la boutique */
export default function WidgetPage() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [cfg, setCfg] = useState({ shop_name: 'Nova Store', welcome_message: 'Comment puis-je vous aider ?', enabled: true })
  const [pageUrl, setPageUrl] = useState('')
  const [demoLeft, setDemoLeft] = useState<number | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/widget/config').then(r => r.json()).then(setCfg).catch(() => {})
    const params = new URLSearchParams(window.location.search)
    setPageUrl(params.get('page') || document.referrer || window.location.href)
  }, [])

  // Question tapée dans la barre du site (position centre) : envoyée automatiquement
  const autoSent = useRef(false)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q')
    if (q && pageUrl && !autoSent.current) { autoSent.current = true; send(q) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageUrl])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [turns, busy])

  const send = async (text?: string) => {
    const message = (text ?? input).trim()
    if (!message || busy) return
    const history = turns.map(t => ({ role: t.role, content: t.content }))
    setTurns(prev => [...prev, { role: 'user', content: message }])
    setInput('')
    setBusy(true)
    try {
      const res = await fetch('/api/widget/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, visitorId: visitorId(), history, pageUrl }),
      })
      if (!res.ok || !res.body) throw new Error(await res.text())
      const left = res.headers.get('x-demo-remaining')
      if (left !== null) setDemoLeft(Number(left))
      let sources: Source[] = []
      try { sources = JSON.parse(decodeURIComponent(res.headers.get('x-sources') || '%5B%5D')) } catch { sources = [] }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let text = ''
      setTurns(prev => [...prev, { role: 'assistant', content: '', sources }])
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        text += decoder.decode(value, { stream: true })
        setTurns(prev => { const n = [...prev]; n[n.length - 1] = { role: 'assistant', content: text, sources }; return n })
      }
      if (!text) throw new Error('Réponse vide')
    } catch (e) {
      const msg = e instanceof Error && e.message && e.message.length < 120 ? e.message : 'Désolé, une erreur est survenue. Réessayez.'
      setTurns(prev => {
        const n = [...prev]
        if (n[n.length - 1]?.role === 'assistant' && !n[n.length - 1].content) n.pop()
        return [...n, { role: 'assistant', content: msg }]
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: CHARCOAL, color: 'white', fontSize: '14px' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: '#181816' }}>
        <img src="/logo.png" alt="" style={{ width: '32px', height: '32px', borderRadius: '9px' }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>{cfg.shop_name}</div>
          <div style={{ fontSize: '12px', color: SAND, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#4ade80' }} /> Assistant en ligne
            {demoLeft !== null && <span style={{ color: 'rgba(255,255,255,0.6)' }}>· Démo : {demoLeft} message{demoLeft > 1 ? 's' : ''} restant{demoLeft > 1 ? 's' : ''}</span>}
          </div>
        </div>
        <button aria-label="Fermer" onClick={() => window.parent.postMessage({ type: 'nova-widget-close' }, '*')}
          style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', padding: '4px' }}>
          <X size={18} />
        </button>
      </header>

      <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ alignSelf: 'flex-start', maxWidth: '85%', padding: '10px 14px', borderRadius: '14px 14px 14px 4px', background: 'rgba(255,255,255,0.06)', lineHeight: 1.5 }}>
          Bonjour ! {cfg.welcome_message}
        </div>
        {!cfg.enabled && (
          <div role="alert" style={{ fontSize: '13px', color: 'var(--nv-danger)' }}>L’assistant est momentanément indisponible.</div>
        )}
        {turns.map((t, i) => (
          <div key={i} style={{
            alignSelf: t.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%', padding: '10px 14px', lineHeight: 1.55,
            borderRadius: t.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
            background: t.role === 'user' ? SAND : 'rgba(255,255,255,0.06)', color: t.role === 'user' ? CHARCOAL : 'white',
          }}>
            {t.role === 'assistant' ? (
              <>
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                  p: ({ children }) => <p style={{ margin: '4px 0' }}>{children}</p>,
                  ul: ({ children }) => <ul style={{ paddingLeft: '18px', margin: '4px 0' }}>{children}</ul>,
                  ol: ({ children }) => <ol style={{ paddingLeft: '18px', margin: '4px 0' }}>{children}</ol>,
                  strong: ({ children }) => <strong style={{ color: '#EAE1CF' }}>{children}</strong>,
                }}>{t.content || '…'}</ReactMarkdown>
                {!!t.sources?.length && t.content && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '8px' }}>
                    {t.sources.slice(0, 3).map((s, j) => (
                      <span key={j} title={s.excerpt} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', padding: '2px 8px', borderRadius: '999px', border: '1px solid rgba(216,203,179,0.3)', color: SAND }}>
                        <FileText size={11} /> {s.source}{s.page ? ` · p. ${s.page}` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : t.content}
          </div>
        ))}
        {busy && turns[turns.length - 1]?.role === 'user' && (
          <div className="nv-typing" aria-label="L’assistant écrit" style={{ alignSelf: 'flex-start', display: 'flex', gap: '5px', padding: '14px', borderRadius: '14px 14px 14px 4px', background: 'rgba(255,255,255,0.06)' }}>
            <span /><span /><span />
          </div>
        )}
        {turns.length === 0 && cfg.enabled && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
            {['Frais de livraison ?', 'Suivre ma commande', 'Délais de retour ?'].map(q => (
              <button key={q} type="button" onClick={() => send(q)} style={{
                fontSize: '13px', padding: '7px 12px', borderRadius: '999px', cursor: 'pointer',
                background: 'transparent', border: '1px solid rgba(216,203,179,0.35)', color: SAND,
              }}>{q}</button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={e => { e.preventDefault(); send() }} style={{ display: 'flex', gap: '8px', padding: '12px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <input value={input} onChange={e => setInput(e.target.value)} maxLength={1000} disabled={!cfg.enabled}
          placeholder="Écrivez votre question…"
          aria-label="Votre question" className="nv-field" style={{ flex: 1, height: '42px' }} />
        <button type="submit" aria-label="Envoyer" disabled={busy || !input.trim()} style={{
          width: '42px', borderRadius: '12px', border: 'none', background: SAND, color: CHARCOAL,
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: busy || !input.trim() ? 'not-allowed' : 'pointer', opacity: busy || !input.trim() ? 0.5 : 1,
        }}>
          <ArrowUp size={18} />
        </button>
      </form>
      <div style={{ textAlign: 'center', fontSize: '10.5px', color: 'rgba(255,255,255,0.5)', paddingBottom: '8px' }}>
        Réponses générées par IA à partir des informations de la boutique
      </div>
    </div>
  )
}
