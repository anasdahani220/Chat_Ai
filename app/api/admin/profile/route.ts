import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'

const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/
const MAX_AVATAR = 160_000 // caractères : une photo 256 px en JPEG fait ~20 ko

export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const full = await ctx.admin.from('profiles').select('full_name, avatar_url').eq('id', ctx.user.id).maybeSingle()
  const data = full.error ? (await ctx.admin.from('profiles').select('full_name').eq('id', ctx.user.id).maybeSingle()).data : full.data // colonne avatar_url pas encore créée
  return NextResponse.json({ full_name: data?.full_name ?? '', avatar_url: (data as { avatar_url?: string } | null)?.avatar_url ?? '', email: ctx.user.email, created_at: ctx.user.created_at, last_sign_in_at: ctx.user.last_sign_in_at })
}

/** Met à jour le nom affiché et/ou la photo de profil de l'utilisateur connecté */
export async function PUT(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json()
  const update: Record<string, string | null> = {}
  if ('full_name' in body) {
    const name = typeof body.full_name === 'string' ? body.full_name.trim().slice(0, 80) : ''
    if (name.length < 2) return NextResponse.json({ error: 'Indiquez votre nom (2 caractères minimum).' }, { status: 400 })
    update.full_name = name
  }
  if ('avatar_url' in body) {
    const a = body.avatar_url
    if (a === null || a === '') update.avatar_url = null
    else if (typeof a === 'string' && a.length <= MAX_AVATAR && IMG.test(a)) update.avatar_url = a
    else return NextResponse.json({ error: 'Image non valide (JPG, PNG ou WEBP).' }, { status: 400 })
  }
  if (!Object.keys(update).length) return NextResponse.json({ error: 'Rien à mettre à jour.' }, { status: 400 })
  const { error } = await ctx.admin.from('profiles').update(update).eq('id', ctx.user.id)
  if (error) {
    const missing = /avatar_url/.test(error.message)
    return NextResponse.json({ error: missing ? 'Exécutez supabase/step7_avatar.sql dans Supabase (SQL Editor) pour activer la photo de profil.' : error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
