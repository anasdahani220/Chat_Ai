'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AuthShell, { authError } from '@/components/AuthShell'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email || !password) return setError('Renseignez votre e-mail et votre mot de passe.')
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) { setError(authError(error.message)); setLoading(false); return }
    router.push('/')
    router.refresh()
  }

  return (
    <AuthShell
      title="Connexion"
      subtitle="Accédez à l’assistant de la boutique."
      footer={<>Pas encore de compte ? <Link href="/register" style={{ color: 'var(--nv-sand)', fontWeight: 500 }}>Créer un compte</Link></>}
    >
      <form onSubmit={handleLogin} noValidate style={{ display: 'grid', gap: '16px' }}>
        <div>
          <label htmlFor="email" className="nv-label">E-mail</label>
          <input id="email" type="email" autoComplete="email" className="nv-field" value={email}
            onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.ma" aria-invalid={!!error} />
        </div>
        <div>
          <label htmlFor="password" className="nv-label">Mot de passe</label>
          <input id="password" type="password" autoComplete="current-password" className="nv-field" value={password}
            onChange={e => setPassword(e.target.value)} aria-invalid={!!error} />
        </div>
        {error && (
          <p role="alert" style={{ margin: 0, padding: '10px 12px', borderRadius: '10px', fontSize: '13.5px', background: 'rgba(240,138,128,0.1)', border: '1px solid rgba(240,138,128,0.3)', color: 'var(--nv-danger)' }}>
            {error}
          </p>
        )}
        <button type="submit" disabled={loading} className="nv-btn nv-btn-primary" style={{ height: '44px', marginTop: '4px' }}>
          {loading ? <><Loader2 size={16} className="animate-spin" /> Connexion…</> : 'Se connecter'}
        </button>
      </form>
    </AuthShell>
  )
}
