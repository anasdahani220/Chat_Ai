'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import SettingsTab from '@/components/admin/SettingsTab'

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader title="Personnalisation" hint="Nom de la boutique, message d’accueil, contacts et consignes de l’assistant." />
      <SettingsTab />
    </Page>
  )
}
