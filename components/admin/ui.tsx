'use client'
import { t } from '@/lib/i18n'

// Valeurs partagées par l'administration : elles pointent vers les jetons de DESIGN.md (app/globals.css)
export const CHARCOAL = '#1E1E1C'
export const SAND = 'var(--nv-sand)' // accent (bronze en thème clair)
export const SAND_HEX = '#D8CBB3' // couleur de marque fixe (bulle du widget)
export const MUTED = 'var(--nv-text-2)'
export const BORDER = '1px solid var(--nv-line)'

export const inputStyle: React.CSSProperties = {
  width: '100%', padding: '10px 12px', borderRadius: '10px', fontSize: '14px', color: 'var(--nv-text)',
  background: 'var(--nv-raise)', border: '1px solid var(--nv-line-strong)', outline: 'none',
}

export const primaryButton = (enabled = true): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: '6px',
  padding: '10px 18px', borderRadius: '10px', fontSize: '14px', fontWeight: 600,
  background: SAND, color: CHARCOAL, border: 'none',
  cursor: enabled ? 'pointer' : 'not-allowed', opacity: enabled ? 1 : 0.45,
})

export const ghostButton: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: '6px',
  padding: '6px 10px', borderRadius: '8px', fontSize: '12.5px', cursor: 'pointer',
  background: 'var(--nv-sand-soft)', border: '1px solid var(--nv-sand-line)', color: SAND,
}

export function Card({ children, style, hover }: { children: React.ReactNode; style?: React.CSSProperties; hover?: 'lift' | 'glow' }) {
  return (
    <section className={hover ? `nv-hover-${hover}` : undefined} style={{ background: 'var(--nv-card)', boxShadow: 'var(--nv-card-shadow)', borderRadius: '16px', padding: '20px', ...style }}>
      {children}
    </section>
  )
}

/** Titre de carte + phrase d'aide facultative */
export function CardTitle({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' }}>
      <div style={{ flex: 1 }}>
        <h2 style={{ fontSize: '15px', fontWeight: 600, margin: 0, color: 'var(--nv-text)' }}>{title}</h2>
        {hint && <p style={{ fontSize: '13px', color: MUTED, margin: '4px 0 0' }}>{hint}</p>}
      </div>
      {action}
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'grid', gap: '6px' }}>
      <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--nv-text)' }}>{label}</span>
      {children}
      {hint && <span style={{ fontSize: '12.5px', color: MUTED }}>{hint}</span>}
    </label>
  )
}

/** Bloc gris animé pendant le chargement (remplace « Chargement… ») */
export function Skeleton({ h = 16, w = '100%', r = 8 }: { h?: number; w?: number | string; r?: number }) {
  return <div className="nv-skeleton" style={{ height: h, width: w, borderRadius: r }} />
}

/** Erreur de chargement avec bouton pour réessayer */
export function LoadError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderRadius: '12px',
      background: 'rgba(240,138,128,0.1)', border: '1px solid rgba(240,138,128,0.3)', color: 'var(--nv-danger)', fontSize: '13.5px' }}>
      <span style={{ flex: 1 }}>{message}</span>
      {onRetry && <button type="button" onClick={onRetry} className="nv-btn nv-btn-soft" style={{ height: '32px', fontSize: '13px' }}>{t("Réessayer")}</button>}
    </div>
  )
}
