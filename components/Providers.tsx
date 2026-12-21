'use client'
import '@/lib/fake-data' // installe le mode données fictives si NEXT_PUBLIC_FAKE_DATA=1

import { Toaster } from 'sonner'
import { I18nProvider, type Lang } from '@/lib/i18n'
import { ThemeProvider, useTheme } from '@/lib/theme'

function ThemedToaster() {
  const { theme } = useTheme()
  return (
    <Toaster position="bottom-right" theme={theme}
      toastOptions={{ style: { background: 'var(--nv-menu-bg)', color: 'var(--nv-text)', border: '1px solid var(--nv-line-strong)' } }} />
  )
}

export default function Providers({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <I18nProvider initial={lang}>{children}</I18nProvider>
      <ThemedToaster />
    </ThemeProvider>
  )
}
