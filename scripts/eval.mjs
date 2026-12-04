// Évaluation automatique de l'assistant : node scripts/eval.mjs
// Pour chaque question de scripts/eval-questions.json, mesure :
//  - la récupération : la bonne information est-elle dans les passages retrouvés ?
//  - la réponse : contient-elle les valeurs attendues ? / refuse-t-elle les questions hors sujet ?
//  - la langue : répond-elle en darija quand la question est en darija ?
import { readFile, writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { buildSystemPrompt } from '../lib/prompt.ts'
dotenv.config({ path: '.env.local' })

const PROVIDER = (process.env.AI_PROVIDER || 'openai').toLowerCase()
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
const DELAY_MS = PROVIDER === 'gemini' ? 4500 : 300 // respecte les limites du plan gratuit Gemini
const REFUSAL = /je n'ai pas cette information|ma3ndich|makaynach|ماعنديش/i
const DARIJA_REPLY = /\b(dyal|howa|hiya|kayn|wakha|ila|bach|ghadi|3la|mn|f)\b|[a-z][379][a-z]/i

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY)
const sleep = ms => new Promise(r => setTimeout(r, ms))
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ')

async function embed(text) {
  if (PROVIDER === 'gemini') {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ content: { parts: [{ text }] }, taskType: 'RETRIEVAL_QUERY', outputDimensionality: 1536 }),
    })
    if (!r.ok) throw new Error(await r.text())
    return (await r.json()).embedding.values
  }
  const r = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'text-embedding-3-small', input: text }),
  })
  if (!r.ok) throw new Error(await r.text())
  return (await r.json()).data[0].embedding
}

async function retrieve(question) {
  const { data: semantic, error } = await supabase.rpc('match_documents', {
    query_embedding: await embed(question), match_count: 5, filter: {},
  })
  if (error) throw new Error(error.message)
  const refs = [...new Set([...question.matchAll(/\bNV-(\d+)\b/gi)].map(m => m[1]))]
  let keyword = []
  if (refs.length) {
    const { data } = await supabase.from('documents').select('content')
      .or(refs.map(n => `content.ilike.%NV-${n}%`).join(',')).limit(8)
    keyword = data || []
  }
  const seen = new Set()
  return [...keyword, ...(semantic || [])].filter(d => !seen.has(d.content) && seen.add(d.content))
    .map(d => d.content).join('\n\n---\n\n')
}

async function answer(question, context) {
  const system = buildSystemPrompt(context, question)
  if (PROVIDER === 'gemini') {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: question }] }],
      }),
    })
    if (!r.ok) throw new Error(await r.text())
    return ((await r.json()).candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('')
  }
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'system', content: system }, { role: 'user', content: question }] }),
  })
  if (!r.ok) throw new Error(await r.text())
  return (await r.json()).choices[0].message.content
}

const cases = JSON.parse(await readFile('scripts/eval-questions.json', 'utf8'))
const results = []

// Réessaie en cas de surcharge temporaire du modèle (503) ou de limite de requêtes (429)
async function withRetry(fn, tries = 4) {
  for (let i = 0; ; i++) {
    try { return await fn() } catch (e) {
      const msg = String(e.message || e)
      if (i >= tries - 1 || !/"code": (503|429)|UNAVAILABLE|RESOURCE_EXHAUSTED/.test(msg)) throw e
      const wait = 5000 * (i + 1)
      console.log(`    … modèle surchargé, nouvel essai dans ${wait / 1000} s`)
      await sleep(wait)
    }
  }
}
console.log(`Évaluation de ${cases.length} questions (fournisseur : ${PROVIDER})\n`)

for (const [i, c] of cases.entries()) {
  try {
    const context = await withRetry(() => retrieve(c.question))
    const reply = await withRetry(() => answer(c.question, context))
    const r = { question: c.question, reply: reply.trim() }
    if (c.refusal) {
      r.answerOk = REFUSAL.test(reply)
    } else {
      r.retrievalOk = c.expected.every(e => norm(context).includes(norm(e)))
      r.answerOk = c.expected.every(e => norm(reply).includes(norm(e)))
    }
    // Darija : mots darija présents et peu de mots outils français (les mots comme « livraison » sont admis)
    if (c.darija) r.languageOk = DARIJA_REPLY.test(reply) && (reply.match(/\b(le|les|est|pour|vous|nous|avec|dans|une)\b/gi) || []).length <= 2
    results.push(r)
    const marks = [
      r.retrievalOk === undefined ? '' : `récup ${r.retrievalOk ? '✅' : '❌'}`,
      `réponse ${r.answerOk ? '✅' : '❌'}`,
      r.languageOk === undefined ? '' : `darija ${r.languageOk ? '✅' : '❌'}`,
    ].filter(Boolean).join(' · ')
    console.log(`${String(i + 1).padStart(2)}. ${c.question}\n    ${marks}\n    → ${r.reply.replace(/\s+/g, ' ').slice(0, 140)}\n`)
  } catch (e) {
    results.push({ question: c.question, error: String(e.message || e).slice(0, 300) })
    console.log(`${String(i + 1).padStart(2)}. ${c.question}\n    ⚠️ erreur : ${String(e.message || e).slice(0, 160)}\n`)
  }
  await sleep(DELAY_MS)
}

const pct = (arr, key) => {
  const v = arr.filter(r => r[key] !== undefined)
  return v.length ? `${v.filter(r => r[key]).length}/${v.length} (${Math.round(100 * v.filter(r => r[key]).length / v.length)} %)` : '-'
}
const normal = results.filter((r, i) => !cases[i].refusal)
const refusals = results.filter((r, i) => cases[i].refusal)
console.log('──────── Résultats ────────')
console.log(`Récupération correcte : ${pct(normal, 'retrievalOk')}`)
console.log(`Réponses correctes    : ${pct(normal, 'answerOk')}`)
console.log(`Refus justifiés       : ${pct(refusals, 'answerOk')}`)
console.log(`Réponses en darija    : ${pct(results, 'languageOk')}`)
console.log(`Erreurs               : ${results.filter(r => r.error).length}`)

await writeFile('scripts/eval-results.json', JSON.stringify({ date: new Date().toISOString(), provider: PROVIDER, results }, null, 2))
console.log('\nDétail enregistré dans scripts/eval-results.json')
