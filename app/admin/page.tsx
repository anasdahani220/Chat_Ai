import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/supabase/admin'
import AdminPanel from '@/components/admin/AdminPanel'

export const metadata = { title: 'Administration · Nova Store Assistant' }

export default async function AdminPage() {
  const ctx = await requireAdmin()
  if (!ctx) redirect('/')
  return <AdminPanel email={ctx.user.email ?? ''} />
}
