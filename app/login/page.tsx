'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AuthShell, { authError } from '@/components/AuthShell'
import GoogleButton, { OrDivider } from '@/components/GoogleButton'
import { getLang, t } from '@/lib/i18n'
import { contactLink } from '@/lib/contact'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  // Erreur renvoyée par /auth/callback (lien expiré, Google refusé…)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const google = params.get('error_description')
    const e = params.get('erreur') || (google && (/exchange external code/i.test(google)
      ? t('Google a refusé la connexion : vérifiez le Client ID et le Client secret dans Supabase › Providers › Google.')
      : google))
    if (e) setError(e) // eslint-disable-line react-hooks/set-state-in-effect
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email || !password) return setError(t('Renseignez votre e-mail et votre mot de passe.'))
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) { setError(authError(error.message)); setLoading(false); return }
    router.push('/')
    router.refresh()
  }

  return (
    <AuthShell
      title={t("Connexion")}
      subtitle={t("Espace de gestion de l’assistant de la boutique.")}
      footer={<>{t("Envie de cet assistant pour votre boutique ?")} <a href={contactLink(getLang() === 'en' ? 'en' : 'fr')} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--nv-sand)', fontWeight: 500 }}>{t("Me contacter sur WhatsApp")}</a></>}
    >
      <GoogleButton onError={setError} />
      <OrDivider />
      <form onSubmit={handleLogin} noValidate style={{ display: 'grid', gap: '16px' }}>
        <div>
          <label htmlFor="email" className="nv-label">{t("E-mail")}</label>
          <input id="email" type="email" autoComplete="email" className="nv-field" value={email}
            onChange={e => setEmail(e.target.value)} placeholder={t("vous@exemple.ma")} aria-invalid={!!error} />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px' }}>
            <label htmlFor="password" className="nv-label">{t("Mot de passe")}</label>
            <Link href={`/mot-de-passe-oublie${email ? `?email=${encodeURIComponent(email)}` : ''}`} style={{ fontSize: '12.5px', color: 'var(--nv-sand)', marginBottom: '6px' }}>
              {t('Mot de passe oublié ?')}
            </Link>
          </div>
          <input id="password" type="password" autoComplete="current-password" className="nv-field" value={password}
            onChange={e => setPassword(e.target.value)} aria-invalid={!!error} />
        </div>
        {error && (
          <p role="alert" style={{ margin: 0, padding: '10px 12px', borderRadius: '10px', fontSize: '13.5px', background: 'rgba(240,138,128,0.1)', border: '1px solid rgba(240,138,128,0.3)', color: 'var(--nv-danger)' }}>
            {error}
          </p>
        )}
        <button type="submit" disabled={loading} className="nv-btn nv-btn-primary" style={{ height: '44px', marginTop: '4px' }}>
          {loading ? <><Loader2 size={16} className="animate-spin" /> {t("Connexion…")}</> : t('Se connecter')}
        </button>
      </form>
    </AuthShell>
  )
}
