import type { SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_SETTINGS, type Product, type ShopSettings } from '@/lib/prompt'

const STOP = new Set(['pour', 'avec', 'dans', 'quel', 'quelle', 'quels', 'quelles', 'combien', 'prix', 'vous', 'est', 'les', 'des', 'une', 'dyal', 'wach', 'kayn', 'chhal', 'ch7al', 'taman'])
const CATALOGUE_WORDS = /\b(produits?|catalogue|articles?|prix|tarifs?|stock|dispo(nible)?s?|couleurs?|tailles?|pointures?|taman|tamane|ch7al|chhal|bch7al|sel3a|slo3)\b/i

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Paramètres de la boutique (valeurs par défaut si la table n'existe pas encore) */
export async function loadSettings(supabase: SupabaseClient): Promise<ShopSettings> {
  const { data } = await supabase.from('shop_settings').select('*').eq('id', 1).maybeSingle()
  return { ...DEFAULT_SETTINGS, ...(data || {}) }
}

/**
 * Produits utiles pour la question : références citées (NV-201), mots du nom du produit,
 * ou tout le catalogue (50 produits max.) si la question porte sur les produits ou les prix.
 */
export async function findProducts(supabase: SupabaseClient, question: string, conversation = ''): Promise<Product[]> {
  const { data } = await supabase.from('products').select('ref, name, price, colors, sizes, description, in_stock').order('ref')
  const products = (data || []) as Product[]
  if (!products.length) return []

  const q = normalize(question)
  // Références citées dans la question ou plus haut dans la conversation (les mots-clés restent ceux de la question)
  const refs = new Set([...`${conversation}\n${question}`.matchAll(/\bNV-?(\d+)\b/gi)].map(m => `NV-${m[1]}`))
  const words = q.split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP.has(w))

  const matched = products.filter(p =>
    refs.has(p.ref.toUpperCase()) ||
    words.some(w => normalize(p.name).includes(w)) ||
    words.some(w => normalize(p.colors).split(/[^a-z]+/).includes(w)))
  if (matched.length) return matched.slice(0, 15)
  if (CATALOGUE_WORDS.test(question) && products.length <= 50) return products
  return []
}
