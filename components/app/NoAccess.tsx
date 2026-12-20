'use client'

import { useRouter } from 'next/navigation'
import { LockKeyhole, LogOut } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AuthShell from '@/components/AuthShell'
import { getLang, t } from '@/lib/i18n'
import { contactLink } from '@/lib/contact'

/** Compte connecté sans rôle administrateur */
export default function NoAccess({ email }: { email: string }) {
  const router = useRouter()
  const logout = async () => { await createClient().auth.signOut(); router.push('/login'); router.refresh() }
  return (
    <AuthShell title={t("Accès réservé")} subtitle={t('Le compte {email} n’a pas accès à l’espace de gestion de la boutique.', { email })}
      footer={<>{t("Envie de cet assistant pour votre boutique ?")} <a href={contactLink(getLang() === 'en' ? 'en' : 'fr')} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--nv-sand)', fontWeight: 500 }}>{t("Me contacter sur WhatsApp")}</a></>}>
      <div style={{ display: 'grid', justifyItems: 'center', gap: '20px' }}>
        <LockKeyhole size={32} color="var(--nv-sand)" />
        <button type="button" onClick={logout} className="nv-btn nv-btn-soft" style={{ width: '100%', height: '44px' }}><LogOut size={16} /> {t("Se déconnecter")}</button>
      </div>
    </AuthShell>
  )
}
