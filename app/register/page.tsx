'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, MailCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AuthShell, { authError } from '@/components/AuthShell'
import GoogleButton, { OrDivider } from '@/components/GoogleButton'
import { t } from '@/lib/i18n'

export default function RegisterPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ field?: string; text: string } | null>(null)
  const [sent, setSent] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!fullName.trim()) return setError({ field: 'name', text: t('Indiquez votre nom.') })
    if (!email.trim()) return setError({ field: 'email', text: t('Indiquez votre e-mail.') })
    if (password.length < 6) return setError({ field: 'password', text: t('Le mot de passe doit contenir au moins 6 caractères.') })
    if (password !== confirmPassword) return setError({ field: 'confirm', text: t('Les deux mots de passe ne sont pas identiques.') })

    setLoading(true)
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: fullName.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback?next=/` } })
    if (error) { setError({ text: authError(error.message) }); setLoading(false); return }
    // Confirmation par e-mail activée : pas encore de session
    if (!data.session) { setSent(true); setLoading(false); return }
    router.push('/')
    router.refresh()
  }

  const fieldError = (f: string) => error?.field === f ? (
    <p id={`${f}-error`} role="alert" style={{ margin: '6px 0 0', fontSize: '12.5px', color: 'var(--nv-danger)' }}>{error.text}</p>
  ) : null

  const footer = <>{t("Déjà un compte ?")} <Link href="/login" style={{ color: 'var(--nv-sand)', fontWeight: 500 }}>{t("Se connecter")}</Link></>

  if (sent) {
    return (
      <AuthShell title={t("Vérifiez vos e-mails")} subtitle={t('Un lien de confirmation a été envoyé à {email}.', { email })} footer={footer}>
        <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--nv-sand)' }}><MailCheck size={36} /></div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t("Créer un compte")} subtitle={t("Quelques secondes suffisent.")} footer={footer}>
      <GoogleButton label={t("S’inscrire avec Google")} onError={text => setError({ text })} />
      <OrDivider />
      <form onSubmit={handleRegister} noValidate style={{ display: 'grid', gap: '14px' }}>
        <div>
          <label htmlFor="name" className="nv-label">{t("Nom complet")}</label>
          <input id="name" autoComplete="name" className="nv-field" value={fullName} onChange={e => setFullName(e.target.value)}
            aria-invalid={error?.field === 'name'} aria-describedby={error?.field === 'name' ? 'name-error' : undefined} />
          {fieldError('name')}
        </div>
        <div>
          <label htmlFor="email" className="nv-label">{t("E-mail")}</label>
          <input id="email" type="email" autoComplete="email" className="nv-field" value={email} onChange={e => setEmail(e.target.value)}
            placeholder={t("vous@exemple.ma")} aria-invalid={error?.field === 'email'} aria-describedby={error?.field === 'email' ? 'email-error' : undefined} />
          {fieldError('email')}
        </div>
        <div>
          <label htmlFor="password" className="nv-label">{t("Mot de passe")}</label>
          <input id="password" type="password" autoComplete="new-password" className="nv-field" value={password} onChange={e => setPassword(e.target.value)}
            aria-invalid={error?.field === 'password'} aria-describedby="password-hint" />
          {fieldError('password') ?? <p id="password-hint" style={{ margin: '6px 0 0', fontSize: '12.5px', color: 'var(--nv-text-3)' }}>{t("Au moins 6 caractères.")}</p>}
        </div>
        <div>
          <label htmlFor="confirm" className="nv-label">{t("Confirmer le mot de passe")}</label>
          <input id="confirm" type="password" autoComplete="new-password" className="nv-field" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
            aria-invalid={error?.field === 'confirm'} aria-describedby={error?.field === 'confirm' ? 'confirm-error' : undefined} />
          {fieldError('confirm')}
        </div>
        {error && !error.field && (
          <p role="alert" style={{ margin: 0, padding: '10px 12px', borderRadius: '10px', fontSize: '13.5px', background: 'rgba(240,138,128,0.1)', border: '1px solid rgba(240,138,128,0.3)', color: 'var(--nv-danger)' }}>
            {error.text}
          </p>
        )}
        <button type="submit" disabled={loading} className="nv-btn nv-btn-primary" style={{ height: '44px', marginTop: '4px' }}>
          {loading ? <><Loader2 size={16} className="animate-spin" /> {t("Création…")}</> : 'Créer mon compte'}
        </button>
      </form>
    </AuthShell>
  )
}
