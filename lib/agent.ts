import type { SupabaseClient } from '@supabase/supabase-js'
import { tool } from 'ai'
import { z } from 'zod'
import { ORDER_STATUS } from '@/lib/orders'
import { sendOrderConfirmation } from '@/lib/whatsapp'
import { getCarrier } from '@/lib/carriers/server'
import { carrierName } from '@/lib/carriers/catalog'

/**
 * Agent de la boutique : outils que le modèle peut appeler pendant la conversation
 * (suivi de commande, création de commande, confirmation et annulation en paiement à la livraison).
 */

const FREE_SHIPPING_FROM = 400
const ZONE_30 = ['rabat', 'mohammedia', 'marrakech', 'tanger', 'fes', 'agadir']

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()

/** Frais de livraison selon la grille de la FAQ (gratuit dès 400 DH) */
export function shippingFee(city: string, subtotal: number): number {
  if (subtotal >= FREE_SHIPPING_FROM) return 0
  const c = plain(city)
  if (c.includes('casa')) return 20
  if (ZONE_30.some(z => c.includes(z))) return 30
  return 35
}

/** Numéro marocain normalisé au format 2126XXXXXXXX (ou null s'il est invalide) */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/[^\d]/g, '').replace(/^00/, '')
  const local = d.startsWith('212') ? d.slice(3) : d.startsWith('0') ? d.slice(1) : d
  return /^[5-7]\d{8}$/.test(local) ? `212${local}` : null
}

const orderNumber = (s: string) => s.trim().toUpperCase().replace(/\s+/g, '').replace(/^(CMD-?|NVCMD-?)/, 'NV-CMD-')

type OrderRow = {
  carrier?: string; number: string; status: string; total: number; shipping: number; city: string; tracking_number: string
  created_at: string; items: { ref: string; name: string; qty: number; color?: string; size?: string }[]
}

const summary = (o: OrderRow) => ({
  numero: o.number,
  statut: ORDER_STATUS[o.status] ?? o.status,
  date: new Date(o.created_at).toLocaleDateString('fr-FR'),
  articles: o.items.map(i => `${i.qty} × ${i.name} (${i.ref})${i.color ? `, ${i.color}` : ''}${i.size ? `, taille ${i.size}` : ''}`),
  total_dh: Number(o.total),
  livraison_dh: Number(o.shipping),
  ville: o.city,
  numero_suivi: o.tracking_number || null,
  transporteur: o.tracking_number ? carrierName(o.carrier || 'ozon') : null,
})

const COLS_OLD = 'number, status, total, shipping, city, tracking_number, created_at, items'
const COLS = 'number, status, total, shipping, city, tracking_number, created_at, items, carrier'

/** Démo publique : numéro fictif imposé au visiteur, commandes « demo » uniquement, aucun envoi WhatsApp ni transporteur */
export type DemoCtx = {
  phone: string
  onOrder?: (o: { number: string; customer_name: string; city: string; address: string; total: number; shipping: number; items: { name: string; qty: number; color?: string; size?: string }[] }) => void
}

/**
 * `sender` : numéro vérifié par WhatsApp (expéditeur du message). Il remplace tout numéro fourni par le modèle,
 * pour qu'un client ne puisse ni voir ni modifier les commandes d'un autre.
 * Widget public (visiteur anonyme) : suivi limité (téléphone ET n° de commande), ni confirmation ni annulation.
 */
export function agentTools(admin: SupabaseClient, source: 'chat' | 'widget' | 'whatsapp' | 'demo', demo?: DemoCtx, sender?: string) {
  const anonymous = source === 'widget'
  const owner = demo ? demo.phone : sender ? normalizePhone(sender) ?? sender.replace(/\D/g, '') : null
  const tools = {
    suivre_commande: tool({
      description: "Donne l'état d'une commande. Demande au client son numéro de téléphone (et son numéro de commande s'il l'a).",
      inputSchema: z.object({
        telephone: z.string().describe('Numéro de téléphone du client, ex. 0612345678'),
        numero_commande: z.string().optional().describe('Ex. NV-CMD-10003'),
      }),
      execute: async ({ telephone, numero_commande }) => {
        const phone = owner ?? normalizePhone(telephone)
        if (!phone) return { erreur: 'Numéro de téléphone invalide. Format attendu : 06XXXXXXXX ou 07XXXXXXXX.' }
        if (anonymous && !numero_commande) return { erreur: 'Demandez aussi le numéro de commande (ex. NV-CMD-10003), indiqué dans le message de confirmation.' }
        let q = admin.from('orders').select(COLS).eq('phone', phone).order('created_at', { ascending: false }).limit(3)
        if (demo) q = q.eq('source', 'demo')
        if (numero_commande) q = q.eq('number', orderNumber(numero_commande))
        let { data, error } = await q
        if (error) { // colonne « carrier » absente (step6 pas exécuté)
          let q2 = admin.from('orders').select(COLS_OLD).eq('phone', phone).order('created_at', { ascending: false }).limit(3)
          if (demo) q2 = q2.eq('source', 'demo')
          if (numero_commande) q2 = q2.eq('number', orderNumber(numero_commande))
          ;({ data, error } = await q2 as unknown as { data: typeof data; error: typeof error })
        }
        if (error) return { erreur: 'Service des commandes indisponible.' }
        if (!data?.length) return { erreur: 'Aucune commande trouvée pour ces informations.' }
        const commandes = await Promise.all((data as unknown as OrderRow[]).map(async o => {
          const base = summary(o)
          // Suivi en direct chez le transporteur quand le colis est expédié
          if (!demo && o.tracking_number && o.status === 'expediee') {
            const c = await getCarrier(admin, o.carrier || 'ozon')
            if (c.ok) {
              const t = await c.adapter.track(c.creds, o.tracking_number)
              if (t.ok) return { ...base, suivi_transporteur: t.data }
            }
          }
          return base
        }))
        // Sur le site, le visiteur n'est pas identifié : on ne renvoie que l'état du colis (ni articles, ni ville, ni montants)
        if (anonymous) return { commandes: commandes.map(c => ({ numero: c.numero, statut: c.statut, date: c.date, numero_suivi: c.numero_suivi, transporteur: c.transporteur })) }
        return { commandes }
      },
    }),

    creer_commande: tool({
      description:
        "Enregistre une commande en paiement à la livraison. À appeler UNIQUEMENT après avoir récapitulé la commande (articles, quantités, couleur/taille, nom, téléphone, ville, adresse, total avec livraison) et reçu un « oui » explicite du client.",
      inputSchema: z.object({
        nom: z.string().min(2),
        telephone: z.string(),
        ville: z.string().min(2),
        adresse: z.string().min(4),
        articles: z.array(z.object({
          ref: z.string().describe('Référence produit, ex. NV-101'),
          quantite: z.number().int().min(1).max(10),
          couleur: z.string().optional(),
          taille: z.string().optional(),
        })).min(1).max(10),
        confirme_par_client: z.literal(true).describe('true seulement si le client a validé le récapitulatif'),
      }),
      execute: async ({ nom, telephone, ville, adresse, articles }) => {
        const phone = owner ?? normalizePhone(telephone)
        if (!phone) return { erreur: 'Numéro de téléphone invalide. Format attendu : 06XXXXXXXX ou 07XXXXXXXX.' }
        const refs = [...new Set(articles.map(a => a.ref.trim().toUpperCase()))]
        const { data: products } = await admin.from('products').select('ref, name, price, colors, sizes, in_stock').in('ref', refs)
        const items = []
        for (const a of articles) {
          const p = products?.find(x => x.ref === a.ref.trim().toUpperCase())
          if (!p) return { erreur: `Référence inconnue : ${a.ref}.` }
          if (!p.in_stock) return { erreur: `${p.name} (${p.ref}) est en rupture de stock.` }
          if (p.colors && !a.couleur) return { erreur: `Couleur manquante pour ${p.name}. Choix : ${p.colors}.` }
          if (p.sizes && !a.taille) return { erreur: `Taille manquante pour ${p.name}. Choix : ${p.sizes}.` }
          items.push({ ref: p.ref, name: p.name, qty: a.quantite, price: Number(p.price), color: a.couleur ?? '', size: a.taille ?? '' })
        }
        const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0)
        const shipping = shippingFee(ville, subtotal)
        const { data, error } = await admin.from('orders').insert({
          customer_name: nom.trim(), phone, city: ville.trim(), address: adresse.trim(),
          items, subtotal, shipping, total: subtotal + shipping, source,
        }).select('number, total, shipping').single()
        if (error || !data) return { erreur: "La commande n'a pas pu être enregistrée." }
        const confirmation = { number: data.number, customer_name: nom.trim(), city: ville.trim(), address: adresse.trim(), total: Number(data.total), shipping: Number(data.shipping), items }
        if (demo) {
          // Démo : jamais d'envoi réel ; la page affiche elle-même le message avec ses boutons
          await admin.from('orders').update({ whatsapp_sent_at: new Date().toISOString() }).eq('number', data.number)
          demo.onOrder?.(confirmation)
          return {
            ok: true, numero: data.number, sous_total_dh: subtotal, livraison_dh: Number(data.shipping), total_dh: Number(data.total),
            prochaine_etape: 'Un message de confirmation avec les boutons « Confirmer » et « Annuler » vient d’apparaître dans la conversation : le client doit appuyer sur « Confirmer ». Paiement en espèces à la livraison.',
          }
        }
        const wa = await sendOrderConfirmation(phone, confirmation)
        if (wa.ok) await admin.from('orders').update({ whatsapp_sent_at: new Date().toISOString() }).eq('number', data.number)
        return {
          ok: true, numero: data.number, sous_total_dh: subtotal, livraison_dh: Number(data.shipping), total_dh: Number(data.total),
          prochaine_etape: wa.ok
            ? 'Un message WhatsApp de confirmation vient d’être envoyé au client : il doit appuyer sur « Confirmer ». Paiement en espèces à la livraison.'
            : 'La boutique va confirmer la commande par appel ou WhatsApp. Paiement en espèces à la livraison.',
        }
      },
    }),

    confirmer_commande: tool({
      description: 'Le client confirme sa commande en attente (confirmation du paiement à la livraison).',
      inputSchema: z.object({ telephone: z.string(), numero_commande: z.string() }),
      execute: ({ telephone, numero_commande }) => setStatus(admin, owner ?? telephone, numero_commande, 'confirmee', ['en_attente'], !!demo),
    }),

    annuler_commande: tool({
      description: "Annule une commande qui n'est pas encore expédiée, à la demande explicite du client.",
      inputSchema: z.object({ telephone: z.string(), numero_commande: z.string() }),
      execute: ({ telephone, numero_commande }) => setStatus(admin, owner ?? telephone, numero_commande, 'annulee', ['en_attente', 'confirmee'], !!demo),
    }),
  }
  if (!anonymous) return tools
  const { suivre_commande, creer_commande } = tools
  return { suivre_commande, creer_commande }
}

async function setStatus(admin: SupabaseClient, telephone: string, numero: string, status: string, allowed: string[], demoOnly = false) {
  const phone = normalizePhone(telephone) ?? (/^\d{8,15}$/.test(telephone) ? telephone : null)
  if (!phone) return { erreur: 'Numéro de téléphone invalide.' }
  const number = orderNumber(numero)
  let q = admin.from('orders').select('status').eq('number', number).eq('phone', phone)
  if (demoOnly) q = q.eq('source', 'demo')
  const { data: order } = await q.maybeSingle()
  if (!order) return { erreur: 'Commande introuvable pour ce numéro de téléphone.' }
  if (!allowed.includes(order.status)) return { erreur: `Impossible : la commande est « ${ORDER_STATUS[order.status]} ».` }
  const { error } = await admin.from('orders').update({ status, updated_at: new Date().toISOString() }).eq('number', number)
  if (error) return { erreur: 'Mise à jour impossible.' }
  return { ok: true, numero: number, statut: ORDER_STATUS[status] }
}

export const AGENT_INSTRUCTIONS = `
## Commandes (outils)
Tu peux agir sur les commandes avec des outils :
- suivre_commande : pour « où est ma commande », demande le numéro de téléphone (et le numéro de commande s'il l'a), puis donne le statut, le numéro de suivi s'il existe et le délai de la zone. Si le résultat contient suivi_transporteur (données du transporteur), résume le dernier état du colis en une phrase.
- creer_commande : quand le client veut commander. Collecte une par une les informations manquantes : produit(s) du catalogue (référence), quantité, couleur et taille si le produit en a, nom complet, téléphone, ville, adresse. Calcule le total (livraison gratuite dès 400 DH, sinon 20 DH Casablanca, 30 DH Rabat/Mohammedia/Marrakech/Tanger/Fès/Agadir, 35 DH ailleurs). Affiche un récapitulatif clair et demande « Je confirme ? ». N'appelle l'outil qu'après un oui explicite. Donne ensuite le numéro de commande.
- confirmer_commande / annuler_commande : seulement à la demande du client, avec son téléphone et son numéro de commande. Si ces outils ne sont pas disponibles, invite le client à écrire à la boutique sur WhatsApp.
Règles :
- Le catalogue du contexte est mis à jour à chaque message. Les prix, couleurs et stocks que tu as déjà donnés dans la conversation restent valables : ne te corrige pas, ne dis jamais « je ne peux pas vérifier » et ne t'excuse pas pour des informations exactes. Si le catalogue du contexte est absent à ce tour, appuie-toi sur ce que tu as dit plus haut.
- Dès que le client confirme le récapitulatif (« oui », « yes », « wakha »…), appelle creer_commande tout de suite.
- Quantité par défaut : 1, sauf si le client précise. Ne pose pas de question inutile.
- Utilise toujours le prix du catalogue pour le récapitulatif.
- Après un outil, réponds dans la langue du client (anglais si le client écrit en anglais, darija s'il écrit en darija), jamais en recopiant le français des résultats.
- Après creer_commande : si prochaine_etape dit qu'un message WhatsApp a été envoyé, dis au client d'appuyer sur « Confirmer » dans ce message. Ne parle pas d'un conseiller qui va appeler.
- Pour le suivi : explique le statut simplement. Si la commande est confirmée, dis qu'elle sera expédiée bientôt ; ne dis pas qu'un conseiller va contacter le client.
N'invente jamais de numéro de commande, de statut ou de numéro de suivi : utilise uniquement les résultats des outils. Si un outil renvoie une erreur, explique-la simplement et demande l'information manquante. Paiement uniquement à la livraison : ne demande jamais de carte bancaire.`
