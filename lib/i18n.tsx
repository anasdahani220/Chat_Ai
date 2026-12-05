'use client'

import { createContext, Fragment, useCallback, useContext, useState } from 'react'
import { EN } from './i18n-en'

/**
 * Traduction de l'interface (français ↔ anglais).
 * Le français est le texte source : t('Commandes') renvoie « Orders » en anglais.
 * Un texte absent du dictionnaire reste en français (jamais vide).
 * La langue est gardée dans un cookie pour que le serveur rende directement la bonne langue.
 */
export type Lang = 'fr' | 'en'
export const LANG_COOKIE = 'nv-lang'

let current: Lang = 'fr'
/** Langue utilisée par t() : fixée par le fournisseur avant le rendu de l'interface (volontaire, voir I18nProvider) */
const activate = (l: Lang) => { current = l }

/** Traduit un texte ; {nom} est remplacé par vars.nom */
export function t(fr: string, vars?: Record<string, string | number>): string {
  let out = current === 'en' ? (EN[fr] ?? fr) : fr
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v))
  return out
}

/** Locale des dates et nombres */
export const locale = () => (current === 'en' ? 'en-GB' : 'fr-FR')
export const getLang = () => current

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'fr', setLang: () => {} })
export const useI18n = () => useContext(Ctx)

export function I18nProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial)
  activate(lang) // langue active pendant ce rendu : t() reste une simple fonction utilisable partout

  const setLang = useCallback((l: Lang) => {
    activate(l)
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`
    document.documentElement.lang = l
    setLangState(l)
  }, [])

  // key={lang} : toute l'interface se redessine dans la nouvelle langue
  return <Ctx.Provider value={{ lang, setLang }}><Fragment key={lang}>{children}</Fragment></Ctx.Provider>
}
