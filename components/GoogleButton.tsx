'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { authError } from '@/components/AuthShell'
import { t } from '@/lib/i18n'

/** Connexion / inscription avec Google (Supabase OAuth), retour sur /auth/callback */
export default function GoogleButton({ label = t('Continuer avec Google'), onError }: { label?: string; onError: (msg: string) => void }) {
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/`, queryParams: { prompt: 'select_account' } },
    })
    if (error) {
      setBusy(false)
      onError(/provider is not enabled|unsupported provider/i.test(error.message)
        ? t('La connexion Google n’est pas encore activée (Supabase › Authentication › Providers).')
        : authError(error.message))
    }
  }
  return (
    <button type="button" onClick={go} disabled={busy} className="nv-btn"
      style={{ width: '100%', height: '44px', background: 'var(--nv-raise)', color: 'var(--nv-text)', borderColor: 'var(--nv-line-strong)' }}>
      {busy ? <><Loader2 size={16} className="animate-spin" /> {t("Redirection vers Google…")}</> : <><span aria-hidden style={{ fontWeight: 700, fontSize: '16px', color: 'var(--nv-sand)' }}>G</span> {label}</>}
    </button>
  )
}

/** Séparateur « ou » entre Google et le formulaire */
export function OrDivider() {
  return (
    <div aria-hidden style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '18px 0', fontSize: '12.5px', color: 'var(--nv-text-3)' }}>
      <span style={{ flex: 1, height: '1px', background: 'var(--nv-line-strong)' }} /> {t("ou")} <span style={{ flex: 1, height: '1px', background: 'var(--nv-line-strong)' }} />
    </div>
  )
}
