import Link from 'next/link'
import AuthShell from '@/components/AuthShell'

export const metadata = { title: 'Inscription · Nova Store' }

/** Inscriptions fermées : l'espace de gestion est réservé à l'équipe de la boutique */
export default function RegisterPage() {
  return (
    <AuthShell
      title="Inscriptions fermées"
      subtitle="L’espace de gestion est réservé à l’équipe de la boutique. Les comptes sont créés par l’administrateur."
      footer={<>Déjà un compte ? <Link href="/login" style={{ color: 'var(--nv-sand)', fontWeight: 500 }}>Se connecter</Link></>}
    >
      <span />
    </AuthShell>
  )
}
