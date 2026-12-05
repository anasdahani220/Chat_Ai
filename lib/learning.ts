import type { SupabaseClient } from '@supabase/supabase-js'
import { embedDocuments } from '@/lib/ai'

/**
 * Réponses validées par la boutique : chaque réponse ajoutée (question sans réponse)
 * ou corrigée (réponse jugée pas utile) est vectorisée et rangée dans `documents`
 * avec metadata.type = 'qa'. La recherche les remonte en priorité.
 */
export const QA_SOURCE = 'Réponses de la boutique'

export const qaContent = (question: string, answer: string) =>
  `Question d'un client : ${question.trim()}\nRéponse validée par la boutique : ${answer.trim()}`

/** (Ré)indexe une réponse validée : supprime l'ancienne version puis insère la nouvelle */
export async function indexAnswer(db: SupabaseClient, qa: { id: string; question: string; answer: string }) {
  await db.from('documents').delete().eq('metadata->>qa_id', qa.id)
  // La question seule est aussi indexée : une question posée autrement la retrouve mieux
  const contents = [qaContent(qa.question, qa.answer)]
  const [vector] = await embedDocuments(contents)
  const { error } = await db.from('documents').insert({
    content: contents[0],
    metadata: { source: QA_SOURCE, type: 'qa', page: 1, qa_id: qa.id },
    embedding: vector,
  })
  if (error) throw new Error(`Indexation impossible : ${error.message}`)
}

export async function unindexAnswer(db: SupabaseClient, id: string) {
  await db.from('documents').delete().eq('metadata->>qa_id', id)
}
