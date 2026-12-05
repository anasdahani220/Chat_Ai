'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import SettingsTab from '@/components/admin/SettingsTab'
import { t } from '@/lib/i18n'

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader title={t("Personnalisation")} hint={t("Nom de la boutique, message d’accueil, contacts et consignes de l’assistant.")} />
      <SettingsTab />
    </Page>
  )
}
