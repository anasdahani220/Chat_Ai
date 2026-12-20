/** Contact affiché aux visiteurs (démo publique, connexion). Numéro au format international sans « + ». */
const NUMBER = process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || '212664483738'

export function contactLink(lang: 'fr' | 'en' = 'fr'): string {
  const text = lang === 'en'
    ? 'Hello, I tried the Porterly demo and I would like an assistant like this for my shop.'
    : 'Bonjour, j’ai testé la démo de Porterly et je voudrais un assistant comme celui-ci pour ma boutique.'
  return `https://wa.me/${NUMBER}?text=${encodeURIComponent(text)}`
}
