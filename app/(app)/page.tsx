'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import { ConversationList } from '@/components/app/Conversations'
import { Dashboard } from '@/components/admin/sections'
import { t } from '@/lib/i18n'

export default function HomePage() {
  return (
    <Page>
      <PageHeader title={t("Tableau de bord")} hint={t("L’activité de l’assistant sur tous vos canaux.")} />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px' }}>
        <Dashboard />
        <ConversationList compact />
      </div>
    </Page>
  )
}
