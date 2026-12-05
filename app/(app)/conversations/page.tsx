'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import { ConversationList } from '@/components/app/Conversations'
import { t } from '@/lib/i18n'

export default function ConversationsPage() {
  return (
    <Page>
      <PageHeader title={t("Conversations")} hint={t("Échanges de l’assistant avec vos clients sur WhatsApp, le site et l’application.")} />
      <ConversationList />
    </Page>
  )
}
