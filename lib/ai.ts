// Fournisseur d'IA configurable :
// - AI_PROVIDER=gemini (gratuit) ou openai : embeddings (base de connaissances) et transcription des vocaux
// - CHAT_PROVIDER=anthropic | gemini | openai : modèle qui répond aux clients (par défaut = AI_PROVIDER)
//   Claude n'a pas d'embeddings : les documents restent indexés avec AI_PROVIDER, inutile de les réimporter.
import { openai } from '@ai-sdk/openai'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createAnthropic, type AnthropicLanguageModelOptions } from '@ai-sdk/anthropic'

export const AI_PROVIDER = (process.env.AI_PROVIDER || 'openai').toLowerCase() === 'gemini' ? 'gemini' : 'openai'

// La colonne documents.embedding est en vector(1536) : les deux fournisseurs produisent 1536 dimensions
export const EMBEDDING_DIMENSIONS = 1536
const GEMINI_EMBEDDING_MODEL = 'gemini-embedding-001'
const GEMINI_CHAT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta'

function geminiKey(): string {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error('GEMINI_API_KEY is not configured on the server')
  return key
}

const CHAT_PROVIDERS = ['anthropic', 'gemini', 'openai'] as const
export const CHAT_PROVIDER: (typeof CHAT_PROVIDERS)[number] =
  CHAT_PROVIDERS.find(p => p === (process.env.CHAT_PROVIDER || '').toLowerCase()) ?? AI_PROVIDER

// Claude Haiku 5.5 par défaut (rapide, peu coûteux) ; ANTHROPIC_MODEL=claude-opus-5-5 pour des réponses plus soignées
const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5'
// Effort (réflexion) : low = plus rapide et moins cher (défaut), medium, high = plus soigné
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
const ANTHROPIC_EFFORT = EFFORTS.find(e => e === process.env.ANTHROPIC_EFFORT) ?? 'low'
// Repli côté serveur après un blocage de sécurité : seulement Opus 5 / 5.5, Sonnet 5.5, Fable et Mythos (pas Haiku)
const SUPPORTS_FALLBACK = /claude-(opus-5|sonnet-5-5|fable|mythos)/.test(ANTHROPIC_MODEL)

function anthropicKey(): string {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) throw new Error('ANTHROPIC_API_KEY is not configured on the server')
  return key
}

/** Options propres au fournisseur, à passer à streamText / generateText */
export function chatOptions() {
  if (CHAT_PROVIDER !== 'anthropic') return {}
  return {
    // Assez pour la réflexion + une réponse de chat ; évite 128K sur la requête non diffusée du webhook WhatsApp
    maxOutputTokens: 16000,
    providerOptions: {
      anthropic: {
        effort: ANTHROPIC_EFFORT,
        // Si un filtre de sécurité bloque une réponse, l'API la refait sur le modèle de secours recommandé
        ...(SUPPORTS_FALLBACK ? { fallbacks: 'default' as const } : {}),
      } satisfies AnthropicLanguageModelOptions,
    },
  }
}

export function chatModel() {
  if (CHAT_PROVIDER === 'anthropic') {
    return createAnthropic({ apiKey: anthropicKey() })(ANTHROPIC_MODEL)
  }
  if (CHAT_PROVIDER === 'gemini') {
    return createGoogleGenerativeAI({ apiKey: geminiKey() })(GEMINI_CHAT_MODEL)
  }
  return openai('gpt-4o-mini')
}

/** Vectorise une question (recherche) */
export async function embedQuery(text: string): Promise<number[]> {
  if (AI_PROVIDER === 'gemini') {
    const res = await fetch(`${GEMINI_BASE}/models/${GEMINI_EMBEDDING_MODEL}:embedContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
      body: JSON.stringify({
        content: { parts: [{ text }] },
        taskType: 'RETRIEVAL_QUERY',
        outputDimensionality: EMBEDDING_DIMENSIONS,
      }),
    })
    if (!res.ok) throw new Error(`Gemini embeddings failed (${res.status}): ${await res.text()}`)
    const data = await res.json()
    const values = data.embedding?.values
    if (!values) throw new Error('No embedding returned from Gemini')
    return values
  }

  const res = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: 'text-embedding-3-small', input: text }),
  })
  if (!res.ok) throw new Error(`OpenAI embeddings failed (${res.status}): ${await res.text()}`)
  const data = await res.json()
  const values = data.data?.[0]?.embedding
  if (!values) throw new Error('No embedding returned from OpenAI')
  return values
}

/** Vectorise des fragments de documents (indexation), par lots */
export async function embedDocuments(texts: string[]): Promise<number[][]> {
  const out: number[][] = []
  if (AI_PROVIDER === 'gemini') {
    for (let i = 0; i < texts.length; i += 100) {
      const batch = texts.slice(i, i + 100)
      const res = await fetch(`${GEMINI_BASE}/models/${GEMINI_EMBEDDING_MODEL}:batchEmbedContents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
        body: JSON.stringify({
          requests: batch.map(text => ({
            model: `models/${GEMINI_EMBEDDING_MODEL}`,
            content: { parts: [{ text }] },
            taskType: 'RETRIEVAL_DOCUMENT',
            outputDimensionality: EMBEDDING_DIMENSIONS,
          })),
        }),
      })
      if (!res.ok) throw new Error(`Gemini embeddings failed (${res.status}): ${await res.text()}`)
      const data = await res.json()
      out.push(...data.embeddings.map((e: { values: number[] }) => e.values))
    }
    return out
  }
  for (let i = 0; i < texts.length; i += 100) {
    const res = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'text-embedding-3-small', input: texts.slice(i, i + 100) }),
    })
    if (!res.ok) throw new Error(`OpenAI embeddings failed (${res.status}): ${await res.text()}`)
    out.push(...(await res.json()).data.map((d: { embedding: number[] }) => d.embedding))
  }
  return out
}

/** Transcrit un fichier audio en texte (français, arabe ou darija) */
export async function transcribeAudio(audio: File): Promise<string> {
  if (AI_PROVIDER === 'gemini') {
    const buf = new Uint8Array(await audio.arrayBuffer())
    let bin = ''
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
    const bytes = btoa(bin)
    const res = await fetch(`${GEMINI_BASE}/models/${GEMINI_CHAT_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: "Transcris exactement ce message vocal, dans la langue parlée (français, arabe ou darija marocaine). Réponds uniquement avec la transcription, sans commentaire." },
            { inline_data: { mime_type: (audio.type || 'audio/webm').split(';')[0], data: bytes } },
          ],
        }],
      }),
    })
    if (!res.ok) throw new Error(`Gemini transcription ${res.status}: ${await res.text()}`)
    const data = await res.json()
    return (data.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('').trim()
  }

  if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not configured on the server')
  const form = new FormData()
  form.append('file', audio, audio.name || 'recording.webm')
  form.append('model', 'whisper-1')
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` },
    body: form,
  })
  if (!res.ok) throw new Error(`Whisper ${res.status}: ${await res.text()}`)
  return (await res.json()).text
}
