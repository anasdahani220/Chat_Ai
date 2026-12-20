'use client'
import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import { PorterlyFull } from '@/components/PorterlyLogo'
import { t } from '@/lib/i18n'

/** Cadre commun des pages de connexion et d'inscription */
export default function AuthShell({ title, subtitle, children, footer }: {
  title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode
}) {
  return (
    <main className="nv-shell" style={{ alignItems: 'center', justifyContent: 'center', padding: '24px 16px', overflowY: 'auto' }}>
      <div className="nv-pop-in" style={{
        width: '100%', maxWidth: '400px', padding: '32px 28px', borderRadius: '20px',
        background: 'var(--nv-menu-bg)', boxShadow: 'var(--nv-card-shadow-hover), 0 24px 60px var(--nv-shadow)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', margin: '0 0 28px' }}><PorterlyFull height={40} /></div>
        <h1 style={{ fontSize: '22px', fontWeight: 650, letterSpacing: '-0.02em', textAlign: 'center', margin: '0 0 6px', color: 'var(--nv-text)' }}>{title}</h1>
        <p style={{ fontSize: '14px', textAlign: 'center', margin: '0 0 28px', color: 'var(--nv-text-2)' }}>{subtitle}</p>
        {children}
        <p style={{ fontSize: '14px', textAlign: 'center', margin: '24px 0 0', color: 'var(--nv-text-2)' }}>{footer}</p>
        {/* Démo publique : accessible sans compte (styles en ligne : résiste à un CSS périmé) */}
        <Link href="/demo" style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', marginTop: '18px', padding: '11px 14px', borderRadius: '12px', textAlign: 'center',
          border: '1px solid var(--nv-sand-line, rgba(216,203,179,.35))', background: 'var(--nv-raise)', color: 'var(--nv-text)', textDecoration: 'none',
        }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600 }}>
            <Sparkles size={16} color="var(--nv-sand)" /> {t('Essayer la démo en direct')}
          </span>
          <span style={{ fontSize: '12.5px', color: 'var(--nv-text-2)' }}>{t('sans compte')}</span>
        </Link>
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
