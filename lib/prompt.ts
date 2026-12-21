// Prompt système de l'assistant, partagé par la route /api/chat et le script d'évaluation.
// Fichier sans import pour pouvoir être chargé directement par Node (scripts/eval.mjs).

// Détection simple de la langue du client pour imposer la langue de la réponse
const DARIJA_WORDS = /\b(ch7al|chhal|bch7al|wach|wech|bghit|bghina|kayn|kayna|makaynch|dyal|dial|fen|kifach|kifash|3lach|3la|ana|nta|nti|ntoma|bzaf|bezzaf|chi|shi|daba|wakha|iyeh|la2|mzyan|zwin|taman|tamane|flous|ghadi|ghad|imta|fo9ach|ila|ghir|hada|hadi|lli|rah|raha|t9dr|n9dr|khass|khassni|safi|salam|labas|fin|fine|fayn|wslat|wsl|wselt|dyali|dyalek|dyalk|dialna|dyalna|bghit|bghiti|nchri|nchrih|nkhlss|nkhles|chno|chnou|ach|achno|kifeh|mnin|emta|wesh|sift|siftli|3afak|afak|baraka|walo|bzzaf|wa9t|lyoum|lyouma|ghda|dakchi|hit|mabghitch|ma3ndich|3ndkom|3andkom|kaynin|tbdl|nbdl|nrj3|rja3)\b/i
// Mots anglais courants qui n'existent pas en français
const ENGLISH_WORDS = /\b(the|is|are|was|how|what|where|when|why|which|who|much|many|my|your|you|do|does|did|have|has|want|need|order|orders|delivery|deliver|shipping|ship|price|cost|costs|can|could|would|please|thanks|thank|hello|hi|hey|with|for|this|that|there|it|i'm|i|any|available|size|color|return|refund)\b/gi
export function languageInstruction(message: string): string {
  const hasArabicScript = /[\u0600-\u06FF]/.test(message)
  const latinDarija = /[a-z][3790][a-z]|[3790][a-z]{2}/i.test(message) || DARIJA_WORDS.test(message)
  if (hasArabicScript) {
    return "IMPORTANT : le client écrit en arabe ou en darija avec l'alphabet arabe. Réponds dans la même langue, avec l'alphabet arabe, même si le contexte est en français."
  }
  // Anglais : au moins 2 mots anglais, et plus que de mots darija (« fine » existe dans les deux)
  const english = (message.match(ENGLISH_WORDS) ?? []).length
  const darijaWords = (message.match(new RegExp(DARIJA_WORDS.source, 'gi')) ?? []).length
  const darijaDigits = /[a-z][3790][a-z]|[3790][a-z]{2}/i.test(message)
  if (english >= 2 && english > darijaWords && !darijaDigits) {
    return "IMPORTANT : the customer writes in English. Answer ONLY in English, even though the context, the catalogue and the tool results are in French: translate them. Do not add French greetings or closings."
  }
  if (latinDarija) {
    return "IMPORTANT : le client écrit en darija marocaine avec des lettres latines (ex. « ch7al », « wach », « dyal »). Réponds UNIQUEMENT en darija marocaine en lettres latines, avec les chiffres 3, 7, 9 pour les sons arabes, même si le contexte est en français. Écris une darija simple du quotidien, pas d'arabe classique ; tu peux garder les mots français courants (livraison, commande). Ne répète pas la question. Exemples : « Taman dyal NV-201 (Mocassins en daim) howa **299 DH**. » ; « Ah, livraison fabor ila kant commande dyalek **400 DH ola ktar**. »"
  }
  return "IMPORTANT : réponds dans la langue du dernier message du client (anglais → anglais, espagnol → espagnol, etc.), même si le contexte est en français. Français seulement si le client écrit en français."
}

export type ShopSettings = {
  shop_name: string
  whatsapp: string
  opening_hours: string
  extra_instructions: string
  refusal_message?: string
}

export type Product = {
  ref: string
  name: string
  price: number
  colors: string
  sizes: string
  description: string
  in_stock: boolean
}

export const DEFAULT_SETTINGS: ShopSettings = {
  shop_name: 'Nova Store',
  whatsapp: '',
  opening_hours: 'du lundi au samedi, de 9h à 19h',
  extra_instructions: '',
}

/** Modèle par défaut du message « information absente » ({whatsapp} et {horaires} sont remplacés) */
export const DEFAULT_REFUSAL = "Je n'ai pas cette information. Contactez notre service client {whatsapp} {horaires}."

/** Message affiché quand l'information est absente (personnalisable par la boutique) */
export function refusalMessage(s: ShopSettings, withNumber = 'sur WhatsApp au', bare = 'sur WhatsApp'): string {
  const template = s.refusal_message?.trim() || DEFAULT_REFUSAL
  const whatsapp = s.whatsapp ? `${withNumber} ${s.whatsapp}` : bare
  return template.replaceAll('{whatsapp}', whatsapp).replaceAll('{horaires}', s.opening_hours || '').replace(/\s+([.,])/g, '$1').replace(/\s*([!?;:])(?=\s|$)/g, '\u00a0$1').replace(/\s{2,}/g, ' ').trim()
}

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** La réponse de l'assistant est-elle le message « information absente » ? (statistiques, conversations) */
export function isRefusal(content: string, s?: ShopSettings | null): boolean {
  if (/je n'ai pas cette information/i.test(content)) return true
  if (!s?.refusal_message?.trim()) return false
  const start = norm(refusalMessage(s)).slice(0, 32)
  return start.length >= 12 && norm(content).startsWith(start)
}

/** Catalogue au format texte, à insérer dans le contexte */
export function formatCatalogue(products: Product[]): string {
  if (!products.length) return ''
  return 'Catalogue à jour (prioritaire sur les autres documents) :\n' + products.map(p => [
    `- ${p.ref} : ${p.name}, ${Number(p.price)} DH`,
    p.colors && `couleurs : ${p.colors}`,
    p.sizes && `tailles/pointures : ${p.sizes}`,
    p.description,
    p.in_stock ? 'en stock' : 'en rupture de stock',
  ].filter(Boolean).join(', ')).join('\n')
}

export function buildSystemPrompt(context: string, message: string, settings: ShopSettings = DEFAULT_SETTINGS): string {
  return `Tu es l'assistant du service client de ${settings.shop_name}, une boutique en ligne marocaine. Réponds UNIQUEMENT à partir du contexte fourni, de manière polie, claire et courte. Tu peux appliquer une règle du contexte à la situation du client (par exemple, si le délai de retour est de 7 jours et que le client parle de 10 jours, explique que ce n'est plus possible et cite la règle) : ce n'est pas une information manquante. Si l'information n'est pas dans le contexte, réponds (traduit dans la langue du client) : « ${refusalMessage(settings)} » N'invente jamais de prix, de délai ou de produit. Si le catalogue à jour donne un prix ou un stock différent d'un autre document, utilise le catalogue. Ne demande jamais de données bancaires. Réponds toujours dans la langue du client : français, anglais, arabe, darija marocaine ou toute autre langue (si le client écrit en darija, en lettres latines ou arabes, réponds en darija avec les mêmes lettres). Le contexte est en français : traduis-le si besoin. Utilise des listes et du **gras** pour les informations importantes (prix, délais).${settings.extra_instructions ? `\n\nConsignes de la boutique : ${settings.extra_instructions}` : ''}

Contexte (base de connaissances ${settings.shop_name}) :
${context || '(aucun contexte pertinent trouvé)'}

${languageInstruction(message)}`
}
