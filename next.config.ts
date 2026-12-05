import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Autorise l'accès au serveur de dev via un tunnel Cloudflare (tests du webhook WhatsApp)
  allowedDevOrigins: ['*.trycloudflare.com'],
  // Badge de développement en bas à droite : en bas à gauche il cache l'avatar du compte
  devIndicators: { position: 'bottom-right' },
  // Anciennes adresses (avant la refonte) vers les nouvelles pages
  async redirects() {
    return [
      { source: '/admin', destination: '/', permanent: false },
      { source: '/chat/:id', destination: '/tester/:id', permanent: false },
    ]
  },
};

export default nextConfig;
