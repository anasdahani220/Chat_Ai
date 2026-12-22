import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * Retour de Supabase après Google ou après le lien « mot de passe oublié » :
 * échange le code contre une session, puis redirige vers `next` (chemin interne uniquement).
 */
export async function GET(req: NextRequest) {
  const url = req.nextUrl
  const code = url.searchParams.get('code')
  const rawNext = url.searchParams.get('next') || '/'
  // Résolu puis comparé à notre origine : « /\evil.com » ou « //evil.com » ne sortent pas du site
  const target = new URL(rawNext, url.origin)
  const next = target.origin === url.origin ? target : new URL('/', url.origin)
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?erreur=${encodeURIComponent(reason)}`, url.origin))

  const providerError = url.searchParams.get('error_description')
  if (providerError) return fail(providerError)
  if (!code) return fail('Lien invalide ou incomplet.')

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) return fail(/expired|invalid/i.test(error.message) ? 'Ce lien a expiré. Demandez-en un nouveau.' : error.message)
  return NextResponse.redirect(next)
}
