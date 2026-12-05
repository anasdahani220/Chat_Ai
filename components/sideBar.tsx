'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChatSession } from '@/lib/types'
import { useChatContext } from '@/lib/ChatContext'
import { ChevronsUpDown, LogOut, MessageSquare, Plus, Settings, Trash2 } from 'lucide-react'

interface SidebarProps {
  sessions: ChatSession[]
  activeSessionId: string
  userName: string
  userEmail: string
  onNewChat: () => void
  onLoadSession: (session: ChatSession) => void
  onDeleteSession: (sessionId: string, e: React.MouseEvent) => void
  onLogout: () => void
}

/** Regroupe les conversations par période, la plus récente d'abord */
function groupByPeriod(sessions: ChatSession[]) {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const today = startOfDay(new Date())
  const day = 86_400_000
  const order = ['Aujourd’hui', 'Hier', '7 derniers jours', '30 derniers jours', 'Plus ancien']
  const groups: Record<string, ChatSession[]> = {}
  for (const s of sessions) {
    const t = startOfDay(new Date(s.updated_at || s.created_at))
    const label = t >= today ? order[0] : t >= today - day ? order[1] : t >= today - 7 * day ? order[2] : t >= today - 30 * day ? order[3] : order[4]
    ;(groups[label] ??= []).push(s)
  }
  return order.filter(l => groups[l]).map(l => [l, groups[l]] as const)
}

export default function Sidebar({
  sessions, activeSessionId, userName, userEmail, onNewChat, onLoadSession, onDeleteSession, onLogout,
}: SidebarProps) {
  const { isAdmin } = useChatContext()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Le menu du compte se ferme au clic extérieur et avec Échap
  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [menuOpen])

  const initial = (userName || userEmail || '?').charAt(0).toUpperCase()

  return (
    <nav aria-label="Conversations" style={{
      width: '272px', height: '100dvh', display: 'flex', flexDirection: 'column',
      background: 'var(--nv-ink-2)', borderRight: '1px solid var(--nv-line)',
    }}>
      <div style={{ padding: '20px 20px 16px', flexShrink: 0 }}>
        <img src="/logo-full.png" alt="Nova Store" style={{ width: '100%', maxWidth: '196px', height: 'auto', display: 'block' }} />
      </div>

      <div style={{ padding: '0 12px 12px', flexShrink: 0 }}>
        <button type="button" onClick={onNewChat} className="nv-btn nv-btn-soft" style={{ width: '100%', justifyContent: 'flex-start' }}>
          <Plus size={16} /> Nouvelle conversation
        </button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '4px 12px 12px' }}>
        {sessions.length === 0 ? (
          <div style={{ padding: '28px 12px', textAlign: 'center', color: 'var(--nv-text-3)', fontSize: '13px', lineHeight: 1.5 }}>
            <MessageSquare size={20} style={{ margin: '0 auto 8px', color: 'var(--nv-sand)' }} />
            Vos conversations apparaîtront ici.
          </div>
        ) : (
          groupByPeriod(sessions).map(([label, list]) => (
            <section key={label} style={{ marginBottom: '18px' }} aria-label={label}>
              <h2 style={{ fontSize: '12px', fontWeight: 600, color: 'var(--nv-text-3)', padding: '0 12px', margin: '0 0 6px' }}>{label}</h2>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '2px' }}>
                {list.map(session => {
                  const active = activeSessionId === session.id
                  return (
                    <li key={session.id} className="nv-session" data-active={active}>
                      <button type="button" className="nv-session-open" onClick={() => onLoadSession(session)} aria-current={active ? 'page' : undefined}>
                        <MessageSquare size={14} style={{ flexShrink: 0, color: active ? 'var(--nv-sand)' : 'var(--nv-text-3)' }} />
                        <span>{session.title || 'Sans titre'}</span>
                      </button>
                      <button type="button" className="nv-icon-btn nv-session-delete" onClick={e => onDeleteSession(session.id, e)}
                        aria-label={`Supprimer « ${session.title || 'Sans titre'} »`} title="Supprimer">
                        <Trash2 size={14} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))
        )}
      </div>

      <div ref={menuRef} style={{ borderTop: '1px solid var(--nv-line)', padding: '10px 12px', flexShrink: 0, position: 'relative' }}>
        {menuOpen && (
          <div className="nv-menu" role="menu" style={{ position: 'absolute', bottom: 'calc(100% - 4px)', left: '12px', right: '12px', zIndex: 50 }}>
            {isAdmin && (
              <Link href="/admin" role="menuitem" className="nv-menu-item" onClick={() => setMenuOpen(false)}>
                <Settings size={15} style={{ color: 'var(--nv-sand)' }} /> Administration
              </Link>
            )}
            <button type="button" role="menuitem" className="nv-menu-item" data-tone="danger" onClick={onLogout}>
              <LogOut size={15} /> Se déconnecter
            </button>
          </div>
        )}
        <button type="button" onClick={() => setMenuOpen(o => !o)} aria-expanded={menuOpen} aria-haspopup="menu"
          className="nv-session-open" style={{ width: '100%', padding: '8px', borderRadius: '10px', gap: '12px', background: menuOpen ? 'var(--nv-raise-2)' : undefined }}>
          <span aria-hidden style={{
            width: '32px', height: '32px', borderRadius: '50%', background: 'var(--nv-sand)', color: 'var(--nv-ink)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700, flexShrink: 0,
          }}>{initial}</span>
          <span style={{ flex: 1, minWidth: 0, display: 'grid' }}>
            <span style={{ color: 'var(--nv-text)', fontSize: '13px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{userName || 'Mon compte'}</span>
            <span style={{ color: 'var(--nv-text-3)', fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{userEmail}</span>
          </span>
          <ChevronsUpDown size={15} style={{ color: 'var(--nv-text-3)', flexShrink: 0 }} />
        </button>
      </div>
    </nav>
  )
}
