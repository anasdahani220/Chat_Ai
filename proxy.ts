import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {  // 👈 renamed to proxy
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  // Session périmée dans le navigateur (jeton de rafraîchissement inconnu) : on efface les cookies Supabase
  if (authError?.code === 'refresh_token_not_found') {
    for (const c of request.cookies.getAll()) if (c.name.startsWith('sb-')) supabaseResponse.cookies.delete(c.name)
  }

  const path = request.nextUrl.pathname
  const isAuthPage = path.startsWith('/login') || path.startsWith('/register') || path.startsWith('/mot-de-passe-oublie')

  // Retour de Google / du lien de réinitialisation : la session n'existe pas encore
  if (path.startsWith('/auth/')) return supabaseResponse

  // Widget public (affiché sur le site de la boutique, sans compte)
  if (request.nextUrl.pathname.startsWith('/widget')) return supabaseResponse
  // Démo publique (simulateur WhatsApp, sans compte)
  if (request.nextUrl.pathname === '/demo' || request.nextUrl.pathname.startsWith('/demo/')) return supabaseResponse
  // Webhook WhatsApp (appelé par Meta)
  if (request.nextUrl.pathname.startsWith('/api/whatsapp')) return supabaseResponse

  // Not logged in → redirect to login
  if (!user && !isAuthPage) {
    const url = request.nextUrl.clone()
    // Page d'accueil pour un visiteur : la démo publique (la connexion reste sur /login)
    url.pathname = path === '/' ? '/demo' : '/login'
    return NextResponse.redirect(url)
  }

  // Logged in → redirect away from auth pages
  if (user && isAuthPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}