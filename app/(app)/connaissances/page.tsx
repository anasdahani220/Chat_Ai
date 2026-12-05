'use client'
import { PageHeader, Page } from '@/components/app/AppShell'
import { Documents } from '@/components/admin/sections'

export default function KnowledgePage() {
  return (
    <Page>
      <PageHeader title="Base de connaissances" hint="Documents et réponses validées à partir desquels l’assistant répond." />
      <Documents />
    </Page>
  )
}
