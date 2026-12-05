'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BookOpen, ChevronsUpDown, FlaskConical, LayoutDashboard, LogOut, Menu, MessagesSquare, Package,
  Radio, ShoppingBag, SlidersHorizontal, UserRound, X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export const NAV = [
  { href: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { href: '/conversations', label: 'Conversations', icon: MessagesSquare },
  { href: '/commandes', label: 'Commandes', icon: Package },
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
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => { setDrawer(false); setMenuOpen(false) }, [pathname]) // eslint-disable-line react-hooks/set-state-in-effect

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

  return (
    <div className="nv-app">
      <aside className="nv-sidebar" data-open={drawer} aria-label="Navigation principale">
        <div style={{ display: 'flex', alignItems: 'center', padding: '20px 20px 18px' }}>
          <Link href="/" aria-label="Tableau de bord"><img src="/logo-full.png" alt="Nova Store" style={{ width: '168px', height: 'auto', display: 'block' }} /></Link>
          <button type="button" className="nv-icon-btn nv-only-mobile" style={{ marginLeft: 'auto' }} onClick={() => setDrawer(false)} aria-label="Fermer le menu"><X size={18} /></button>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '0 12px' }}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '2px' }}>
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href)
              return (
                <li key={href}>
                  <Link href={href} className="nv-nav" aria-current={active ? 'page' : undefined}>
                    <Icon size={17} /> {label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div ref={menuRef} style={{ position: 'relative', padding: '10px 12px', borderTop: '1px solid var(--nv-line)' }}>
          {menuOpen && (
            <div className="nv-menu" role="menu" style={{ position: 'absolute', left: '12px', right: '12px', bottom: 'calc(100% - 4px)', zIndex: 50 }}>
              <Link href="/profil" role="menuitem" className="nv-menu-item"><UserRound size={15} style={{ color: 'var(--nv-sand)' }} /> Profil</Link>
              <button type="button" role="menuitem" className="nv-menu-item" data-tone="danger" onClick={logout}><LogOut size={15} /> Se déconnecter</button>
            </div>
          )}
          <button type="button" className="nv-account" onClick={() => setMenuOpen(o => !o)} aria-haspopup="menu" aria-expanded={menuOpen} data-open={menuOpen}>
            <span aria-hidden className="nv-avatar">{initial}</span>
            <span style={{ flex: 1, minWidth: 0, display: 'grid', textAlign: 'left' }}>
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--nv-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name || 'Mon compte'}</span>
              <span style={{ fontSize: '12px', color: 'var(--nv-text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</span>
            </span>
            <ChevronsUpDown size={15} style={{ color: 'var(--nv-text-3)', flexShrink: 0 }} />
          </button>
        </div>
      </aside>
      {drawer && <div className="nv-scrim" onClick={() => setDrawer(false)} aria-hidden />}

      <div className="nv-main">
        <div className="nv-mobilebar">
          <button type="button" className="nv-icon-btn" onClick={() => setDrawer(true)} aria-label="Ouvrir le menu" aria-expanded={drawer}><Menu size={18} /></button>
          <img src="/logo-full.png" alt="Nova Store" style={{ height: '22px', width: 'auto' }} />
        </div>
        {children}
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
