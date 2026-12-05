'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import CatalogueTab from '@/components/admin/CatalogueTab'

export default function CataloguePage() {
  return (
    <Page>
      <PageHeader title="Catalogue" hint="Produits, prix et stock utilisés en priorité par l’assistant." />
      <CatalogueTab />
    </Page>
  )
}
