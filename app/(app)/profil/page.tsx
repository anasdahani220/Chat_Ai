'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, KeyRound, Loader2, LogOut } from 'lucide-react'
import { PageHeader, Page } from '@/components/app/AppShell'
import { Card, CardTitle, LoadError, MUTED, Skeleton } from '@/components/admin/ui'
import { createClient } from '@/lib/supabase/client'
import { authError } from '@/components/AuthShell'
import { notify } from '@/lib/toast'
import { locale, t } from '@/lib/i18n'

type Profile = { full_name: string; email: string; created_at: string; last_sign_in_at: string | null }

export default function ProfilePage() {
  const router = useRouter()
  const [p, setP] = useState<Profile | null>(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [pw, setPw] = useState({ next: '', confirm: '' })
  const [pwBusy, setPwBusy] = useState(false)
  const [pwError, setPwError] = useState('')

  useEffect(() => {
    fetch('/api/admin/profile').then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error)
      setP(data); setName(data.full_name)
    }).catch(e => setError(String(e.message || e)))
  }, [])

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const r = await fetch('/api/admin/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ full_name: name }) })
    const data = await r.json().catch(() => ({}))
    setSaving(false)
    if (!r.ok) return notify.error(data.error || t('Enregistrement impossible'))
    notify.success(t('Nom mis à jour'))
    router.refresh()
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwError('')
    if (pw.next.length < 8) return setPwError(t('Au moins 8 caractères.'))
    if (pw.next !== pw.confirm) return setPwError(t('Les deux mots de passe ne sont pas identiques.'))
    setPwBusy(true)
    const { error } = await createClient().auth.updateUser({ password: pw.next })
    setPwBusy(false)
    if (error) return setPwError(authError(error.message))
    setPw({ next: '', confirm: '' })
    notify.success(t('Mot de passe modifié'))
  }

  const logout = async () => { await createClient().auth.signOut(); router.push('/login'); router.refresh() }

  return (
    <Page>
      <PageHeader title={t("Profil")} hint={t("Votre compte d’accès à l’espace de gestion.")} />
      {error ? <LoadError message={error} /> : !p ? <Skeleton h={260} r={16} /> : (
        <div style={{ display: 'grid', gap: '20px', maxWidth: '680px' }}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '22px' }}>
              <span aria-hidden className="nv-avatar" style={{ width: '56px', height: '56px', fontSize: '22px' }}>{(p.full_name || p.email).charAt(0).toUpperCase()}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '17px', fontWeight: 600 }}>{p.full_name || t('Sans nom')}</div>
                <div style={{ fontSize: '13.5px', color: MUTED }}>{p.email} · {t('Administrateur')}</div>
              </div>
            </div>
            <form onSubmit={saveName} style={{ display: 'grid', gap: '14px' }}>
              <div>
                <label htmlFor="name" className="nv-label">{t("Nom affiché")}</label>
                <input id="name" className="nv-field" value={name} onChange={e => setName(e.target.value)} maxLength={80} autoComplete="name" />
              </div>
              <div>
                <label htmlFor="email" className="nv-label">{t("E-mail")}</label>
                <input id="email" className="nv-field" value={p.email} readOnly aria-describedby="email-hint" style={{ opacity: 0.7 }} />
                <p id="email-hint" style={{ margin: '6px 0 0', fontSize: '12.5px', color: MUTED }}>{t("L’e-mail sert à la connexion et ne se modifie pas ici.")}</p>
              </div>
              <div>
                <button type="submit" className="nv-btn nv-btn-primary" disabled={saving || name.trim() === p.full_name}>
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {t('Enregistrer')}
                </button>
              </div>
            </form>
          </Card>

          <Card>
            <CardTitle title={t("Mot de passe")} hint={t("Au moins 8 caractères.")} />
            <form onSubmit={changePassword} style={{ display: 'grid', gap: '14px' }} noValidate>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '14px' }}>
                <div>
                  <label htmlFor="pw" className="nv-label">{t("Nouveau mot de passe")}</label>
                  <input id="pw" type="password" className="nv-field" autoComplete="new-password" value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} aria-invalid={!!pwError} />
                </div>
                <div>
                  <label htmlFor="pw2" className="nv-label">{t("Confirmer")}</label>
                  <input id="pw2" type="password" className="nv-field" autoComplete="new-password" value={pw.confirm} onChange={e => setPw({ ...pw, confirm: e.target.value })} aria-invalid={!!pwError} />
                </div>
              </div>
              {pwError && <p role="alert" style={{ margin: 0, fontSize: '13px', color: 'var(--nv-danger)' }}>{pwError}</p>}
              <div>
                <button type="submit" className="nv-btn nv-btn-soft" disabled={pwBusy || !pw.next}>
                  {pwBusy ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />} {t('Changer le mot de passe')}
                </button>
              </div>
            </form>
          </Card>

          <Card style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '200px' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 600, margin: 0 }}>{t("Session")}</h2>
              <p className="nv-num" style={{ margin: '4px 0 0', fontSize: '13px', color: MUTED }}>
                {t('Compte créé le {d}', { d: new Date(p.created_at).toLocaleDateString(locale()) })}
                {p.last_sign_in_at && <> {t("· dernière connexion le")} {new Date(p.last_sign_in_at).toLocaleString(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</>}
              </p>
            </div>
            <button type="button" onClick={logout} className="nv-btn" style={{ background: 'transparent', color: 'var(--nv-danger)', borderColor: 'rgba(240,138,128,0.4)' }}>
              <LogOut size={15} /> {t('Se déconnecter')}
            </button>
          </Card>
        </div>
      )}
    </Page>
  )
}
