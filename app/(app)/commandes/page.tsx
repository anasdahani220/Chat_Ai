'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import OrdersTab from '@/components/admin/OrdersTab'

export default function OrdersPage() {
  return (
    <Page>
      <PageHeader title="Commandes" hint="Commandes passées par l’assistant : confirmation WhatsApp, expédition Ozon Express et tickets." />
      <OrdersTab />
    </Page>
  )
}
