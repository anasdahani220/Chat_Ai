'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2, MailCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AuthShell, { authError } from '@/components/AuthShell'
import { t } from '@/lib/i18n'

/** Demande d'un lien de réinitialisation du mot de passe par e-mail */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get('email')
    if (e) setEmail(e) // eslint-disable-line react-hooks/set-state-in-effect
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t('Indiquez une adresse e-mail valide.'))
    setLoading(true)
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reinitialiser`,
    })
    setLoading(false)
    // Message identique que le compte existe ou non (on ne révèle pas quels e-mails sont inscrits)
    if (error && /rate limit|too many/i.test(error.message)) return setError(authError(error.message))
    setSent(true)
  }

  const footer = <Link href="/login" style={{ color: 'var(--nv-sand)', fontWeight: 500 }}>{t("Retour à la connexion")}</Link>

  if (sent) {
    return (
      <AuthShell title={t("Vérifiez vos e-mails")} subtitle={t('Si un compte existe pour {email}, un lien pour choisir un nouveau mot de passe vient d’être envoyé. Il est valable 1 heure.', { email: email.trim() })} footer={footer}>
        <div style={{ display: 'grid', justifyItems: 'center', gap: '14px' }}>
          <MailCheck size={36} color="var(--nv-sand)" />
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--nv-text-2)', textAlign: 'center' }}>
            Rien reçu après quelques minutes ? Regardez dans les spams, ou{' '}
            <button type="button" onClick={() => setSent(false)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--nv-sand)', cursor: 'pointer', font: 'inherit', textDecoration: 'underline' }}>{t("renvoyez le lien")}</button>.
          </p>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t("Mot de passe oublié")} subtitle={t("Indiquez votre e-mail : nous vous envoyons un lien pour en choisir un nouveau.")} footer={footer}>
      <form onSubmit={submit} noValidate style={{ display: 'grid', gap: '16px' }}>
        <div>
          <label htmlFor="email" className="nv-label">{t("E-mail")}</label>
          <input id="email" type="email" autoComplete="email" autoFocus className="nv-field" value={email}
            onChange={e => setEmail(e.target.value)} placeholder={t("vous@exemple.ma")} aria-invalid={!!error} aria-describedby={error ? 'email-error' : undefined} />
          {error && <p id="email-error" role="alert" style={{ margin: '6px 0 0', fontSize: '12.5px', color: 'var(--nv-danger)' }}>{error}</p>}
        </div>
        <button type="submit" disabled={loading} className="nv-btn nv-btn-primary" style={{ height: '44px' }}>
          {loading ? <><Loader2 size={16} className="animate-spin" /> {t("Envoi…")}</> : 'Envoyer le lien'}
        </button>
      </form>
    </AuthShell>
  )
}
