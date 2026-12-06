import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { CARRIERS, carrierInfo } from '@/lib/carriers/catalog'
import { adapterFor, isReady, loadAccounts, mask, sealCreds, type Creds } from '@/lib/carriers/server'

/** État des transporteurs (les clés secrètes ne quittent jamais le serveur : valeurs masquées) */
export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { accounts, tableMissing } = await loadAccounts(ctx.admin)
  return NextResponse.json({
    tableMissing,
    carriers: accounts.map(a => {
      const info = carrierInfo(a.id)!
      const values: Record<string, string> = {}
      for (const f of info.fields) {
        const v = a.creds?.[f.key] ?? ''
        values[f.key] = f.secret ? (v ? mask(v) : '') : v
      }
      return { id: a.id, enabled: a.enabled, isDefault: a.isDefault, source: a.source, ready: isReady(a), values }
    }),
  })
}

/** Identifiants saisis + anciens pour les champs secrets laissés vides (« garder la clé actuelle ») */
async function mergedCreds(admin: Parameters<typeof loadAccounts>[0], id: string, input: unknown) {
  const info = carrierInfo(id)!
  const { accounts } = await loadAccounts(admin)
  const old = accounts.find(a => a.id === id)?.creds ?? {}
  const given = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const creds: Creds = {}
  for (const f of info.fields) {
    const v = typeof given[f.key] === 'string' ? (given[f.key] as string).trim() : ''
    creds[f.key] = v && !v.startsWith('••••') ? v.slice(0, 500) : (old[f.key] ?? '')
  }
  const missing = info.fields.find(f => !f.optional && !creds[f.key])
  return { creds, missing: missing ? missing.label : '' }
}

function checkId(id: unknown) {
  const info = typeof id === 'string' ? carrierInfo(id) : undefined
  if (!info) return { error: 'Transporteur inconnu' }
  if (info.status !== 'available' || !adapterFor(info.id)) return { error: `${info.name} arrive bientôt` }
  return { info }
}

/** Enregistre un compte : identifiants, activé, par défaut */
export async function PUT(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json().catch(() => ({}))
  const { info, error } = checkId(body.id)
  if (!info) return NextResponse.json({ error }, { status: 400 })

  const { data: row, error: readError } = await ctx.admin.from('carrier_accounts').select('carrier').eq('carrier', info.id).maybeSingle()
  if (readError) return NextResponse.json({ error: 'Table absente : exécutez supabase/step6_carriers.sql dans Supabase.' }, { status: 500 })

  const patch: Record<string, unknown> = { carrier: info.id, updated_at: new Date().toISOString() }
  if (body.credentials !== undefined || !row) {
    const { creds, missing } = await mergedCreds(ctx.admin, info.id, body.credentials)
    if (missing) return NextResponse.json({ error: `Champ manquant : ${missing}` }, { status: 400 })
    patch.credentials = sealCreds(creds)
  }
  if (typeof body.enabled === 'boolean') patch.enabled = body.enabled
  else if (!row) patch.enabled = true
  if (body.isDefault === true) {
    await ctx.admin.from('carrier_accounts').update({ is_default: false }).neq('carrier', info.id)
    patch.is_default = true
  }
  const { error: saveError } = await ctx.admin.from('carrier_accounts').upsert(patch)
  if (saveError) return NextResponse.json({ error: saveError.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

/** Teste la connexion avec les identifiants saisis (ou enregistrés) */
export async function POST(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json().catch(() => ({}))
  const { info, error } = checkId(body.id)
  if (!info) return NextResponse.json({ error }, { status: 400 })
  const { creds, missing } = await mergedCreds(ctx.admin, info.id, body.credentials)
  if (missing) return NextResponse.json({ error: `Champ manquant : ${missing}` }, { status: 400 })
  const r = await adapterFor(info.id)!.test(creds)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 })
  return NextResponse.json({ ok: true })
}

/** Déconnecte un transporteur (supprime ses identifiants) */
export async function DELETE(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const id = req.nextUrl.searchParams.get('id') ?? ''
  if (!CARRIERS.some(c => c.id === id)) return NextResponse.json({ error: 'Transporteur inconnu' }, { status: 400 })
  const { error } = await ctx.admin.from('carrier_accounts').delete().eq('carrier', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
