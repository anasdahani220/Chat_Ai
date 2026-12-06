'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BookOpen, ChevronsUpDown, FlaskConical, LayoutDashboard, LogOut, Menu, MessagesSquare, Package,
  PanelLeftClose, PanelLeftOpen, Radio, ShoppingBag, SlidersHorizontal, UserRound, Truck, X, } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { t } from '@/lib/i18n'
import Topbar from './Topbar'
import { useLogoFilter } from '@/lib/theme'

export const NAV = [
  { href: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { href: '/conversations', label: 'Conversations', icon: MessagesSquare },
  { href: '/commandes', label: 'Commandes', icon: Package },
  { href: '/livraison', label: 'Livraison', icon: Truck },
  { href: '/catalogue', label: 'Catalogue', icon: ShoppingBag },
  { href: '/connaissances', label: 'Base de connaissances', icon: BookOpen },
  { href: '/canaux', label: 'Canaux', icon: Radio },
  { href: '/personnalisation', label: 'Personnalisation', icon: SlidersHorizontal },
  { href: '/tester', label: 'Tester l’assistant', icon: FlaskConical },
]

const isActive = (path: string, href: string) => href === '/' ? path === '/' : path === href || path.startsWith(href + '/')

/** Cadre de l'application : barre latérale (pages en haut, compte en bas) et zone de contenu */
export default function AppShell({ name, email, children }: { name: string; email: string; children: React.ReactNode }) {
  const pathname = usePathname()
  const logoFilter = useLogoFilter()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [ready, setReady] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLUListElement>(null)
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null)

  // Préférence mémorisée (confort par navigateur) ; transitions activées après le premier rendu
  useEffect(() => {
    try { if (localStorage.getItem('nv-sidebar') === 'collapsed') setCollapsed(true) } catch { /* stockage indisponible */ } // eslint-disable-line react-hooks/set-state-in-effect
    requestAnimationFrame(() => setReady(true))
  }, [])
  const toggle = () => setCollapsed(c => {
    try { localStorage.setItem('nv-sidebar', c ? 'open' : 'collapsed') } catch { /* stockage indisponible */ }
    return !c
  })

  // Raccourci Ctrl+B (⌘+B) pour replier / déplier
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && !(e.target as HTMLElement)?.closest('input, textarea, [contenteditable]')) { e.preventDefault(); toggle() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => { setDrawer(false); setMenuOpen(false) }, [pathname]) // eslint-disable-line react-hooks/set-state-in-effect

  // Repère de la page active : il glisse d'un lien à l'autre
  useLayoutEffect(() => {
    const place = () => {
      const el = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.closest('li')
      setPill(el ? { top: el.offsetTop, height: el.offsetHeight } : null)
    }
    place()
    const timer = setTimeout(place, 300) // après l'animation de largeur
    return () => clearTimeout(timer)
  }, [pathname, collapsed])

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [menuOpen])

  const logout = async () => {
    await createClient().auth.signOut()
    router.push('/login'); router.refresh()
  }

  const initial = (name || email || '?').charAt(0).toUpperCase()
  const navT = NAV.map(n => ({ ...n, label: t(n.label) }))

  return (
    <div className="nv-app">
      <aside className="nv-sidebar" data-open={drawer} data-collapsed={collapsed} data-ready={ready} aria-label={t("Navigation principale")} style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="nv-side-head" style={{ display: 'flex', alignItems: 'center' }}>
          <Link href="/" aria-label={t("Nova Store, tableau de bord")} className="nv-brand" style={{ position: 'relative', display: 'block', flex: '1 1 0%', minWidth: 0, height: 44, overflow: 'hidden' }}>
            <img src="/logo-full.png" alt="" className="nv-brand-full" width={160} height={27} style={{ position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', width: 160, height: 'auto', filter: logoFilter }} />
            <img src="/logo.png" alt="" className="nv-brand-mark" width={36} height={36} style={{ position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', width: 36, height: 36, opacity: 0, borderRadius: 10, filter: logoFilter }} />
          </Link>
          <button type="button" className="nv-icon-btn nv-only-mobile" style={{ marginLeft: 'auto' }} onClick={() => setDrawer(false)} aria-label={t("Fermer le menu")}><X size={18} /></button>
          <button type="button" className="nv-icon-btn nv-collapse-btn" onClick={toggle} aria-expanded={!collapsed} aria-controls="nv-nav"
            aria-label={collapsed ? t('Déplier la barre latérale') : t('Replier la barre latérale')} data-tip={collapsed ? t('Déplier (Ctrl+B)') : undefined} title={collapsed ? undefined : t('Replier (Ctrl+B)')}>
            {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={18} />}
          </button>
        </div>

        <nav id="nv-nav" className="nv-navwrap" style={{ flex: 1, minHeight: 0 }}>
          <ul ref={navRef} style={{ position: 'relative', listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '4px' }}>
            {pill && <li aria-hidden className="nv-nav-pill" style={{ transform: `translateY(${pill.top}px)`, height: pill.height }} />}
            {navT.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href)
              return (
                <li key={href} style={{ position: 'relative' }}>
                  <Link href={href} className="nv-nav" aria-current={active ? 'page' : undefined} aria-label={collapsed ? label : undefined} data-tip={collapsed ? label : undefined}>
                    <Icon className="nv-nav-icon" width={18} height={18} /> <span className="nv-nav-label">{label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div ref={menuRef} style={{ position: 'relative', padding: '10px 12px', borderTop: '1px solid var(--nv-line)' }}>
          {menuOpen && (
            <div className="nv-menu nv-account-menu" role="menu">
              <Link href="/profil" role="menuitem" className="nv-menu-item"><UserRound size={15} style={{ color: 'var(--nv-sand)' }} /> {t("Profil")}</Link>
              <button type="button" role="menuitem" className="nv-menu-item" data-tone="danger" onClick={logout}><LogOut size={15} /> {t("Se déconnecter")}</button>
            </div>
          )}
          <button type="button" className="nv-account" onClick={() => setMenuOpen(o => !o)} aria-haspopup="menu" aria-expanded={menuOpen} data-open={menuOpen}
            aria-label={collapsed ? `Compte : ${name || email}` : undefined} data-tip={collapsed && !menuOpen ? (name || email) : undefined}>
            <span aria-hidden className="nv-avatar">{initial}</span>
            <span className="nv-nav-label" style={{ flex: 1, minWidth: 0, display: 'grid', textAlign: 'left' }}>
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--nv-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name || t('Mon compte')}</span>
              <span style={{ fontSize: '12px', color: 'var(--nv-text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</span>
            </span>
            <ChevronsUpDown size={15} className="nv-nav-label" style={{ color: 'var(--nv-text-3)', flexShrink: 0 }} />
          </button>
        </div>
      </aside>
      {drawer && <div className="nv-scrim" onClick={() => setDrawer(false)} aria-hidden />}

      <div className="nv-main">
        <Topbar title={navT.find(n => isActive(pathname, n.href))?.label ?? (pathname.startsWith('/profil') ? t('Profil') : '')} nav={navT} onMenu={() => setDrawer(true)} />
        <div key={pathname.split('/').slice(0, 2).join('/')} className="nv-route">{children}</div>
      </div>
    </div>
  )
}

/** En-tête de page : titre, phrase d'aide, actions à droite */
export function PageHeader({ title, hint, actions }: { title: string; hint?: string; actions?: React.ReactNode }) {
  return (
    <header style={{ display: 'flex', alignItems: 'flex-end', gap: '16px', flexWrap: 'wrap', marginBottom: '24px' }}>
      <div style={{ flex: 1, minWidth: '220px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 650, letterSpacing: '-0.02em', margin: 0, color: 'var(--nv-text)' }}>{title}</h1>
        {hint && <p style={{ margin: '6px 0 0', fontSize: '14px', color: 'var(--nv-text-2)' }}>{hint}</p>}
      </div>
      {actions}
    </header>
  )
}

/** Zone de contenu centrée d'une page */
export function Page({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return <main className="nv-page" style={{ maxWidth: wide ? '1400px' : '1120px' }}>{children}</main>
}
