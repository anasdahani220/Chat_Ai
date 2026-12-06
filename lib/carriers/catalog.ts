/**
 * Catalogue des transporteurs (utilisable côté client) : nom, champs de connexion, fonctions prises en charge.
 * Ajouter un transporteur = une entrée ici + un adaptateur dans lib/carriers/server.ts.
 */
import { OZON_CITIES } from '@/lib/ozon-cities'

export type CarrierField = { key: string; label: string; secret?: boolean; placeholder?: string }
export type CarrierInfo = {
  id: string
  name: string
  site: string
  status: 'available' | 'soon'
  fields: CarrierField[]
  help?: string                      // où trouver les identifiants
  features: { tracking: boolean; labels: boolean }
}

export const CARRIERS: CarrierInfo[] = [
  {
    id: 'ozon', name: 'Ozon Express', site: 'ozonexpress.ma', status: 'available',
    fields: [
      { key: 'customerId', label: 'Identifiant client (Customer ID)', placeholder: 'Ex. 12345' },
      { key: 'apiKey', label: 'Clé API', secret: true, placeholder: 'Clé de votre compte Ozon' },
    ],
    help: 'Ozon › Paramètres › Mon compte.',
    features: { tracking: true, labels: true },
  },
  { id: 'sendit', name: 'Sendit', site: 'sendit.ma', status: 'soon', fields: [], features: { tracking: true, labels: true } },
  { id: 'ameex', name: 'Ameex', site: 'ameex.ma', status: 'soon', fields: [], features: { tracking: true, labels: true } },
  { id: 'forcelog', name: 'ForceLog', site: 'forcelog.ma', status: 'soon', fields: [], features: { tracking: true, labels: false } },
  { id: 'cathedis', name: 'Cathedis', site: 'cathedis.delivery', status: 'soon', fields: [], features: { tracking: true, labels: true } },
  { id: 'digylog', name: 'Digylog', site: 'digylog.com', status: 'soon', fields: [], features: { tracking: true, labels: true } },
]

export const carrierInfo = (id: string) => CARRIERS.find(c => c.id === id)
export const carrierName = (id: string) => carrierInfo(id)?.name ?? id

/** Villes du transporteur : [identifiant, nom] (chaque transporteur a sa propre liste) */
export function carrierCities(id: string): [string, string][] {
  if (id === 'ozon') return OZON_CITIES.map(([i, n]) => [String(i), n])
  return []
}
