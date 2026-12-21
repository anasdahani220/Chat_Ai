import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/supabase/admin'
import AppShell from '@/components/app/AppShell'
import NoAccess from '@/components/app/NoAccess'
import { FAKE, FAKE_EMAIL, FAKE_NAME } from '@/lib/fake-data'

/** Application de gestion : réservée aux comptes administrateurs de la boutique */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const ctx = await requireAdmin()
  if (!ctx) return <NoAccess email={user.email ?? ''} />
  if (FAKE) return <AppShell name={FAKE_NAME} email={FAKE_EMAIL}>{children}</AppShell>
  let { data: profile } = await ctx.admin.from('profiles').select('full_name, avatar_url').eq('id', user.id).maybeSingle()
  if (!profile) ({ data: profile } = await ctx.admin.from('profiles').select('full_name').eq('id', user.id).maybeSingle() as { data: typeof profile }) // colonne avatar_url pas encore créée
  return <AppShell name={profile?.full_name ?? ''} email={user.email ?? ''} avatar={(profile as { avatar_url?: string | null } | null)?.avatar_url ?? ''}>{children}</AppShell>
}
