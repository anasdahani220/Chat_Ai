'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import { Documents } from '@/components/admin/sections'
import { t } from '@/lib/i18n'

export default function KnowledgePage() {
  return (
    <Page>
      <PageHeader title={t("Base de connaissances")} hint={t("Documents et réponses validées à partir desquels l’assistant répond.")} />
      <Documents />
    </Page>
  )
}
