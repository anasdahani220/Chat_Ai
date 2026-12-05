'use client'
import { t } from '@/lib/i18n'
import { useLogoFilter } from '@/lib/theme'

/** Cadre commun des pages de connexion et d'inscription */
export default function AuthShell({ title, subtitle, children, footer }: {
  title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode
}) {
  const logoFilter = useLogoFilter()
  return (
    <main className="nv-shell" style={{ alignItems: 'center', justifyContent: 'center', padding: '24px 16px', overflowY: 'auto' }}>
      <div style={{
        width: '100%', maxWidth: '400px', padding: '32px 28px', borderRadius: '20px',
        background: 'var(--nv-menu-bg)', border: '1px solid var(--nv-line-strong)', boxShadow: '0 24px 60px var(--nv-shadow)',
      }}>
        <img src="/logo-full.png" alt="Nova Store" style={{ width: '180px', height: 'auto', display: 'block', margin: '0 auto 28px', filter: logoFilter }} />
        <h1 style={{ fontSize: '22px', fontWeight: 650, letterSpacing: '-0.02em', textAlign: 'center', margin: '0 0 6px', color: 'var(--nv-text)' }}>{title}</h1>
        <p style={{ fontSize: '14px', textAlign: 'center', margin: '0 0 28px', color: 'var(--nv-text-2)' }}>{subtitle}</p>
        {children}
        <p style={{ fontSize: '14px', textAlign: 'center', margin: '24px 0 0', color: 'var(--nv-text-2)' }}>{footer}</p>
      </div>
    </main>
  )
}

/** Messages d'erreur Supabase en français */
export function authError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return t('E-mail ou mot de passe incorrect.')
  if (m.includes('email not confirmed')) return t('Confirmez d’abord votre adresse e-mail (lien reçu par e-mail).')
  if (m.includes('already registered') || m.includes('already been registered')) return t('Un compte existe déjà avec cet e-mail. Connectez-vous.')
  if (m.includes('rate limit') || m.includes('too many')) return t('Trop de tentatives. Réessayez dans quelques minutes.')
  if (m.includes('password')) return t('Mot de passe refusé : au moins 6 caractères.')
  if (m.includes('fetch') || m.includes('network')) return t('Connexion impossible. Vérifiez votre accès à Internet.')
  return message
}
