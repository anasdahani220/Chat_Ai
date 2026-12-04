import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadWidgetConfig } from '@/lib/widget'

/** Configuration publique du widget (nom, message d'accueil, activé ou non) */
export async function GET() {
  const cfg = await loadWidgetConfig(createAdminClient())
  return NextResponse.json({
    shop_name: cfg.shop_name,
    welcome_message: cfg.welcome_message,
    enabled: cfg.widget_enabled,
  })
}
