'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { PanelLeft } from 'lucide-react'
import SideBar from '@/components/sideBar'
import { ChatProvider, useChatContext } from '@/lib/ChatContext'
import { ChatSession } from '@/lib/types'

const isMobile = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 860px)').matches

function LayoutInner({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const pathname = usePathname()
  const router = useRouter()
  const { sessions, userName, userEmail, handleLogOut, handleNewChat, handleDeleteSession } = useChatContext()

  const activeSessionId = pathname.startsWith('/chat/') ? pathname.split('/chat/')[1] : ''

  // Sur mobile la barre latérale est fermée par défaut et se referme après un choix
  useEffect(() => {
    if (isMobile()) setSidebarOpen(false) // eslint-disable-line react-hooks/set-state-in-effect
  }, [])
  const closeOnMobile = () => { if (isMobile()) setSidebarOpen(false) }

  const handleLoadSession = (session: ChatSession) => {
    router.push(`/chat/${session.id}`)
    closeOnMobile()
  }

  return (
    <div className="nv-shell">
      <a href="#chat-main" className="sr-only focus:not-sr-only" style={{ position: 'absolute', zIndex: 60, padding: '8px 12px', background: 'var(--nv-sand)', color: 'var(--nv-ink)', borderRadius: '8px', margin: '8px' }}>
        Aller à la conversation
      </a>

      <div className="nv-aside" data-open={sidebarOpen} id="chat-sidebar">
        <SideBar
          sessions={sessions}
          activeSessionId={activeSessionId}
          userName={userName}
          userEmail={userEmail}
          onNewChat={() => { handleNewChat(); closeOnMobile() }}
          onLoadSession={handleLoadSession}
          onDeleteSession={handleDeleteSession}
          onLogout={handleLogOut}
        />
      </div>
      {sidebarOpen && <div className="nv-scrim" onClick={() => setSidebarOpen(false)} aria-hidden />}

      <main id="chat-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100dvh' }}>
        <header style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', borderBottom: '1px solid var(--nv-line)' }}>
          <button type="button" className="nv-icon-btn" onClick={() => setSidebarOpen(o => !o)}
            aria-label={sidebarOpen ? 'Masquer les conversations' : 'Afficher les conversations'}
            aria-expanded={sidebarOpen} aria-controls="chat-sidebar">
            <PanelLeft size={18} />
          </button>
          <h1 style={{ color: 'var(--nv-text)', fontSize: '14px', fontWeight: 600, margin: 0 }}>Assistant Nova Store</h1>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--nv-text-3)', marginLeft: '4px' }}>
            <span aria-hidden style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--nv-success)' }} /> En ligne
          </span>
        </header>
        {children}
      </main>
    </div>
  )
}

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <ChatProvider>
      <LayoutInner>{children}</LayoutInner>
    </ChatProvider>
  )
}
