import type { SupabaseClient } from '@supabase/supabase-js'
import { embedQuery } from '@/lib/ai'
import { formatCatalogue } from '@/lib/prompt'
import { findProducts, loadSettings } from '@/lib/catalogue'
import type { Source } from '@/lib/types'

type RetrievedDoc = {
  content: string
  metadata?: { source?: string; page?: number; loc?: { pageNumber?: number } } | null
  similarity?: number
}

/**
 * Pipeline de récupération partagé (chat et widget) :
 * recherche sémantique + références produits + catalogue à jour + paramètres de la boutique.
 */
export type Turn = { role: string; content: string }

export async function retrieveContext(supabase: SupabaseClient, message: string, previous: Turn[] = []) {
  // Messages courts (« oui », « noir, quantité 1 ») : sans la conversation, le produit est perdu.
  // On garde donc les références citées dans les derniers échanges et on complète la recherche sémantique.
  const recent = previous.slice(-4)
  const conversation = recent.map(t => t.content).join('\n')
  const lastUser = recent.filter(t => t.role === 'user').slice(-2).map(t => t.content).join(' ')
  // 1. Vectorisation de la question (OpenAI ou Gemini selon AI_PROVIDER)
  const embedding = await embedQuery(message.length >= 40 || !lastUser ? message : `${lastUser} ${message}`)

  // 2a. Recherche sémantique
  const { data: semanticDocs, error: rpcError } = await supabase.rpc('match_documents', {
    query_embedding: embedding,
    match_count: 5,
    filter: {},
  })
  if (rpcError) throw new Error(`match_documents RPC failed: ${rpcError.message}`)

  // 2b. Recherche par mot-clé : références produits (ex. NV-201), mal distinguées par les embeddings
  const refs = [...new Set(Array.from(`${conversation}\n${message}`.matchAll(/\bNV-(\d+)\b/gi)).map(m => m[1]))]
  let keywordDocs: RetrievedDoc[] = []
  if (refs.length > 0) {
    const { data: kw } = await supabase
      .from('documents')
      .select('content, metadata')
      .or(refs.map(n => `content.ilike.%NV-${n}%`).join(','))
      .limit(8)
    keywordDocs = kw || []
  }

  // 2c. Réponses validées par la boutique (apprentissage) : cherchées à part pour ne pas être noyées
  const { data: qaDocs } = await supabase.rpc('match_documents', { query_embedding: embedding, match_count: 2, filter: { type: 'qa' } })
  const learned = ((qaDocs as RetrievedDoc[]) || []).filter(d => (d.similarity ?? 1) >= 0.6)

  const seen = new Set<string>()
  const allDocs: RetrievedDoc[] = [...learned, ...keywordDocs, ...((semanticDocs as RetrievedDoc[]) || [])].filter(d => {
    if (seen.has(d.content)) return false
    seen.add(d.content)
    return true
  })

  // 3. Catalogue à jour et paramètres de la boutique
  const [products, settings] = await Promise.all([findProducts(supabase, message, conversation), loadSettings(supabase)])
  const isQa = (d: RetrievedDoc) => (d.metadata as { type?: string } | null)?.type === 'qa'
  const qaBlock = allDocs.filter(isQa).map(d => d.content).join('\n\n')
  const context = [
    qaBlock && `RÉPONSES VALIDÉES PAR LA BOUTIQUE (prioritaires : si la question du client correspond, réponds avec ce contenu, reformulé dans sa langue) :\n${qaBlock}`,
    formatCatalogue(products),
    ...allDocs.filter(d => !isQa(d)).map(d => d.content),
  ].filter(Boolean).join('\n\n---\n\n')

  // 4. Sources affichées sous la réponse, une par page
  const keys = new Set<string>()
  const sources: Source[] = allDocs
    .map(d => ({
      source: d.metadata?.source ?? 'Base de connaissances',
      page: d.metadata?.page ?? d.metadata?.loc?.pageNumber ?? null,
      excerpt: String(d.content).replace(/\s+/g, ' ').trim().slice(0, 240),
      score: typeof d.similarity === 'number' ? Math.round(d.similarity * 100) / 100 : null,
    }))
    .filter(s => {
      const key = `${s.source}|${s.page}`
      if (keys.has(key)) return false
      keys.add(key)
      return true
    })
    .slice(0, 4)
  if (products.length) {
    sources.unshift({
      source: 'Catalogue',
      page: null,
      excerpt: products.slice(0, 4).map(p => `${p.ref} ${p.name} : ${Number(p.price)} DH`).join(' · '),
      score: null,
    })
  }

  return { context, sources, settings }
}
