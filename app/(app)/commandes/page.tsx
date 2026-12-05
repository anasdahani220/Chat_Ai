'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import OrdersTab from '@/components/admin/OrdersTab'
import { t } from '@/lib/i18n'

export default function OrdersPage() {
  return (
    <Page>
      <PageHeader title={t("Commandes")} hint={t("Commandes passées par l’assistant : confirmation WhatsApp, expédition Ozon Express et tickets.")} />
      <OrdersTab />
    </Page>
  )
}
