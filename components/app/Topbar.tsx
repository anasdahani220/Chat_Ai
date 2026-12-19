'use client'

import { createPortal } from 'react-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Bell, CircleHelp, CornerDownLeft, FileText, Languages, Menu, MessageCircle, Monitor, Moon, Package,
  Search, ShoppingBag, Sun, ThumbsDown,
} from 'lucide-react'
import { getLang, locale, t, useI18n } from '@/lib/i18n'
import { useTheme, type ThemePref } from '@/lib/theme'

type NavItem = { href: string; label: string; icon: React.ComponentType<{ size?: number }> }

/** Ferme un menu au clic extérieur et avec Échap */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open, close])
  return ref
}

const ago = (iso: string) => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return t('à l’instant')
  if (m < 60) return t('il y a {n} min', { n: m })
  if (m < 1440) return t('il y a {n} h', { n: Math.floor(m / 60) })
  return new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' })
}

/* ───────────── Notifications ───────────── */

type Notif = { id: string; kind: 'order' | 'unanswered' | 'disliked'; title: string; detail: string; href: string; date: string }
const NOTIF_KIND = {
  order: { icon: Package, color: 'var(--nv-warning)' },
  unanswered: { icon: CircleHelp, color: 'var(--nv-info)' },
  disliked: { icon: ThumbsDown, color: 'var(--nv-danger)' },
} as const

function Notifications() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<{ total: number; counts: Record<string, number>; items: Notif[] } | null>(null)
  const ref = useDismiss(open, useCallback(() => setOpen(false), []))

  // Rafraîchi toutes les 20 s, à chaque ouverture, au retour sur l'onglet et après chaque action (événement nv-notifications)
  const load = useCallback(() => {
    fetch('/api/admin/notifications', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => d && setData(d)).catch(() => {})
  }, [])
  useEffect(() => {
    load()
    const i = setInterval(() => { if (document.visibilityState === 'visible') load() }, 20000)
    const onVisible = () => { if (document.visibilityState === 'visible') load() }
    window.addEventListener('nv-notifications', load)
    window.addEventListener('focus', load)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(i)
      window.removeEventListener('nv-notifications', load)
      window.removeEventListener('focus', load)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  const label = (n: Notif) => n.kind === 'order' ? t('Commande à confirmer') : n.kind === 'unanswered' ? t('Question sans réponse') : t('Réponse jugée pas utile')
  const total = data?.total ?? 0

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="nv-icon-btn nv-top-btn" onClick={() => { setOpen(o => !o); if (!open) load() }}
        aria-haspopup="dialog" aria-expanded={open} aria-label={total ? t('Notifications ({n} à traiter)', { n: total }) : t('Notifications')} title={t('Notifications')}>
        <Bell size={18} />
        {total > 0 && <span key={total} className="nv-badge nv-num" aria-hidden>{total > 99 ? '99+' : total}</span>}
      </button>
      {open && (
        <div className="nv-menu nv-pop" role="dialog" aria-label={t('Notifications')} style={{ width: 'min(360px, calc(100vw - 24px))', right: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', padding: '14px 16px 10px', borderBottom: '1px solid var(--nv-line)' }}>
            <strong style={{ fontSize: '14px' }}>{t('À traiter')}</strong>
            {data && total > 0 && (
              <span className="nv-num" style={{ fontSize: '12.5px', color: 'var(--nv-text-3)' }}>
                {[data.counts.orders && t('{n} commande(s)', { n: data.counts.orders }), data.counts.unanswered && t('{n} sans réponse', { n: data.counts.unanswered }), data.counts.disliked && t('{n} pas utile(s)', { n: data.counts.disliked })].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>
          {!data ? <p style={{ padding: '16px', margin: 0, fontSize: '13px', color: 'var(--nv-text-3)' }}>{t('Chargement…')}</p>
            : data.items.length === 0 ? (
              <p style={{ padding: '18px 16px', margin: 0, fontSize: '13.5px', color: 'var(--nv-text-2)' }}>{t('Rien à traiter pour le moment.')}</p>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: '6px', maxHeight: '360px', overflowY: 'auto' }}>
                {data.items.map(n => {
                  const K = NOTIF_KIND[n.kind]
                  return (
                    <li key={n.id}>
                      <button type="button" className="nv-menu-item" style={{ alignItems: 'flex-start', borderRadius: '10px' }} onClick={() => { setOpen(false); router.push(n.href) }}>
                        <K.icon size={16} style={{ color: K.color, flexShrink: 0, marginTop: '2px' }} />
                        <span style={{ flex: 1, minWidth: 0, display: 'grid', gap: '2px' }}>
                          <span style={{ fontWeight: 500 }}>{label(n)}{n.title && <> · {n.title}</>}</span>
                          {n.detail && <span style={{ fontSize: '12.5px', color: 'var(--nv-text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.detail}</span>}
                        </span>
                        <span className="nv-num" style={{ fontSize: '12px', color: 'var(--nv-text-3)', flexShrink: 0 }}>{ago(n.date)}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
        </div>
      )}
    </div>
  )
}

/* ───────────── Recherche rapide (Ctrl+K) ───────────── */

type Result = { kind: 'page' | 'order' | 'product' | 'conversation'; title: string; detail?: string; href: string; icon: React.ComponentType<{ size?: number }> }
const KIND_ICON = { order: Package, product: ShoppingBag, conversation: MessageCircle } as const

function SearchPalette({ nav, onClose }: { nav: NavItem[]; onClose: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [remote, setRemote] = useState<Result[]>([])
  const [loading, setLoading] = useState(false)
  const [index, setIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => { inputRef.current?.focus() }, [])

  // Recherche dans les données après une courte pause de frappe
  useEffect(() => {
    const short = q.trim().length < 2
    const timer = setTimeout(() => {
      if (short) { setRemote([]); setLoading(false); return }
      setLoading(true)
      fetch(`/api/admin/search?q=${encodeURIComponent(q.trim())}`).then(r => r.ok ? r.json() : { results: [] }).then(d => {
        setRemote((d.results || []).map((r: Omit<Result, 'icon'> & { kind: keyof typeof KIND_ICON }) => ({ ...r, icon: KIND_ICON[r.kind] ?? FileText })))
      }).catch(() => setRemote([])).finally(() => setLoading(false))
    }, short ? 0 : 220)
    return () => clearTimeout(timer)
  }, [q])

  const results: Result[] = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const pages = nav.filter(n => !needle || n.label.toLowerCase().includes(needle)).map(n => ({ kind: 'page' as const, title: n.label, href: n.href, icon: n.icon }))
    return [...pages, ...remote]
  }, [q, nav, remote])

  useEffect(() => { setIndex(0) }, [q]) // eslint-disable-line react-hooks/set-state-in-effect

  const go = (r: Result | undefined) => { if (!r) return; onClose(); router.push(r.href) }
  // Clavier géré sur toute la page tant que la recherche est ouverte (même si le champ a perdu le focus)
  const stateRef = useRef({ results, index, go, onClose })
  useEffect(() => { stateRef.current = { results, index, go, onClose } })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = stateRef.current
      const n = st.results.length
      if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(i => n ? (i + 1) % n : 0) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(i => n ? (i - 1 + n) % n : 0) }
      else if (e.key === 'Home' && document.activeElement !== inputRef.current) { e.preventDefault(); setIndex(0) }
      else if (e.key === 'End' && document.activeElement !== inputRef.current) { e.preventDefault(); setIndex(Math.max(n - 1, 0)) }
      else if (e.key === 'Enter') { e.preventDefault(); st.go(st.results[st.index]) }
      else if (e.key === 'Escape') { e.preventDefault(); st.onClose() }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement !== inputRef.current) inputRef.current?.focus() // taper renvoie dans le champ
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  // Garde l'élément actif visible pendant la navigation au clavier
  useEffect(() => { listRef.current?.querySelector(`#nv-r-${index}`)?.scrollIntoView({ block: 'nearest' }) }, [index])

  const kindLabel = { page: t('Page'), order: t('Commande'), product: t('Produit'), conversation: t('Conversation') }

  // Rendu dans <body> : la barre du haut (sticky + flou) enfermait le fond cliquable dans ses 60 px
  return createPortal(
    <>
      <div className="nv-panel-scrim" onMouseDown={onClose} aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 80 }} />
      <div className="nv-palette" role="dialog" aria-modal="true" aria-label={t('Recherche rapide')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 16px', borderBottom: '1px solid var(--nv-line)' }}>
          <Search size={18} style={{ color: 'var(--nv-text-3)', flexShrink: 0 }} />
          <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)}
            placeholder={t('Aller à une page, chercher une commande, un produit, un numéro…')}
            aria-label={t('Rechercher')} aria-controls="nv-palette-list" aria-activedescendant={results[index] ? `nv-r-${index}` : undefined}
            style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', color: 'var(--nv-text)', fontSize: '15px' }} />
          <kbd className="nv-kbd">Esc</kbd>
        </div>
        <ul ref={listRef} id="nv-palette-list" role="listbox" style={{ listStyle: 'none', margin: 0, padding: '6px', maxHeight: '380px', overflowY: 'auto' }}>
          {results.map((r, i) => (
            <li key={`${r.kind}-${r.title}-${i}`} id={`nv-r-${i}`} role="option" aria-selected={i === index}>
              <button type="button" className="nv-menu-item nv-palette-item" data-active={i === index} onMouseEnter={() => setIndex(i)} onClick={() => go(r)} tabIndex={-1}>
                <r.icon size={16} />
                <span style={{ flex: 1, minWidth: 0, display: 'grid' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</span>
                  {r.detail && <span style={{ fontSize: '12.5px', color: 'var(--nv-text-3)' }}>{r.detail}</span>}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--nv-text-3)' }}>{kindLabel[r.kind]}</span>
                {i === index && <CornerDownLeft size={14} style={{ color: 'var(--nv-text-3)' }} />}
              </button>
            </li>
          ))}
          {results.length === 0 && !loading && <li style={{ padding: '14px 12px', fontSize: '13.5px', color: 'var(--nv-text-2)' }}>{t('Aucun résultat pour « {q} ».', { q })}</li>}
          {loading && <li style={{ padding: '10px 12px', fontSize: '12.5px', color: 'var(--nv-text-3)' }}>{t('Recherche…')}</li>}
        </ul>
        <div style={{ display: 'flex', gap: '14px', padding: '10px 16px', borderTop: '1px solid var(--nv-line)', fontSize: '12px', color: 'var(--nv-text-3)' }}>
          <span><kbd className="nv-kbd">↑</kbd> <kbd className="nv-kbd">↓</kbd> {t('naviguer')}</span>
          <span><kbd className="nv-kbd">{t('Entrée')}</kbd> {t('ouvrir')}</span>
        </div>
      </div>
    </>,
    document.body,
  )
}

/* ───────────── Langue et thème ───────────── */

function LanguageSwitch() {
  const { lang, setLang } = useI18n()
  return (
    <div className="nv-seg" role="group" aria-label={t('Langue de l’interface')} title={t('Langue de l’interface')}>
      <Languages size={15} aria-hidden style={{ color: 'var(--nv-text-3)', margin: '0 4px 0 6px' }} />
      {(['fr', 'en'] as const).map(l => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} lang={l}
          aria-label={l === 'fr' ? 'Français' : 'English'}>{l.toUpperCase()}</button>
      ))}
    </div>
  )
}

function ThemeSwitch() {
  const { pref, theme, setPref } = useTheme()
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, useCallback(() => setOpen(false), []))
  const options: { key: ThemePref; label: string; icon: typeof Sun }[] = [
    { key: 'light', label: t('Clair'), icon: Sun },
    { key: 'dark', label: t('Sombre'), icon: Moon },
    { key: 'system', label: t('Système'), icon: Monitor },
  ]
  const Current = theme === 'light' ? Sun : Moon
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="nv-icon-btn nv-top-btn" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open}
        aria-label={t('Thème : {name}', { name: options.find(o => o.key === pref)?.label ?? '' })} title={t('Thème')}>
        <Current size={18} />
      </button>
      {open && (
        <div className="nv-menu nv-pop" role="menu" style={{ width: '180px', right: 0, padding: '6px' }}>
          {options.map(o => (
            <button key={o.key} type="button" role="menuitemradio" aria-checked={pref === o.key} className="nv-menu-item"
              style={{ borderRadius: '8px', color: pref === o.key ? 'var(--nv-sand)' : undefined, fontWeight: pref === o.key ? 600 : 400 }}
              onClick={() => { setPref(o.key); setOpen(false) }}>
              <o.icon size={15} /> {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* Styles de la barre embarqués dans le composant : toujours à jour, même si le serveur de dev sert un ancien globals.css */
const TOPBAR_CSS = `
/* ── Barre du haut ── */
.nv-topbar {
  position: sticky; top: 0; z-index: 30; display: flex; align-items: center; gap: 10px; height: 60px; padding: 0 20px 0 24px;
  background: color-mix(in srgb, var(--nv-ink) 88%, transparent); backdrop-filter: saturate(140%) blur(10px);
  border-bottom: 1px solid var(--nv-line);
}
.nv-topbar-title { display: none; font-size: 15px; font-weight: 600; margin: 0; color: var(--nv-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nv-search-btn {
  margin-left: auto; display: inline-flex; align-items: center; gap: 10px; height: 38px; width: min(360px, 40vw); padding: 0 8px 0 12px;
  border-radius: 10px; border: 1px solid var(--nv-line-strong); background: var(--nv-raise); color: var(--nv-text-3); font-size: 13.5px; cursor: pointer;
  transition: border-color .15s var(--nv-ease), background-color .15s var(--nv-ease);
}
.nv-search-btn:hover { border-color: var(--nv-sand-line); background: var(--nv-raise-2); color: var(--nv-text-2); }
.nv-search-btn .nv-kbd { margin-left: auto; }
.nv-kbd { display: inline-flex; align-items: center; height: 20px; padding: 0 6px; border-radius: 5px; font: 500 11px/1 var(--font-inter), system-ui, sans-serif; color: var(--nv-text-2); background: var(--nv-raise-2); border: 1px solid var(--nv-line-strong); }
.nv-top-btn { position: relative; width: 38px; height: 38px; }
@keyframes nv-badge-pop { 0% { transform: scale(0.6) } 60% { transform: scale(1.15) } 100% { transform: none } }
.nv-badge { animation: nv-badge-pop .28s cubic-bezier(0.23, 1, 0.32, 1); position: absolute; top: 3px; right: 2px; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 999px; background: var(--nv-danger); color: #fff; font-size: 10.5px; font-weight: 700; display: flex; align-items: center; justify-content: center; border: 2px solid var(--nv-ink); }
.nv-pop { position: absolute; top: calc(100% + 8px); z-index: 60; animation: nv-pop-in .16s var(--nv-ease); }
@keyframes nv-pop-in { from { opacity: 0; transform: translateY(-4px) } to { opacity: 1; transform: none } }
.nv-seg { display: inline-flex; align-items: center; height: 38px; padding: 3px; border-radius: 10px; border: 1px solid var(--nv-line-strong); background: var(--nv-raise); }
.nv-seg button { height: 30px; min-width: 34px; padding: 0 8px; border-radius: 7px; border: none; background: transparent; color: var(--nv-text-2); font-size: 12.5px; font-weight: 600; cursor: pointer; transition: background-color .15s var(--nv-ease), color .15s var(--nv-ease); }
.nv-seg button:hover { color: var(--nv-text); }
.nv-seg button[aria-pressed="true"] { background: var(--nv-sand); color: var(--nv-ink); }
.nv-palette { position: fixed; top: min(14vh, 120px); left: 50%; transform: translateX(-50%); z-index: 90; width: min(620px, calc(100vw - 24px)); background: var(--nv-menu-bg); border: 1px solid var(--nv-line-strong); border-radius: 16px; box-shadow: 0 24px 70px var(--nv-shadow); overflow: hidden; animation: nv-pop-in .16s var(--nv-ease); }
.nv-palette-item { border-radius: 10px; }
.nv-palette-item[data-active="true"] { background: var(--nv-sand-soft); }
.nv-palette-item svg:first-child { color: var(--nv-sand); flex-shrink: 0; }
@media (max-width: 900px) {
  .nv-topbar { padding: 0 12px; gap: 6px; }
  .nv-topbar-title { display: block; flex: 1; min-width: 0; }
  .nv-search-btn { margin-left: 0; width: min(240px, 34vw); padding: 0 12px; justify-content: flex-start; gap: 8px; flex-shrink: 1; min-width: 38px; }
  .nv-search-btn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .nv-search-btn .nv-kbd { display: none; }
  .nv-seg [aria-hidden] { display: none; }
}
@media (prefers-reduced-motion: reduce) { .nv-pop, .nv-palette, .nv-badge { animation: none; } }
@media (max-width: 640px) { .nv-kbd.nv-hide-sm { display: none; } .nv-search-btn { width: 38px; padding: 0; justify-content: center; } .nv-search-btn span { display: none; } }
`

/* ───────────── Barre du haut ───────────── */

export default function Topbar({ title, nav, onMenu }: { title: string; nav: NavItem[]; onMenu: () => void }) {
  const [searching, setSearching] = useState(false)
  const mac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)

  // Ctrl+K / ⌘K ouvre la recherche partout
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(s => !s) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <header className="nv-topbar" lang={getLang()}>
      <style dangerouslySetInnerHTML={{ __html: TOPBAR_CSS }} />
      <button type="button" className="nv-icon-btn nv-only-mobile" onClick={onMenu} aria-label={t('Ouvrir le menu')}><Menu size={18} /></button>
      <h1 className="nv-topbar-title">{title}</h1>

      <button type="button" className="nv-search-btn" onClick={() => setSearching(true)} aria-label={t('Recherche rapide')} aria-keyshortcuts="Control+K">
        <Search size={16} />
        <span className="nv-hide-sm">{t('Rechercher…')}</span>
        <kbd className="nv-kbd nv-hide-sm">{mac ? '⌘' : 'Ctrl'} K</kbd>
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '6px' }}>
        <Notifications />
        <ThemeSwitch />
        <LanguageSwitch />
      </div>

      {searching && <SearchPalette nav={nav} onClose={() => setSearching(false)} />}
    </header>
  )
}
