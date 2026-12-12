import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Autorise l'accès au serveur de dev via un tunnel Cloudflare (tests du webhook WhatsApp)
  allowedDevOrigins: ['*.trycloudflare.com'],
  // Pas de badge Next.js (il apparaissait dans l'aperçu du widget) ; les erreurs restent affichées
  devIndicators: false,
  // Anciennes adresses (avant la refonte) vers les nouvelles pages
  async redirects() {
    return [
      { source: '/admin', destination: '/', permanent: false },
      { source: '/chat/:id', destination: '/tester/:id', permanent: false },
    ]
  },
};

export default nextConfig;
