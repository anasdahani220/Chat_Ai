import { extractText } from 'unpdf'
import type { SupabaseClient } from '@supabase/supabase-js'
import { embedDocuments } from '@/lib/ai'

const CHUNK = 1000
const OVERLAP = 200

/** Découpe un texte en fragments de 1000 caractères avec 200 caractères de chevauchement */
export function chunkText(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  const out: string[] = []
  for (let i = 0; i < clean.length; i += CHUNK - OVERLAP) {
    const c = clean.slice(i, i + CHUNK)
    if (c.length > 50) out.push(c)
    if (i + CHUNK >= clean.length) break
  }
  return out
}

/** Extrait, découpe, vectorise et enregistre un document. Renvoie le nombre de pages et de fragments. */
export async function ingestDocument(
  supabase: SupabaseClient,
  file: { name: string; bytes: Uint8Array },
  source: string,
  type = 'faq',
) {
  const rows: { content: string; metadata: { source: string; type: string; page: number } }[] = []
  let pages = 1

  if (file.name.toLowerCase().endsWith('.pdf')) {
    const { text } = await extractText(file.bytes, { mergePages: false })
    pages = text.length
    text.forEach((pageText, i) => {
      for (const content of chunkText(pageText)) rows.push({ content, metadata: { source, type, page: i + 1 } })
    })
  } else {
    const text = new TextDecoder().decode(file.bytes)
    for (const content of chunkText(text)) rows.push({ content, metadata: { source, type, page: 1 } })
  }

  if (rows.length === 0) throw new Error("Aucun texte n'a pu être extrait du fichier (PDF scanné ?)")

  const vectors = await embedDocuments(rows.map(r => r.content))
  for (let i = 0; i < rows.length; i += 50) {
    const batch = rows.slice(i, i + 50).map((r, j) => ({ ...r, embedding: vectors[i + j] }))
    const { error } = await supabase.from('documents').insert(batch)
    if (error) throw new Error(`Insertion échouée : ${error.message}`)
  }
  return { pages, chunks: rows.length }
}
