import type { Metadata } from "next";
import { Inter } from 'next/font/google'
import "./globals.css";
import { Toaster } from 'sonner'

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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={inter.variable}
    >
      <body style={{fontFamily: "var(--font-inter), system-ui, sans-serif "}}>{children}
        <Toaster
          position="bottom-right"
          theme="dark"
          toastOptions={{ style: { background: 'rgba(30,30,28,0.98)', color: 'white', border: '1px solid rgba(216,203,179,0.25)' } }}
        />
      </body>
    </html>
  );
}
