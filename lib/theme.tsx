'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

/** Thème : clair, sombre ou celui du système. Appliqué via <html data-theme>. */
export type ThemePref = 'dark' | 'light' | 'system'
const KEY = 'nv-theme'

const resolve = (p: ThemePref): 'dark' | 'light' =>
  p === 'system' ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : p

/** Script exécuté avant l'affichage : pas d'éclair de mauvais thème au chargement */
export const THEME_SCRIPT = `(function(){try{if(location.pathname.indexOf('/widget')===0){document.documentElement.dataset.theme='dark';return}var p=localStorage.getItem('${KEY}')||'dark';var t=p==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):p;document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}})()`

const Ctx = createContext<{ pref: ThemePref; theme: 'dark' | 'light'; setPref: (p: ThemePref) => void }>({ pref: 'dark', theme: 'dark', setPref: () => {} })
export const useTheme = () => useContext(Ctx)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>('dark')
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')

  useEffect(() => {
    let p: ThemePref = 'dark'
    try { p = (localStorage.getItem(KEY) as ThemePref) || 'dark' } catch { /* stockage indisponible */ }
    setPrefState(p); setTheme(resolve(p)) // eslint-disable-line react-hooks/set-state-in-effect
  }, [])

  // « Système » suit le réglage de l'ordinateur en direct
  useEffect(() => {
    if (pref !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const on = () => { const t = resolve('system'); setTheme(t); document.documentElement.dataset.theme = t }
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [pref])

  const setPref = useCallback((p: ThemePref) => {
    try { localStorage.setItem(KEY, p) } catch { /* stockage indisponible */ }
    const t = resolve(p)
    document.documentElement.dataset.theme = t
    setPrefState(p); setTheme(t)
  }, [])

  return <Ctx.Provider value={{ pref, theme, setPref }}>{children}</Ctx.Provider>
}

/** Filtre des logos (blancs) : assombris en thème clair, badge gardé dans sa teinte */
export function useLogoFilter() {
  const { theme } = useTheme()
  return theme === 'light' ? 'invert(1) hue-rotate(180deg) saturate(1.4)' : undefined
}
