'use client'

import { useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, Copy, Globe, MessageCircle, Truck } from 'lucide-react'
import { PageHeader, Page } from '@/components/app/AppShell'
import WidgetTab from '@/components/admin/WidgetTab'
import { Card, CardTitle, LoadError, MUTED, Skeleton } from '@/components/admin/ui'
import { ago } from '@/components/app/Conversations'
import { notify } from '@/lib/toast'
import { t } from '@/lib/i18n'

type Status = {
  whatsapp: { configured: boolean; verifyTokenSet: boolean; signatureCheck: boolean; phoneIdEnd: string; messages: number; lastMessageAt: string | null }
  ozon: { configured: boolean }
}
type View = 'widget' | 'whatsapp' | 'ozon'

function State({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '13.5px', padding: '8px 0' }}>
      {ok ? <CircleCheck size={16} color="var(--nv-success)" style={{ flexShrink: 0, marginTop: '1px' }} /> : <CircleAlert size={16} color="#E8C26A" style={{ flexShrink: 0, marginTop: '1px' }} />}
      <span>{children}</span>
    </li>
  )
}

export default function ChannelsPage() {
  const [view, setView] = useState<View>('widget')
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState('')
  const [origin, setOrigin] = useState('')

  useEffect(() => {
    fetch('/api/admin/channels').then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error)
      setOrigin(window.location.origin); setStatus(data)
    }).catch(e => setError(String(e.message || e)))
  }, [])

  const webhook = `${origin}/api/whatsapp/webhook`
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); notify.success(t('Copié')) } catch { notify.error(t('Copie impossible')) } }

  const tabs: { key: View; label: string; icon: typeof Globe }[] = [
    { key: 'widget', label: t('Widget du site'), icon: Globe },
    { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
    { key: 'ozon', label: t('Ozon Express'), icon: Truck },
  ]

  return (
    <Page wide={view === 'widget'}>
      <PageHeader title={t("Canaux")} hint={t("Où vos clients parlent à l’assistant, et le transporteur de vos colis.")} />
      <div role="tablist" aria-label={t("Canaux")} style={{ display: 'flex', gap: '4px', marginBottom: '20px', overflowX: 'auto' }}>
        {tabs.map(tab => (
          <button key={tab.key} type="button" role="tab" aria-selected={view === tab.key} className="nv-tab" onClick={() => setView(tab.key)}>
            <tab.icon size={15} /> {tab.label}
          </button>
        ))}
      </div>

      {view === 'widget' && <WidgetTab />}

      {view !== 'widget' && (error ? <LoadError message={error} /> : !status ? <Skeleton h={220} r={16} /> : view === 'whatsapp' ? (
        <div style={{ display: 'grid', gap: '20px', maxWidth: '760px' }}>
          <Card>
            <CardTitle title={t("WhatsApp Business")} hint={t("L’assistant répond aux messages et envoie la confirmation des commandes avec les boutons Confirmer / Annuler.")} />
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              <State ok={status.whatsapp.configured}>
                {status.whatsapp.configured ? <>{t("Clés configurées (numéro …")}{status.whatsapp.phoneIdEnd})</> : <>{t("Clés absentes : ajoutez")} <code>{t("WHATSAPP_TOKEN")}</code> {t("et")} <code>{t("WHATSAPP_PHONE_NUMBER_ID")}</code> {t("dans")} <code>{t(".env.local")}</code>.</>}
              </State>
              <State ok={status.whatsapp.verifyTokenSet}>
                {status.whatsapp.verifyTokenSet ? t('Jeton de vérification du webhook défini') : <>{t("Ajoutez")} <code>{t("WHATSAPP_VERIFY_TOKEN")}</code> {t("(mot de passe de votre choix).")}</>}
              </State>
              <State ok={status.whatsapp.messages > 0}>
                {status.whatsapp.messages > 0
                  ? <>{t("Messages reçus :")} <span className="nv-num">{status.whatsapp.messages}</span>{status.whatsapp.lastMessageAt && <> {t("· dernier")} {ago(status.whatsapp.lastMessageAt)}</>}</>
                  : t('Aucun message reçu : vérifiez le webhook dans Meta, puis écrivez au numéro.')}
              </State>
              <State ok={status.whatsapp.signatureCheck}>
                {status.whatsapp.signatureCheck ? t('Signature des messages vérifiée') : <>{t("Conseillé avant la mise en ligne : ajoutez")} <code>{t("WHATSAPP_APP_SECRET")}</code> {t("pour vérifier que les messages viennent de Meta.")}</>}
              </State>
            </ul>
          </Card>
          <Card>
            <CardTitle title={t("Webhook à indiquer dans Meta")} hint={t("Meta › votre application › WhatsApp › Configuration › Webhook. Abonnez-vous au champ « messages ».")} />
            <div style={{ display: 'flex', gap: '8px', minWidth: 0 }}>
              <code style={{ flex: 1, minWidth: 0, padding: '11px 12px', borderRadius: '10px', fontSize: '12.5px', background: 'var(--nv-code-bg)', color: 'var(--nv-sand)', overflowX: 'auto', whiteSpace: 'nowrap' }}>{webhook}</code>
              <button type="button" className="nv-btn nv-btn-soft" style={{ height: '40px' }} onClick={() => copy(webhook)}><Copy size={14} /> {t("Copier")}</button>
            </div>
            {origin.includes('localhost') && (
              <p style={{ margin: '10px 0 0', fontSize: '12.5px', color: MUTED }}>
                En local, Meta ne peut pas joindre localhost : utilisez l’adresse de votre tunnel Cloudflare à la place, ou l’adresse Vercel une fois déployé.
              </p>
            )}
          </Card>
        </div>
      ) : (
        <div style={{ maxWidth: '760px' }}>
          <Card>
            <CardTitle title={t("Ozon Express")} hint={t("Expédition des commandes confirmées, suivi en direct dans les réponses de l’assistant et tickets.")} />
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              <State ok={status.ozon.configured}>
                {status.ozon.configured ? t('Compte connecté (identifiant et clé API configurés)') : <>{t("Ajoutez")} <code>{t("OZON_CUSTOMER_ID")}</code> {t("et")} <code>{t("OZON_API_KEY")}</code> {t("dans")} <code>{t(".env.local")}</code> {t("(Ozon › Paramètres › Mon compte).")}</>}
              </State>
              <State ok>{t("Expédition depuis la page Commandes : ville choisie dans la liste Ozon, envoi en un clic.")}</State>
            </ul>
          </Card>
        </div>
      ))}
    </Page>
  )
}
