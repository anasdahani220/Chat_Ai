import { createHash } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'

/** Mode démo : limite les messages des visiteurs publics pour protéger la clé IA (DEMO_MODE=1). */
export const demoMode = () => process.env.DEMO_MODE === '1'

const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : d }
const maxPerVisitor = () => num(process.env.DEMO_MAX_MESSAGES, 6)
const maxPerIp = () => num(process.env.DEMO_MAX_PER_IP, maxPerVisitor() * 3) // par 24 h (IP partagées)
const dailyCap = () => num(process.env.DEMO_DAILY_CAP, 300)

export type DemoResult = { ok: true; remaining: number } | { ok: false; message: string }

const count = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
  const { count: c, error } = await q
  if (error) throw error
  return c ?? 0
}

/** Vérifie les quotas puis réserve un message. En cas d'erreur de base : on refuse (la clé IA reste protégée). */
export async function demoConsume(admin: SupabaseClient, visitorId: string, ip: string, lang: 'fr' | 'en' = 'fr'): Promise<DemoResult> {
  const en = lang === 'en'
  try {
    const ipHash = createHash('sha256').update(ip + (process.env.CREDENTIALS_KEY || process.env.SUPABASE_SECRET_KEY || '')).digest('hex').slice(0, 32)
    const day = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    const base = () => admin.from('demo_usage').select('id', { count: 'exact', head: true })
    const [byVisitor, byIp, today] = await Promise.all([
      count(base().eq('visitor_id', visitorId)),
      count(base().eq('ip_hash', ipHash).gt('created_at', day)),
      count(base().gt('created_at', day)),
    ])
    const max = maxPerVisitor()
    if (today >= dailyCap()) return { ok: false, message: en ? 'The demo has reached its daily limit. Come back tomorrow!' : 'La démo a atteint sa limite du jour. Revenez demain !' }
    if (byVisitor >= max || byIp >= maxPerIp()) return { ok: false, message: en ? `Demo limit reached (${max} messages). Thank you for trying it!` : `Limite de la démo atteinte (${max} messages). Merci d’avoir testé !` }
    const { error } = await admin.from('demo_usage').insert({ visitor_id: visitorId, ip_hash: ipHash })
    if (error) throw error
    return { ok: true, remaining: Math.max(0, max - byVisitor - 1) }
  } catch (e) {
    console.error('Demo quota error (step8_demo.sql exécuté ?):', e instanceof Error ? e.message : e)
    return { ok: false, message: en ? 'The demo is temporarily unavailable.' : 'La démo est momentanément indisponible.' }
  }
}
