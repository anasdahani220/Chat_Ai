'use client'

import { useEffect, useState } from 'react'
import { ArrowUp, Lock, Search, ShoppingBag, User } from 'lucide-react'
import { t } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { widgetIconHtml, type WidgetIconKey, type WidgetPosition } from '@/lib/widget-icons'

const CHARCOAL = '#1E1E1C'
const SAND = '#D8CBB3'

const PRODUCTS = [
  { name: 'Sac à main en cuir', price: '249 DH', tone: '#cbb89a', dark: '#5a4e3d' },
  { name: 'Mocassins en daim', price: '299 DH', tone: '#a89478', dark: '#4a3f31' },
  { name: 'Pochette brodée', price: '179 DH', tone: '#e2d3b8', dark: '#665a47' },
  { name: 'Montre bracelet métal', price: '199 DH', tone: '#bfb3a0', dark: '#504a40' },
  { name: 'Babouches brodées', price: '159 DH', tone: '#d9c6a6', dark: '#5f5341' },
  { name: 'Baskets légères', price: '279 DH', tone: '#ece4d6', dark: '#6b6355' },
]

/** Couleurs de la fausse boutique : suivent le thème clair / sombre de l'app */
const PALETTES = {
  light: {
    chrome: '#e9e4da', chromeLine: 'rgba(0,0,0,0.08)', url: 'rgba(255,255,255,0.75)', urlText: '#6b6458',
    page: '#f7f4ee', text: CHARCOAL, header: '#ffffff', line: '#ece6db', muted: '#6b6458', price: '#8a7f6c',
    card: '#ffffff', hero: `linear-gradient(120deg, ${CHARCOAL}, #3a3833)`, heroLine: 'transparent', frame: 'rgba(0,0,0,0.12)', shadow: '0 20px 60px rgba(60,45,20,0.18)',
  },
  dark: {
    chrome: '#2a2a27', chromeLine: 'rgba(255,255,255,0.06)', url: 'rgba(0,0,0,0.3)', urlText: 'rgba(255,255,255,0.6)',
    page: '#161614', text: '#f2eee6', header: '#1e1e1c', line: 'rgba(255,255,255,0.08)', muted: 'rgba(242,238,230,0.6)', price: 'rgba(216,203,179,0.75)',
    card: '#222220', hero: 'linear-gradient(120deg, #2e2c28, #3d3a33)', heroLine: 'rgba(216,203,179,0.18)', frame: 'rgba(216,203,179,0.25)', shadow: '0 20px 60px rgba(0,0,0,0.45)',
  },
}

/**
 * Aperçu en direct : une fausse page de boutique, la bulle animée (haut / bas)
 * à la position choisie, et le vrai widget qui s'ouvre au clic.
 */
export default function WidgetPreview({ icon, position, shopName, label, customIcon }: { icon: WidgetIconKey; position: WidgetPosition; shopName: string; label: string; customIcon: string }) {
  const { theme } = useTheme()
  const P = PALETTES[theme === 'light' ? 'light' : 'dark']
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [src, setSrc] = useState('/widget')
  const isCenter = position === 'center'
  const openWith = (q: string) => { setSrc(q.trim() ? `/widget?q=${encodeURIComponent(q.trim())}` : '/widget'); setQuestion(''); setOpen(true) }

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'nova-widget-close') setOpen(false)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const side: React.CSSProperties =
    position === 'left' ? { left: '20px' } :
      position === 'center' ? { left: '50%', transform: 'translateX(-50%)' } :
        { right: '20px' }
  const frameSide: React.CSSProperties = position === 'center' ? { left: 'calc(50% - 210px)' } : side

  return (
    <div style={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', borderRadius: '16px', overflow: 'hidden', border: `1px solid ${P.frame}`, boxShadow: P.shadow }}>
      <style>{`
        @keyframes nova-bob { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-10px) } }
        .nova-preview-input::placeholder { color: rgba(255,255,255,.6); opacity: 1 }
        @keyframes nova-pop { from { opacity: 0; transform: translateY(12px) scale(.97) } to { opacity: 1; transform: none } }
        .nova-preview-bubble { animation: nova-bob 2.6s ease-in-out infinite; transition: filter .2s }
        .nova-preview-bubble:hover { animation-play-state: paused; filter: brightness(1.15) }
        @media (prefers-reduced-motion: reduce) { .nova-preview-bubble { animation: none } }
      `}</style>

      {/* Barre du navigateur */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', background: P.chrome, borderBottom: `1px solid ${P.chromeLine}` }}>
        <div style={{ display: 'flex', gap: '6px' }}>
          {['#f87171', '#fbbf24', '#4ade80'].map(c => <span key={c} style={{ width: '10px', height: '10px', borderRadius: '50%', background: c, opacity: 0.8 }} />)}
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 10px', borderRadius: '8px', background: P.url, fontSize: '12px', color: P.urlText }}>
          <Lock size={11} /> www.{shopName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'maboutique'}.ma
        </div>
      </div>

      {/* Fausse page de la boutique */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden', background: P.page, color: P.text }}>
        {/* Page de démonstration fixe : pas de défilement (la page d'admin en a déjà) */}
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', padding: '14px 24px', background: P.header, borderBottom: `1px solid ${P.line}` }}>
            <span style={{ fontWeight: 800, letterSpacing: '1px', fontSize: '16px' }}>{shopName.toUpperCase()}</span>
            <div style={{ display: 'flex', gap: '18px', marginLeft: '28px', fontSize: '13px', color: P.muted }}>
              <span>Nouveautés</span><span>Sacs</span><span>Chaussures</span><span>Accessoires</span>
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '14px', color: P.muted }}>
              <Search size={16} /><User size={16} /><ShoppingBag size={16} />
            </div>
          </div>

          <div style={{ margin: '20px 24px', padding: '36px 32px', borderRadius: '16px', background: P.hero, border: `1px solid ${P.heroLine}`, color: 'white' }}>
            <div style={{ fontSize: '12px', color: SAND, letterSpacing: '2px' }}>COLLECTION HIVER</div>
            <div style={{ fontSize: '26px', fontWeight: 700, margin: '8px 0 6px' }}>Livraison gratuite dès 400 DH</div>
            <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)' }}>Paiement à la livraison partout au Maroc</div>
            <span style={{ display: 'inline-block', marginTop: '16px', padding: '8px 16px', borderRadius: '999px', background: SAND, color: CHARCOAL, fontSize: '13px', fontWeight: 600 }}>
              Découvrir
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', padding: '0 24px' }}>
            {PRODUCTS.map(p => (
              <div key={p.name} style={{ background: P.card, borderRadius: '12px', overflow: 'hidden', border: `1px solid ${P.line}` }}>
                <div style={{ height: '110px', background: theme === 'light' ? p.tone : p.dark }} />
                <div style={{ padding: '10px 12px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>{p.name}</div>
                  <div style={{ fontSize: '12px', color: P.price, marginTop: '2px' }}>{p.price}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Fenêtre du widget (le vrai widget, dans une iframe) */}
        {open && (
          <iframe
            src={src}
            title="Aperçu du widget"
            style={{
              position: 'absolute', bottom: '16px', width: '420px', height: 'calc(100% - 32px)', maxWidth: 'calc(100% - 32px)',
              border: '1px solid rgba(216,203,179,0.35)', borderRadius: '18px', background: CHARCOAL,
              boxShadow: '0 16px 48px rgba(0,0,0,0.35)', animation: 'nova-pop .25s ease-out', zIndex: 2, ...frameSide,
            }}
          />
        )}

        {/* Bulle animée (cachée quand le widget est ouvert) */}
        {!open && isCenter && (
          <form onSubmit={e => { e.preventDefault(); openWith(question) }} style={{
            position: 'absolute', bottom: '22px', left: '50%', transform: 'translateX(-50%)', zIndex: 3,
            width: '440px', maxWidth: 'calc(100% - 40px)', display: 'flex', alignItems: 'center', gap: '10px',
            padding: '7px 7px 7px 8px', borderRadius: '999px', background: CHARCOAL, border: `1.5px solid ${SAND}`,
            boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
          }}>
            <span style={{ width: '36px', height: '36px', flexShrink: 0, borderRadius: '50%', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(216,203,179,0.3)' }}
              dangerouslySetInnerHTML={{ __html: widgetIconHtml(icon, '', SAND, customIcon).replace('width="28" height="28"', 'width="20" height="20"') }} />
            <input className="nova-preview-input" value={question} onChange={e => setQuestion(e.target.value)} placeholder={label.trim() || t('Posez votre question…')}
              aria-label={t('Posez votre question…')} style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', color: 'white', fontSize: '14px' }} />
            <button type="submit" aria-label="Envoyer" style={{ width: '36px', height: '36px', flexShrink: 0, borderRadius: '50%', border: 'none', background: SAND, color: CHARCOAL, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ArrowUp size={17} />
            </button>
          </form>
        )}

        {!open && !isCenter && <div style={{ position: 'absolute', bottom: '22px', zIndex: 3, ...side }}>
          <button
            className="nova-preview-bubble"
            onClick={() => openWith('')}
            aria-label={open ? 'Fermer le widget' : 'Ouvrir le widget'}
            style={{
              width: '60px', height: '60px', borderRadius: '50%', border: `2px solid ${SAND}`, background: CHARCOAL,
              cursor: 'pointer', padding: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 8px 24px rgba(0,0,0,0.35)', animation: 'nv-pop-scale .3s cubic-bezier(0.23, 1, 0.32, 1) backwards, nova-bob 2.6s ease-in-out .3s infinite',
            }}
            dangerouslySetInnerHTML={{ __html: widgetIconHtml(icon, '', '#D8CBB3', customIcon) }}
          />
        </div>}

        {!open && !isCenter && label.trim() && (
          <div onClick={() => setOpen(true)} style={{ cursor: 'pointer', maxWidth: '240px', whiteSpace: 'normal',
            position: 'absolute', bottom: '96px', zIndex: 3, ...side, padding: '8px 12px', borderRadius: '10px',
            background: CHARCOAL, color: 'white', fontSize: '12px', boxShadow: '0 8px 20px rgba(0,0,0,0.25)',
            animation: 'nv-rise .28s cubic-bezier(0.23, 1, 0.32, 1) .12s both',
          }}>
            {label}
          </div>
        )}
      </div>
    </div>
  )
}
