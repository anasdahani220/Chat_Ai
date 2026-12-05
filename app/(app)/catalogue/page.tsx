'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import CatalogueTab from '@/components/admin/CatalogueTab'
import { t } from '@/lib/i18n'

export default function CataloguePage() {
  return (
    <Page>
      <PageHeader title={t("Catalogue")} hint={t("Produits, prix et stock utilisés en priorité par l’assistant.")} />
      <CatalogueTab />
    </Page>
  )
}
