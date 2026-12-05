'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CircleCheck, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AuthShell, { authError } from '@/components/AuthShell'
import { t } from '@/lib/i18n'

/** Nouveau mot de passe, après le lien reçu par e-mail (la session a été ouverte par /auth/callback) */
export default function ResetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError(t('Au moins 8 caractères.'))
    if (password !== confirm) return setError(t('Les deux mots de passe ne sont pas identiques.'))
    setLoading(true)
    const { error } = await createClient().auth.updateUser({ password })
    setLoading(false)
    if (error) {
      return setError(/session|jwt|not authenticated/i.test(error.message)
        ? t('Le lien a expiré. Demandez un nouveau lien depuis « Mot de passe oublié ».')
        : authError(error.message))
    }
    setDone(true)
    setTimeout(() => { router.push('/'); router.refresh() }, 1500)
  }

  if (done) {
    return (
      <AuthShell title={t("Mot de passe modifié")} subtitle={t("Vous êtes connecté. Redirection vers le tableau de bord…")} footer={<Link href="/" style={{ color: 'var(--nv-sand)', fontWeight: 500 }}>{t("Continuer")}</Link>}>
        <div style={{ display: 'flex', justifyContent: 'center' }}><CircleCheck size={36} color="var(--nv-success)" /></div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t("Nouveau mot de passe")} subtitle={t("Choisissez un mot de passe d’au moins 8 caractères.")}
      footer={<Link href="/mot-de-passe-oublie" style={{ color: 'var(--nv-sand)', fontWeight: 500 }}>{t("Demander un nouveau lien")}</Link>}>
      <form onSubmit={submit} noValidate style={{ display: 'grid', gap: '16px' }}>
        <div>
          <label htmlFor="password" className="nv-label">{t("Nouveau mot de passe")}</label>
          <input id="password" type="password" autoComplete="new-password" autoFocus className="nv-field" value={password} onChange={e => setPassword(e.target.value)} aria-invalid={!!error} />
        </div>
        <div>
          <label htmlFor="confirm" className="nv-label">{t("Confirmer le mot de passe")}</label>
          <input id="confirm" type="password" autoComplete="new-password" className="nv-field" value={confirm} onChange={e => setConfirm(e.target.value)} aria-invalid={!!error} />
        </div>
        {error && <p role="alert" style={{ margin: 0, padding: '10px 12px', borderRadius: '10px', fontSize: '13.5px', background: 'rgba(240,138,128,0.1)', border: '1px solid rgba(240,138,128,0.3)', color: 'var(--nv-danger)' }}>{error}</p>}
        <button type="submit" disabled={loading} className="nv-btn nv-btn-primary" style={{ height: '44px' }}>
          {loading ? <><Loader2 size={16} className="animate-spin" /> {t("Enregistrement…")}</> : 'Enregistrer le mot de passe'}
        </button>
      </form>
    </AuthShell>
  )
}
