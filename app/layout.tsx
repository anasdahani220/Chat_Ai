import type { Metadata } from "next";
import { Inter } from 'next/font/google'
import { cookies } from 'next/headers'
import "./globals.css";
import Providers from '@/components/Providers'
import { THEME_SCRIPT } from '@/lib/theme'

const inter = Inter({
  subsets: ["latin"],
  variable: '--font-inter'
});

export const metadata: Metadata = {
  title: "Nova Store Assistant",
  description: "Assistant de service client basé sur le RAG pour la boutique en ligne Nova Store",
  icons: {
    icon: "/logo.png",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const lang = (await cookies()).get('nv-lang')?.value === 'en' ? 'en' : 'fr'
  return (
    <html lang={lang} className={inter.variable} data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Thème appliqué avant le premier affichage */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body style={{ fontFamily: "var(--font-inter), system-ui, sans-serif" }}>
        <Providers lang={lang}>{children}</Providers>
      </body>
    </html>
  );
}
