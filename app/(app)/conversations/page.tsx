'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import { ConversationList } from '@/components/app/Conversations'

export default function ConversationsPage() {
  return (
    <Page>
      <PageHeader title="Conversations" hint="Échanges de l’assistant avec vos clients sur WhatsApp, le site et l’application." />
      <ConversationList />
    </Page>
  )
}
