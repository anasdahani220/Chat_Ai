import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { ingestDocument } from '@/lib/ingest'

export const maxDuration = 60

type Row = { metadata: { source?: string; type?: string; page?: number } | null }

/** Liste des documents indexés, regroupés par source */
export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const rows: Row[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await ctx.admin.from('documents').select('metadata').range(from, from + 999)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    rows.push(...((data || []) as Row[]))
    if (!data || data.length < 1000) break
  }

  const map = new Map<string, { source: string; type: string; chunks: number; pages: Set<number> }>()
  for (const r of rows) {
    if ((r.metadata as { type?: string } | null)?.type === 'qa') continue // affichées dans « Réponses de la boutique »
    const source = r.metadata?.source || 'Sans nom'
    const entry = map.get(source) || { source, type: r.metadata?.type || '-', chunks: 0, pages: new Set<number>() }
    entry.chunks++
    if (r.metadata?.page) entry.pages.add(r.metadata.page)
    map.set(source, entry)
  }
  const documents = [...map.values()].map(d => ({ source: d.source, type: d.type, chunks: d.chunks, pages: d.pages.size }))
  return NextResponse.json({ documents })
}

/** Ajoute un document (PDF ou texte) : extraction, découpage, vectorisation, enregistrement */
export async function POST(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const form = await req.formData()
    const file = form.get('file') as File | null
    const source = String(form.get('source') || '').trim() || file?.name.replace(/\.[^.]+$/, '') || ''
    const replace = form.get('replace') === 'true'
    if (!file) return NextResponse.json({ error: 'Aucun fichier' }, { status: 400 })
    if (!/\.(pdf|txt|md)$/i.test(file.name)) {
      return NextResponse.json({ error: 'Formats acceptés : PDF, TXT, MD' }, { status: 400 })
    }
    if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: 'Fichier trop lourd (10 Mo max.)' }, { status: 400 })

    if (replace) await ctx.admin.from('documents').delete().eq('metadata->>source', source)

    const result = await ingestDocument(ctx.admin, { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }, source)
    return NextResponse.json({ source, ...result })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erreur serveur' }, { status: 500 })
  }
}

/** Supprime tous les fragments d'une source */
export async function DELETE(req: NextRequest) {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const source = req.nextUrl.searchParams.get('source')
  if (!source) return NextResponse.json({ error: 'Source manquante' }, { status: 400 })
  const { error, count } = await ctx.admin.from('documents').delete({ count: 'exact' }).eq('metadata->>source', source)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ deleted: count ?? 0 })
}
