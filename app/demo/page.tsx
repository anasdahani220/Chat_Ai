'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowUp, Check, CheckCheck, Languages, MessageCircle, Moon, ShieldCheck, Sun } from 'lucide-react'
import { PorterlyFull } from '@/components/PorterlyLogo'
import { getLang, t, useI18n } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { contactLink } from '@/lib/contact'

/** Démo publique : simulateur WhatsApp (aucun vrai message, numéro fictif, 6 messages par visiteur) */

type Confirm = { number: string; state: 'pending' | 'confirmed' | 'cancelled' }
type Msg = { id: number; role: 'user' | 'assistant'; text: string; time: string; confirm?: Confirm }

// Couleurs du simulateur : sombres (thème sombre) ou claires façon WhatsApp (thème clair), voir le bloc <style> en bas
const BG = 'var(--wa-bg)', BAR = 'var(--wa-bar)', IN = 'var(--wa-in)', OUT = 'var(--wa-out)', TEXT = 'var(--wa-text)', SUB = 'var(--wa-sub)', LINK = 'var(--wa-link)', GREEN = '#00A884'

/** Langue + thème, en haut à droite (styles en ligne : indépendants du CSS de l'administration) */
function DemoControls() {
  const { lang, setLang } = useI18n()
  const { theme, setPref } = useTheme()
  const box = { display: 'inline-flex', alignItems: 'center', height: '36px', borderRadius: '10px', background: 'var(--nv-raise, rgba(255,255,255,.06))', border: '1px solid var(--nv-line, rgba(255,255,255,.12))', color: 'var(--nv-text, #fff)' } as const
  return (
    <div style={{ position: 'absolute', top: '16px', right: '16px', display: 'flex', gap: '8px', zIndex: 5 }}>
      <button type="button" onClick={() => setPref(theme === 'light' ? 'dark' : 'light')} aria-label={t('Thème')} title={t('Thème')}
        style={{ ...box, width: '36px', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
        {theme === 'light' ? <Sun size={17} /> : <Moon size={17} />}
      </button>
      <div role="group" aria-label={t('Langue de l’interface')} style={{ ...box, padding: '3px', gap: '2px' }}>
        <Languages size={15} aria-hidden style={{ margin: '0 4px 0 6px', color: 'var(--nv-text-3, #999)' }} />
        {(['fr', 'en'] as const).map(l => (
          <button key={l} type="button" lang={l} aria-pressed={lang === l} aria-label={l === 'fr' ? 'Français' : 'English'} onClick={() => setLang(l)}
            style={{ height: '28px', padding: '0 9px', borderRadius: '7px', border: 0, cursor: 'pointer', fontSize: '12.5px', fontWeight: 600, fontFamily: 'inherit',
              background: lang === l ? 'var(--nv-sand, #D8CBB3)' : 'transparent', color: lang === l ? 'var(--nv-ink, #1E1E1C)' : 'var(--nv-text-2, #bbb)' }}>{l.toUpperCase()}</button>
        ))}
      </div>
    </div>
  )
}

/** Langue des réponses fixes (confirmation, boutons) : celle du dernier message du client, sinon celle de la page */
const EN_WORDS = /\b(the|i|want|my|please|order|yes|no|black|quantity|colou?r|how|what|which|you|is|are|to|a|an|have|this|one|name|city|address|hello|hi|thanks|bags?)\b/gi
const FR_WORDS = /\b(le|la|les|je|veux|ma|mon|commande|oui|non|noir|quantité|couleur|comment|quel|quels|quelle|est|sont|un|une|des|ce|nom|ville|adresse|bonjour|salut|merci|sac|sacs|avez|vous)\b/gi
function replyLang(lastUserText: string | undefined): 'fr' | 'en' {
  if (lastUserText) {
    const en = (lastUserText.match(EN_WORDS) || []).length, fr = (lastUserText.match(FR_WORDS) || []).length
    if (en > fr) return 'en'
    if (fr > en) return 'fr'
  }
  return getLang() === 'en' ? 'en' : 'fr'
}

const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function visitorId(): string {
  try {
    const saved = localStorage.getItem('nv-demo-visitor')
    if (saved) return saved
    const id = crypto.randomUUID()
    localStorage.setItem('nv-demo-visitor', id)
    return id
  } catch { return crypto.randomUUID() }
}

/** *gras* à la façon de WhatsApp */
function rich(text: string) {
  return text.split(/(\*[^*\n]+\*)/g).map((part, i) =>
    part.length > 2 && part.startsWith('*') && part.endsWith('*') ? <strong key={i}>{part.slice(1, -1)}</strong> : <span key={i}>{part}</span>)
}

export default function DemoPage() {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useState<number | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [unlimited, setUnlimited] = useState(false)
  const [lang, setLang] = useState<'fr' | 'en'>('fr')
  const L = (fr: string, en: string) => (lang === 'en' ? en : fr)
  const endRef = useRef<HTMLDivElement>(null)
  const idRef = useRef(1)
  const vid = useRef('')
  useEffect(() => { vid.current = visitorId(); setLang(getLang() === 'en' ? 'en' : 'fr') }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, busy])

  const add = (m: Omit<Msg, 'id' | 'time'>) => setMsgs(prev => [...prev, { ...m, id: idRef.current++, time: now() }])

  const call = async (body: Record<string, unknown>) => {
    const res = await fetch('/api/demo/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visitorId: vid.current, lang, ...body }) })
    if (res.status === 429) {
      const txt = await res.text()
      if (/limite de la démo/i.test(txt)) setBlocked(true)
      throw new Error(txt.length < 140 ? txt : t('Trop de requêtes, réessayez dans quelques minutes.'))
    }
    if (!res.ok) throw new Error(t('Désolé, une erreur est survenue. Réessayez.'))
    return res.json() as Promise<{ reply: string; remaining?: number | null; unlimited?: boolean; confirmation?: { number: string; text: string } | null }>
  }

  const send = async (text?: string) => {
    const message = (text ?? input).trim()
    if (!message || busy || blocked) return
    const msgLang = replyLang(message)
    setLang(msgLang)
    const history = msgs.filter(m => !m.confirm).map(m => ({ role: m.role, content: m.text })).slice(-10)
    add({ role: 'user', text: message })
    setInput('')
    setBusy(true)
    try {
      const r = await call({ message, history, lang: msgLang })
      if (r.unlimited) setUnlimited(true)
      else if (typeof r.remaining === 'number') { setLeft(r.remaining); if (r.remaining === 0) setBlocked(true) }
      add({ role: 'assistant', text: r.reply })
      if (r.confirmation) add({ role: 'assistant', text: r.confirmation.text, confirm: { number: r.confirmation.number, state: 'pending' } })
    } catch (e) {
      add({ role: 'assistant', text: e instanceof Error ? e.message : t('Désolé, une erreur est survenue. Réessayez.') })
    } finally { setBusy(false) }
  }

  const answer = async (m: Msg, action: 'confirm' | 'cancel') => {
    if (!m.confirm || m.confirm.state !== 'pending' || busy) return
    setMsgs(prev => prev.map(x => x.id === m.id ? { ...x, confirm: { ...x.confirm!, state: action === 'confirm' ? 'confirmed' : 'cancelled' } } : x))
    add({ role: 'user', text: action === 'confirm' ? L('Confirmer', 'Confirm') : L('Annuler', 'Cancel') })
    setBusy(true)
    try { add({ role: 'assistant', text: (await call({ action, number: m.confirm.number })).reply }) }
    catch (e) { add({ role: 'assistant', text: e instanceof Error ? e.message : t('Désolé, une erreur est survenue. Réessayez.') }) }
    finally { setBusy(false) }
  }

  const suggestions = [t('Quels sacs avez-vous en noir ?'), t('Combien coûte la livraison à Agadir ?'), t('Je veux commander un sac')]

  return (
    <main style={{ minHeight: '100vh', background: 'var(--nv-ink, #1E1E1C)', color: 'var(--nv-text, #fff)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '28px 20px', boxSizing: 'border-box', position: 'relative' }}>
      <DemoControls />
      <div style={{ display: 'flex', gap: '56px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '980px', width: '100%' }}>
        <section style={{ flex: '1 1 320px', maxWidth: '440px' }}>
          <PorterlyFull height={30} />
          <h1 style={{ fontSize: 'clamp(26px, 4vw, 36px)', lineHeight: 1.12, letterSpacing: '-0.03em', fontWeight: 650, margin: '28px 0 12px' }}>
            {t('Essayez l’assistant sur WhatsApp')}
          </h1>
          <p style={{ fontSize: '15.5px', lineHeight: 1.55, color: 'var(--nv-text-2, rgba(255,255,255,.66))', margin: 0 }}>
            {t('Posez une question sur la boutique, demandez un produit, puis passez une commande : le client la confirme d’un appui, comme sur le vrai WhatsApp.')}
          </p>
          <ul style={{ listStyle: 'none', padding: 0, margin: '22px 0 0', display: 'grid', gap: '10px', fontSize: '14px', color: 'var(--nv-text-2, rgba(255,255,255,.66))' }}>
            {[t('Réponses à partir du catalogue et des documents de la boutique'), t('Commande en paiement à la livraison, confirmée par boutons'), t('Répond dans votre langue, darija compris')].map(x => (
              <li key={x} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}><Check size={16} style={{ marginTop: '2px', flexShrink: 0, color: 'var(--nv-sand, #D8CBB3)' }} />{x}</li>
            ))}
          </ul>
          <p style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '12.5px', lineHeight: 1.5, color: 'var(--nv-text-3, rgba(255,255,255,.56))', margin: '24px 0 0' }}>
            <ShieldCheck size={15} style={{ marginTop: '1px', flexShrink: 0 }} />
            {t('Simulation : aucun vrai message WhatsApp n’est envoyé et aucun numéro n’est demandé. Démo limitée à 6 messages par visiteur.')}
          </p>
          <div style={{ marginTop: '28px', paddingTop: '22px', borderTop: '1px solid var(--nv-line, rgba(255,255,255,.1))' }}>
            <div style={{ fontSize: '15px', fontWeight: 600 }}>{t('Envie de cet assistant pour votre boutique ?')}</div>
            <div style={{ display: 'flex', gap: '14px', marginTop: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              <a href={contactLink(getLang() === 'en' ? 'en' : 'fr')} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 16px', borderRadius: '10px', background: 'var(--nv-sand, #D8CBB3)', color: 'var(--nv-ink, #1E1E1C)', fontSize: '14px', fontWeight: 600, textDecoration: 'none' }}><MessageCircle size={16} /> {t('Me contacter sur WhatsApp')}</a>
              <Link href="/login" style={{ fontSize: '13.5px', color: 'var(--nv-text-2, rgba(255,255,255,.66))', textDecoration: 'underline', textUnderlineOffset: '3px' }}>{t('Se connecter')}</Link>
            </div>
          </div>
        </section>

        <section className="nv-wa" aria-label={t('Simulateur WhatsApp')} style={{ flex: '0 1 380px', width: '100%', maxWidth: '380px', height: 'min(700px, calc(100vh - 56px))', minHeight: '520px', display: 'flex', flexDirection: 'column', background: BG, borderRadius: '30px', overflow: 'hidden', boxShadow: '0 0 0 1px var(--wa-sep), 0 30px 70px var(--wa-shadow)', color: TEXT, fontSize: '14.5px' }}>
          <header style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', background: BAR }}>
            <img src="/logo.png" alt="" style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '15.5px' }}>Nova Store</div>
              <div style={{ fontSize: '12px', color: SUB }}>{busy ? t('écrit…') : unlimited ? t('mode administrateur : sans limite') : left !== null ? t('{n} messages restants', { n: left }) : t('en ligne')}</div>
            </div>
          </header>

          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ flexShrink: 0, alignSelf: 'center', background: BAR, color: SUB, fontSize: '11.5px', padding: '4px 10px', borderRadius: '8px', margin: '2px 0 8px' }}>{t('Aujourd’hui')}</div>
            {msgs.length === 0 && (
              <div style={{ flexShrink: 0, display: 'grid', gap: '8px', justifyItems: 'start', marginTop: '4px' }}>
                <div style={{ background: IN, padding: '9px 12px', borderRadius: '4px 12px 12px 12px', maxWidth: '88%', lineHeight: 1.45 }}>
                  {t('Bonjour ! Je suis l’assistant de Nova Store. Comment puis-je vous aider ?')}
                </div>
                {suggestions.map(s => (
                  <button key={s} type="button" onClick={() => send(s)} disabled={busy}
                    style={{ background: 'transparent', color: LINK, border: '1px solid var(--wa-link-line)', borderRadius: '16px', padding: '7px 13px', fontSize: '13.5px', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}>{s}</button>
                ))}
              </div>
            )}
            {msgs.map(m => {
              const mine = m.role === 'user'
              return (
                <div key={m.id} style={{ flexShrink: 0, alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '86%', background: mine ? OUT : IN, borderRadius: mine ? '12px 4px 12px 12px' : '4px 12px 12px 12px', overflow: 'hidden' }}>
                  <div style={{ padding: '7px 10px 4px 11px', whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.42 }}>{rich(m.text)}</div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '4px', padding: '0 9px 5px', fontSize: '11px', color: SUB }}>
                    {m.time}{mine && <CheckCheck size={14} color={LINK} />}
                  </div>
                  {m.confirm && (
                    <div style={{ borderTop: '1px solid rgba(255,255,255,.1)' }}>
                      {m.confirm.state === 'pending'
                        ? (['confirm', 'cancel'] as const).map((a, i) => (
                          <button key={a} type="button" onClick={() => answer(m, a)} disabled={busy}
                            style={{ display: 'block', width: '100%', background: 'transparent', border: 0, borderTop: i ? '1px solid var(--wa-sep)' : 0, color: LINK, fontSize: '14.5px', fontWeight: 500, padding: '10px', cursor: 'pointer', fontFamily: 'inherit' }}>
                            {a === 'confirm' ? L('Confirmer', 'Confirm') : L('Annuler', 'Cancel')}
                          </button>))
                        : <div style={{ padding: '9px', textAlign: 'center', color: SUB, fontSize: '13px' }}>{m.confirm.state === 'confirmed' ? L('Commande confirmée', 'Order confirmed') : L('Commande annulée', 'Order cancelled')}</div>}
                    </div>
                  )}
                </div>
              )
            })}
            {busy && (
              <div aria-label={t('écrit…')} style={{ flexShrink: 0, alignSelf: 'flex-start', background: IN, borderRadius: '4px 12px 12px 12px', padding: '11px 14px', display: 'flex', gap: '4px' }}>
                {[0, 1, 2].map(i => <span key={i} className="nv-typing-dot" style={{ width: '6px', height: '6px', borderRadius: '50%', background: SUB, display: 'block', animation: `nv-typing 1.1s ${i * 0.15}s infinite ease-in-out` }} />)}
              </div>
            )}
            <div ref={endRef} style={{ flexShrink: 0, height: 1 }} />
          </div>

          <form onSubmit={e => { e.preventDefault(); send() }} style={{ display: 'flex', gap: '8px', padding: '10px 10px 12px', background: BG }}>
            <input className="nv-demo-input" value={input} onChange={e => setInput(e.target.value)} maxLength={500} disabled={blocked}
              placeholder={blocked ? t('Démo terminée — merci !') : t('Écrivez un message…')} aria-label={t('Message')}
              style={{ flex: 1, minWidth: 0, background: IN, color: TEXT, border: 0, borderRadius: '22px', padding: '11px 16px', fontSize: '15px', outline: 'none', fontFamily: 'inherit' }} />
            <button type="submit" disabled={busy || blocked || !input.trim()} aria-label={t('Envoyer')}
              style={{ width: '44px', height: '44px', borderRadius: '50%', border: 0, background: GREEN, color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer', opacity: busy || blocked || !input.trim() ? 0.5 : 1, flexShrink: 0 }}>
              <ArrowUp size={20} />
            </button>
          </form>
        </section>
      </div>
      <style>{`.nv-wa{--wa-bg:#0B141A;--wa-bar:#202C33;--wa-in:#202C33;--wa-out:#005C4B;--wa-text:#E9EDEF;--wa-sub:#8696A0;--wa-link:#53BDEB;--wa-link-line:#53BDEB55;--wa-sep:rgba(255,255,255,.1);--wa-shadow:rgba(0,0,0,.45)} :root[data-theme="light"] .nv-wa{--wa-bg:#EFEAE2;--wa-bar:#F0F2F5;--wa-in:#FFFFFF;--wa-out:#D9FDD3;--wa-text:#111B21;--wa-sub:#667781;--wa-link:#027EB5;--wa-link-line:#027EB566;--wa-sep:rgba(0,0,0,.1);--wa-shadow:rgba(60,45,20,.22)} .nv-demo-input::placeholder { color: var(--wa-sub); opacity: 1 } @keyframes nv-typing { 0%, 60%, 100% { transform: translateY(0); opacity: .5 } 30% { transform: translateY(-4px); opacity: 1 } } @media (prefers-reduced-motion: reduce) { .nv-typing-dot { animation: none !important } }`}</style>
    </main>
  )
}
