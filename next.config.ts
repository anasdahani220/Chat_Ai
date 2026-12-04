import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Autorise l'accès au serveur de dev via un tunnel Cloudflare (tests du webhook WhatsApp)
  allowedDevOrigins: ['*.trycloudflare.com'],
};

export default nextConfig;
