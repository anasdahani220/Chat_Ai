/**
 * Catalogue des transporteurs (utilisable côté client) : nom, champs de connexion, fonctions prises en charge.
 * Ajouter un transporteur = une entrée ici + un adaptateur dans lib/carriers/server.ts.
 */
import { OZON_CITIES } from '@/lib/ozon-cities'
import { AMEEX_CITIES } from '@/lib/ameex-cities'

export type CarrierField = { key: string; label: string; secret?: boolean; placeholder?: string; optional?: boolean; hint?: string }
export type CarrierInfo = {
  id: string
  name: string
  site: string
  /** Logo (sans fond) dans public/carriers */
  logo?: string
  status: 'available' | 'soon'
  fields: CarrierField[]
  help?: string                      // où trouver les identifiants
  features: { tracking: boolean; labels: boolean }
  /** 'static' : liste intégrée à l'app ; 'api' : chargée depuis le compte du transporteur */
  cities: 'static' | 'api'
}

export const CARRIERS: CarrierInfo[] = [
  {
    id: 'ozon', name: 'Ozon Express', site: 'ozonexpress.ma', logo: '/carriers/ozon.png', status: 'available',
    fields: [
      { key: 'customerId', label: 'Identifiant client (Customer ID)', placeholder: 'Ex. 12345' },
      { key: 'apiKey', label: 'Clé API', secret: true, placeholder: 'Clé de votre compte Ozon' },
    ],
    help: 'Ozon › Paramètres › Mon compte.',
    features: { tracking: true, labels: true },
    cities: 'static',
  },
  {
    id: 'sendit', name: 'Sendit', site: 'sendit.ma', logo: '/carriers/sendit.png', status: 'available',
    fields: [
      { key: 'publicKey', label: 'Clé publique (public key)', placeholder: 'Clé publique Sendit' },
      { key: 'secretKey', label: 'Clé secrète (secret key)', secret: true, placeholder: 'Clé secrète Sendit' },
      { key: 'pickupDistrictId', label: 'Ville de ramassage', optional: true, placeholder: 'Ex. Agadir ou 54', hint: 'Ville où Sendit récupère vos colis : nom ou ID. Obligatoire si votre compte en a plusieurs.' },
    ],
    help: 'Sendit › Modifier profil › Intégration API › Générer un accès développeur.',
    features: { tracking: true, labels: true },
    cities: 'api',
  },
  {
    id: 'ameex', name: 'Ameex', site: 'ameex.app', logo: '/carriers/ameex.png', status: 'available',
    fields: [
      { key: 'apiId', label: 'API ID', placeholder: 'Ex. 1234' },
      { key: 'apiKey', label: 'API Key', secret: true, placeholder: 'Clé API Ameex' },
    ],
    help: 'Ameex › Développeur / API.',
    features: { tracking: true, labels: true },
    cities: 'static',
  },
  { id: 'forcelog', name: 'ForceLog', site: 'forcelog.ma', status: 'soon', fields: [], features: { tracking: true, labels: false }, cities: 'api' },
  { id: 'cathedis', name: 'Cathedis', site: 'cathedis.delivery', status: 'soon', fields: [], features: { tracking: true, labels: true }, cities: 'api' },
  {
    id: 'digylog', name: 'Digylog', site: 'digylog.com', logo: '/carriers/digylog.png', status: 'available',
    fields: [
      { key: 'token', label: 'Jeton API (token)', secret: true, placeholder: 'Jeton Digylog' },
      { key: 'store', label: 'Magasin (nom ou ID)', placeholder: 'Ex. NovaStore', hint: 'Le nom de votre magasin dans Digylog.' },
      { key: 'network', label: 'Réseau de livraison (ID, facultatif)', optional: true, placeholder: 'Ex. 1', hint: 'Laissez vide pour utiliser le premier réseau de votre compte.' },
    ],
    help: 'Digylog › Paramétrage › API.',
    features: { tracking: true, labels: true },
    cities: 'api',
  },
]

export const carrierInfo = (id: string) => CARRIERS.find(c => c.id === id)
export const carrierName = (id: string) => carrierInfo(id)?.name ?? id

/** Villes du transporteur : [identifiant, nom] (chaque transporteur a sa propre liste) */
export function carrierCities(id: string): [string, string][] {
  if (id === 'ozon') return OZON_CITIES.map(([i, n]) => [String(i), n])
  if (id === 'ameex') return AMEEX_CITIES
  return []
}
