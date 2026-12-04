import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadWidgetConfig } from '@/lib/widget'
import { widgetIconHtml } from '@/lib/widget-icons'

/** Configuration publique du widget (nom, accueil, activation, icône, position) */
export async function GET(req: NextRequest) {
  const cfg = await loadWidgetConfig(createAdminClient())
  return NextResponse.json({
    shop_name: cfg.shop_name,
    welcome_message: cfg.welcome_message,
    enabled: cfg.widget_enabled,
    icon: cfg.widget_icon,
    icon_html: widgetIconHtml(cfg.widget_icon, req.nextUrl.origin, '#D8CBB3', cfg.widget_custom_icon),
    label: cfg.widget_label,
    position: cfg.widget_position,
  }, { headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' } })
}
