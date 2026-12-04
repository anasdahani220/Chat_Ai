// Icônes proposées pour la bulle du widget (tracés inspirés de Lucide, licence ISC)
export type WidgetIconKey = 'logo' | 'chat' | 'sparkles' | 'headset' | 'bag' | 'help' | 'custom'
export type WidgetPosition = 'right' | 'left' | 'center'

const svg = (paths: string, color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`

const PATHS: Record<Exclude<WidgetIconKey, 'logo' | 'custom'>, string> = {
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4M22 5h-4"/>',
  headset: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
}

export const DEFAULT_WIDGET_LABEL = 'Besoin d’aide ? Discutons !'
export const MAX_CUSTOM_ICON = 300_000 // taille max de l'image (data URL)

export const WIDGET_ICONS: { key: Exclude<WidgetIconKey, 'custom'>; label: string }[] = [
  { key: 'logo', label: 'Logo' },
  { key: 'chat', label: 'Bulle' },
  { key: 'sparkles', label: 'IA' },
  { key: 'headset', label: 'Support' },
  { key: 'bag', label: 'Boutique' },
  { key: 'help', label: 'Aide' },
]

export const WIDGET_POSITIONS: { key: WidgetPosition; label: string }[] = [
  { key: 'left', label: 'Gauche' },
  { key: 'center', label: 'Centre' },
  { key: 'right', label: 'Droite' },
]

export function isWidgetIcon(v: unknown): v is WidgetIconKey {
  return v === 'custom' || (typeof v === 'string' && WIDGET_ICONS.some(i => i.key === v))
}
export function isWidgetPosition(v: unknown): v is WidgetPosition {
  return v === 'right' || v === 'left' || v === 'center'
}

/** Contenu HTML de la bulle : image du logo ou icône SVG */
export function isCustomIcon(v: unknown): v is string {
  return typeof v === 'string' && v.length <= MAX_CUSTOM_ICON && /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(v)
}

export function widgetIconHtml(key: WidgetIconKey, origin = '', color = '#D8CBB3', custom = ''): string {
  if (key === 'custom' && custom) return `<img src="${custom}" alt="" style="width:100%;height:100%;display:block;object-fit:cover;border-radius:50%">`
  if (key === 'logo' || key === 'custom') return `<img src="${origin}/logo.png" alt="" style="width:100%;height:100%;display:block;border-radius:50%">`
  return svg(PATHS[key], color)
}
