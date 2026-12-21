'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FlaskConical, Plus, Trash2 } from 'lucide-react'
import { ChatProvider, useChatContext } from '@/lib/ChatContext'
import { t } from '@/lib/i18n'

/** Historique des tests de l'assistant (colonne de gauche) */
function History() {
  const pathname = usePathname()
  const { sessions, handleNewChat, handleDeleteSession } = useChatContext()
  const active = pathname.startsWith('/tester/') ? pathname.split('/tester/')[1] : ''
  return (
    <aside className="nv-test-history" aria-label={t("Historique des tests")}>
      <div style={{ padding: '16px 12px 10px' }}>
        <button type="button" onClick={handleNewChat} className="nv-btn nv-btn-soft" style={{ width: '100%', justifyContent: 'flex-start' }}>
          <Plus size={16} /> {t('Nouveau test')}
        </button>
      </div>
      <h2 style={{ fontSize: '12px', fontWeight: 600, color: 'var(--nv-text-3)', margin: '6px 24px 6px' }}>{t("Tests précédents")}</h2>
      <ul style={{ listStyle: 'none', margin: 0, padding: '0 12px 12px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridAutoRows: 'max-content', alignContent: 'start', gap: '2px', overflowY: 'auto', flex: 1 }}>
        {sessions.length === 0 && <li style={{ fontSize: '13px', color: 'var(--nv-text-3)', padding: '8px 12px' }}>{t("Aucun test pour l’instant.")}</li>}
        {sessions.map(s => (
          <li key={s.id} className="nv-session" data-active={active === s.id}>
            <Link href={`/tester/${s.id}`} className="nv-session-open" aria-current={active === s.id ? 'page' : undefined} style={{ textDecoration: 'none' }}>
              <span>{s.title || t('Sans titre')}</span>
            </Link>
            <button type="button" className="nv-icon-btn nv-session-delete" onClick={e => handleDeleteSession(s.id, e)} aria-label={`Supprimer « ${s.title || 'Sans titre'} »`} title={t("Supprimer")}>
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}

export default function TesterLayout({ children }: { children: React.ReactNode }) {
  return (
    <ChatProvider>
      <div className="nv-tester">
        <History />
        <section style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }} aria-label={t("Conversation de test")}>
          <header style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 20px', borderBottom: '1px solid var(--nv-line)' }}>
            <FlaskConical size={17} color="var(--nv-sand)" />
            <h1 style={{ fontSize: '15px', fontWeight: 600, margin: 0 }}>{t("Tester l’assistant")}</h1>
            <span style={{ fontSize: '13px', color: 'var(--nv-text-3)' }}>{t("Posez une question comme un client : mêmes documents, catalogue et réponses validées.")}</span>
          </header>
          {children}
        </section>
      </div>
    </ChatProvider>
  )
}
