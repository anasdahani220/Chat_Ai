'use client'

import { useState } from 'react'
import { ChatSession } from '@/lib/types'
import Link from 'next/link'
import { useChatContext } from '@/lib/ChatContext'
import { MessageSquare, X, Settings, LogOut } from 'lucide-react'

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

export default function Sidebar({
  sessions,
  activeSessionId,
  userName,
  userEmail,
  onNewChat,
  onLoadSession,
  onDeleteSession,
  onLogout,
}: SidebarProps) {
  const { isAdmin } = useChatContext()
  const [showAccountMenu, setShowAccountMenu] = useState(false)

  const groupedSessions = sessions.reduce((groups: Record<string, ChatSession[]>, session) => {
    const date = new Date(session.created_at).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    })
    if (!groups[date]) groups[date] = []
    groups[date].push(session)
    return groups
  }, {})

  return (
    <div
      style={{
        width: '260px',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(24,24,22,0.96)',
        borderRight: '1px solid rgba(255,255,255,0.06)',
        overflow: 'hidden',
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '22px 20px',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        flexShrink: 0,
      }}>
        <img
          src="/logo-full.png"
          alt="Nova Store"
          style={{ width: '100%', maxWidth: '210px', height: 'auto', display: 'block' }}
        />
      </div>

      <div style={{ padding: '12px', flexShrink: 0 }}>
        <button
          onClick={onNewChat}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 16px',
            borderRadius: '12px',
            background: 'rgba(216,203,179,0.15)',
            border: '1px solid rgba(216,203,179,0.3)',
            color: '#D8CBB3',
            fontSize: '14px',
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'background 0.2s',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(216,203,179,0.25)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'rgba(216,203,179,0.15)')}
        >
          <span style={{ fontSize: '18px', lineHeight: 1 }}>+</span>
          New Chat
        </button>
      </div>

      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '8px 12px',
        scrollbarWidth: 'none',
      }}>
        <style>{`div::-webkit-scrollbar { display: none; }`}</style>

        {sessions.length === 0 ? (
          <p style={{
            color: 'rgba(255,255,255,0.2)',
            fontSize: '12px',
            textAlign: 'center',
            marginTop: '32px',
            padding: '0 16px',
          }}>
            No conversations yet. Start a new chat!
          </p>
        ) : (
          Object.entries(groupedSessions).map(([date, dateSessions]) => (
            <div key={date} style={{ marginBottom: '16px' }}>
              <p style={{
                color: 'rgba(255,255,255,0.3)',
                fontSize: '11px',
                padding: '0 8px',
                marginBottom: '4px',
                fontWeight: 500,
                textTransform: 'uppercase',
                letterSpacing: '0.8px',
              }}>
                {date}
              </p>

              {dateSessions.map(session => (
                <div
                  key={session.id}
                  onClick={() => onLoadSession(session)}
                  className="group"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    marginBottom: '2px',
                    background: activeSessionId === session.id
                      ? 'rgba(216,203,179,0.15)'
                      : 'transparent',
                    border: activeSessionId === session.id
                      ? '1px solid rgba(216,203,179,0.2)'
                      : '1px solid transparent',
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={e => {
                    if (activeSessionId !== session.id)
                      e.currentTarget.style.background = 'rgba(255,255,255,0.05)'
                  }}
                  onMouseLeave={e => {
                    if (activeSessionId !== session.id)
                      e.currentTarget.style.background = 'transparent'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <MessageSquare size={14} style={{ color: 'rgba(255,255,255,0.4)', flexShrink: 0 }} />
                    <span style={{
                      color: 'rgba(255,255,255,0.7)',
                      fontSize: '12px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {session.title}
                    </span>
                  </div>

                  <button
                    onClick={e => onDeleteSession(session.id, e)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'rgba(255,255,255,0.3)',
                      cursor: 'pointer',
                      fontSize: '11px',
                      padding: '2px 4px',
                      borderRadius: '4px',
                      flexShrink: 0,
                      marginLeft: '4px',
                      opacity: 0,
                      transition: 'opacity 0.15s, color 0.15s',
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.opacity = '1'
                      e.currentTarget.style.color = '#f87171'
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.opacity = '0'
                      e.currentTarget.style.color = 'rgba(255,255,255,0.3)'
                    }}
                    onFocus={e => (e.currentTarget.style.opacity = '1')}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      <div style={{
        borderTop: '1px solid rgba(255,255,255,0.05)',
        padding: '12px',
        flexShrink: 0,
        position: 'relative',
      }}>
        <button
          onClick={() => setShowAccountMenu(prev => !prev)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '8px 12px',
            borderRadius: '12px',
            background: showAccountMenu ? 'rgba(255,255,255,0.08)' : 'transparent',
            border: 'none',
            cursor: 'pointer',
            transition: 'background 0.15s',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}
          onMouseLeave={e => {
            if (!showAccountMenu)
              e.currentTarget.style.background = 'transparent'
          }}
        >
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #D8CBB3, #B8A88A)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            fontWeight: 700,
            color: '#1E1E1C',
            flexShrink: 0,
          }}>
            {userName.charAt(0).toUpperCase()}
          </div>

          <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
            <p style={{
              color: 'rgba(255,255,255,0.9)',
              fontSize: '12px',
              fontWeight: 500,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              margin: 0,
            }}>
              {userName}
            </p>
            <p style={{
              color: 'rgba(255,255,255,0.3)',
              fontSize: '11px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              margin: 0,
            }}>
              {userEmail}
            </p>
          </div>

          <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px' }}>
            {showAccountMenu ? '▼' : '▲'}
          </span>
        </button>

        {showAccountMenu && (
          <div style={{
            position: 'absolute',
            bottom: '72px',
            left: '12px',
            right: '12px',
            borderRadius: '12px',
            overflow: 'hidden',
            background: 'rgba(30,30,28,0.98)',
            border: '1px solid rgba(255,255,255,0.1)',
            boxShadow: '0 -8px 32px rgba(0,0,0,0.5)',
            zIndex: 50,
          }}>
            <div style={{
              padding: '12px 16px',
              borderBottom: '1px solid rgba(255,255,255,0.05)',
            }}>
              <p style={{ color: 'rgba(255,255,255,0.9)', fontSize: '12px', fontWeight: 500, margin: 0 }}>
                {userName}
              </p>
              <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', margin: 0 }}>
                {userEmail}
              </p>
            </div>
            {isAdmin && (
              <Link
                href="/admin"
                style={{
                  display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px',
                  color: '#D8CBB3', fontSize: '13px', textDecoration: 'none',
                  borderBottom: '1px solid rgba(255,255,255,0.05)',
                }}
              >
                <Settings size={15} /> Administration
              </Link>
            )}
            <button
              onClick={onLogout}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 16px',
                background: 'none',
                border: 'none',
                color: '#f87171',
                fontSize: '13px',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(248,113,113,0.1)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
            >
              <LogOut size={15} /> Logout
            </button>
          </div>
        )}
      </div>

    </div>
  )
}
