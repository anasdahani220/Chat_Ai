import type { SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_WIDGET_LABEL, isWidgetIcon, isWidgetPosition, type WidgetIconKey, type WidgetPosition } from '@/lib/widget-icons'

export type WidgetConfig = {
  shop_name: string
  welcome_message: string
  widget_enabled: boolean
  widget_allowed_domains: string
  widget_icon: WidgetIconKey
  widget_position: WidgetPosition
  widget_label: string
  widget_custom_icon: string
}

export async function loadWidgetConfig(admin: SupabaseClient): Promise<WidgetConfig> {
  const { data } = await admin.from('shop_settings')
    .select('*').eq('id', 1).maybeSingle()
  return {
    shop_name: data?.shop_name ?? 'Nova Store',
    welcome_message: data?.welcome_message ?? 'Comment puis-je vous aider ?',
    widget_enabled: data?.widget_enabled ?? true,
    widget_allowed_domains: data?.widget_allowed_domains ?? '',
    widget_icon: isWidgetIcon(data?.widget_icon) ? data.widget_icon : 'logo',
    widget_position: isWidgetPosition(data?.widget_position) ? data.widget_position : 'right',
    widget_label: data?.widget_label ?? DEFAULT_WIDGET_LABEL,
    widget_custom_icon: data?.widget_custom_icon ?? '',
  }
}

/** Vrai si la page qui affiche le widget appartient à un domaine autorisé (liste vide = tous) */
export function isAllowedPage(pageUrl: string | undefined, allowed: string): boolean {
  const domains = allowed.split(/[\s,]+/).map(d => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')).filter(Boolean)
  if (!domains.length) return true
  try {
    const host = new URL(pageUrl || '').hostname.toLowerCase()
    return host === 'localhost' || domains.some(d => host === d || host.endsWith(`.${d}`))
  } catch {
    return false
  }
}

// Limite simple en mémoire : 20 questions par visiteur toutes les 10 minutes (par instance du serveur)
const hits = new Map<string, number[]>()
export function rateLimited(key: string, max = 20, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now()
  const list = (hits.get(key) || []).filter(t => now - t < windowMs)
  list.push(now)
  hits.set(key, list)
  if (hits.size > 5000) hits.clear()
  return list.length > max
}
