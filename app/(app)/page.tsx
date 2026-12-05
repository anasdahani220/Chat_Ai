'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import { ConversationList } from '@/components/app/Conversations'
import { Dashboard } from '@/components/admin/sections'

export default function HomePage() {
  return (
    <Page>
      <PageHeader title="Tableau de bord" hint="L’activité de l’assistant sur tous vos canaux." />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px' }}>
        <Dashboard />
        <ConversationList compact />
      </div>
    </Page>
  )
}
