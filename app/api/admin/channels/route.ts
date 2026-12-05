import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { whatsappReady } from '@/lib/whatsapp'
import { ozonReady } from '@/lib/ozon'

/** État des intégrations (sans jamais renvoyer de clé) */
export async function GET() {
  const ctx = await requireAdmin()
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const [{ count: waMessages }, { data: lastWa }] = await Promise.all([
    ctx.admin.from('whatsapp_messages').select('*', { count: 'exact', head: true }),
    ctx.admin.from('whatsapp_messages').select('created_at').order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  return NextResponse.json({
    whatsapp: {
      configured: whatsappReady(),
      verifyTokenSet: !!process.env.WHATSAPP_VERIFY_TOKEN,
      signatureCheck: !!process.env.WHATSAPP_APP_SECRET,
      phoneIdEnd: (process.env.WHATSAPP_PHONE_NUMBER_ID || '').slice(-4),
      messages: waMessages ?? 0,
      lastMessageAt: lastWa?.created_at ?? null,
    },
    ozon: { configured: ozonReady() },
  })
}
