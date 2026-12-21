'use client'

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { AlignCenter, AlignLeft, AlignRight, CircleAlert, CircleCheck, Copy, Plus, Save, X } from 'lucide-react'
import { notify } from '@/lib/toast'
import { DEFAULT_WIDGET_LABEL, WIDGET_ICONS, WIDGET_POSITIONS, widgetIconHtml, type WidgetIconKey, type WidgetPosition } from '@/lib/widget-icons'
import WidgetPreview from './WidgetPreview'
import { BORDER, CHARCOAL, Card, Field, MUTED, SAND, ghostButton, inputStyle, Skeleton } from './ui'
import { t } from '@/lib/i18n'

const PLATFORMS = [
  { name: 'Shopify', steps: 'Boutique en ligne > Thèmes > Modifier le code > layout/theme.liquid : coller le code juste avant </body>.' },
  { name: 'WooCommerce', steps: 'Apparence > Éditeur de thème > footer.php (ou extension « Insert Headers and Footers ») : avant </body>.' },
  { name: 'YouCan', steps: 'Paramètres > Scripts personnalisés : coller le code dans la zone « Pied de page ».' },
  { name: 'Site HTML', steps: 'Coller le code juste avant la balise </body> de chaque page.' },
]

const POSITION_ICONS = { left: AlignLeft, center: AlignCenter, right: AlignRight }

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div>
      <div style={{ fontSize: '15px', fontWeight: 600 }}>{title}</div>
      {hint && <div style={{ fontSize: '12px', color: MUTED, marginTop: '4px' }}>{hint}</div>}
    </div>
  )
}

/** Réduit l'image à 160 px (carré, recadrée au centre) et la renvoie en data URL */
function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const size = 160
      const c = document.createElement('canvas')
      c.width = c.height = size
      const side = Math.min(img.width, img.height)
      c.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
      URL.revokeObjectURL(img.src)
      resolve(c.toDataURL('image/png'))
    }
    img.onerror = reject
    img.src = URL.createObjectURL(file)
  })
}

function IconChoice({ active, title, html, onClick, onRemove }: { active: boolean; title: string; html: string; onClick: () => void; onRemove?: () => void }) {
  return (
    <div style={{ position: 'relative' }}>
      <button onClick={onClick} title={title} aria-label={title} aria-pressed={active} style={{
        width: '42px', height: '42px', borderRadius: '50%', padding: 0, cursor: 'pointer', overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'center', background: CHARCOAL,
        border: active ? `2px solid ${SAND}` : '2px solid rgba(216,203,179,0.25)',
        boxShadow: active ? '0 0 0 3px rgba(216,203,179,0.2)' : 'none',
      }} dangerouslySetInnerHTML={{ __html: html }} />
      {onRemove && (
        <button onClick={onRemove} title={t("Supprimer mon logo")} aria-label={t("Supprimer mon logo")} style={{
          position: 'absolute', top: '-4px', right: '-4px', width: '16px', height: '16px', borderRadius: '50%', border: 'none',
          background: 'var(--nv-danger)', color: 'var(--nv-ink)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
        }}><X size={10} /></button>
      )}
    </div>
  )
}

export default function WidgetTab({ tabs }: { tabs?: ReactNode }) {
  const [enabled, setEnabled] = useState(true)
  const [domains, setDomains] = useState('')
  const [icon, setIcon] = useState<WidgetIconKey>('logo')
  const [position, setPosition] = useState<WidgetPosition>('right')
  const [label, setLabel] = useState(DEFAULT_WIDGET_LABEL)
  const flat = (v: string) => v.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const labelShown = flat(label) === flat(DEFAULT_WIDGET_LABEL) ? t(DEFAULT_WIDGET_LABEL) : label
  const [customIcon, setCustomIcon] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const [shopName, setShopName] = useState(t('Nova Store'))
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [origin, setOrigin] = useState('')

  useEffect(() => {
    fetch('/api/admin/settings').then(async r => {
      const data = await r.json()
      setOrigin(window.location.origin)
      const s = data.settings
      if (s) {
        setEnabled(s.widget_enabled ?? true)
        setDomains(s.widget_allowed_domains ?? '')
        if (s.widget_icon) setIcon(s.widget_icon)
        if (s.widget_position) setPosition(s.widget_position)
        if (s.shop_name) setShopName(s.shop_name)
        if (typeof s.widget_label === 'string') setLabel(s.widget_label)
        if (s.widget_custom_icon) setCustomIcon(s.widget_custom_icon)
      }
      setLoaded(true)
    })
  }, [])

  const snippet = `<script src="${origin}/widget.js" defer></script>`

  const save = async () => {
    setSaving(true); setMsg(null)
    const r = await fetch('/api/admin/settings', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ widget_enabled: enabled, widget_allowed_domains: domains, widget_icon: icon, widget_position: position, widget_label: label, widget_custom_icon: customIcon }),
    })
    const data = await r.json()
    setSaving(false)
    if (r.ok) { setMsg(null); notify.success(t('Widget enregistré : les sites l’affichent dès le prochain chargement de page.')) }
    else setMsg({ ok: false, text: data.error })
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return notify.error(t('Choisissez une image'))
    try {
      const url = await resizeImage(file)
      setCustomIcon(url); setIcon('custom')
      notify.success(t('Logo importé : cliquez sur Enregistrer pour l’appliquer'))
    } catch { notify.error(t('Image illisible')) }
  }

  const removeCustom = () => { setCustomIcon(''); if (icon === 'custom') setIcon('logo') }

  const copy = async () => {
    try { await navigator.clipboard.writeText(snippet); notify.success(t('Code copié')) } catch { notify.error(t('Copie impossible')) }
  }

  if (!loaded) return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }} aria-busy="true"><Skeleton h={480} r={16} /><Skeleton h={480} r={16} /></div>

  return (
    <div className="nv-widget-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 0.85fr) minmax(0, 1.4fr)', gap: '24px', height: 'calc(100dvh - 150px)', minHeight: '560px' }}>
      {/* Section 1 : onglets + réglages du widget (seule zone qui défile) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0, minHeight: 0 }}>
      {tabs}
      <div className="nova-scroll" style={{ flex: 1, display: 'grid', gap: '20px', alignContent: 'start', minWidth: 0, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', paddingRight: '6px' }}>
        <Card style={{ display: 'grid', gap: '22px' }}>
          <SectionTitle title={t("Apparence")} hint={t("Les changements s’affichent immédiatement dans l’aperçu.")} />

          <div style={{ display: 'grid', gap: '10px' }}>
            <span style={{ fontSize: '13px', fontWeight: 500 }}>{t("Icône de la bulle")}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {customIcon && (
                <IconChoice active={icon === 'custom'} title={t("Mon logo")} onClick={() => setIcon('custom')}
                  html={widgetIconHtml('custom', '', SAND, customIcon)} onRemove={removeCustom} />
              )}
              {WIDGET_ICONS.map(i => (
                <IconChoice key={i.key} active={icon === i.key} title={t(i.label)} onClick={() => setIcon(i.key)}
                  html={widgetIconHtml(i.key).replace('width="28" height="28"', 'width="18" height="18"')} />
              ))}
              <button onClick={() => fileRef.current?.click()} title={t("Importer votre logo")} aria-label={t("Importer votre logo")} style={{
                width: '42px', height: '42px', borderRadius: '50%', border: `1.5px dashed ${SAND}`, background: 'transparent',
                color: SAND, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Plus size={18} />
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={onFile} />
            </div>
            <span style={{ fontSize: '12px', color: MUTED }}>{t("Survolez une icône pour voir son nom. « + » pour importer votre propre logo (PNG, JPG, WEBP, SVG).")}</span>
          </div>

          <Field label={position === 'center' ? t('Texte de la barre (placeholder)') : t('Texte au-dessus de la bulle')} hint={position === 'center' ? t('En position Centre, la bulle devient une barre de saisie.') : t('Laissez vide pour ne rien afficher.')}>
            <input value={labelShown} onChange={e => setLabel(e.target.value)} maxLength={80} placeholder={t(DEFAULT_WIDGET_LABEL)} style={inputStyle} />
          </Field>

          <div style={{ display: 'grid', gap: '10px' }}>
            <span style={{ fontSize: '13px', fontWeight: 500 }}>{t("Position sur le site")}</span>
            <div style={{ display: 'flex', padding: '4px', borderRadius: '12px', background: 'var(--nv-raise)', border: BORDER }}>
              {WIDGET_POSITIONS.map(p => {
                const Icon = POSITION_ICONS[p.key]
                const active = position === p.key
                return (
                  <button key={p.key} onClick={() => setPosition(p.key)} aria-pressed={active} style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px',
                    borderRadius: '9px', fontSize: '13px', cursor: 'pointer', border: 'none',
                    background: active ? SAND : 'transparent', color: active ? 'var(--nv-ink)' : MUTED, fontWeight: active ? 600 : 400,
                  }}>
                    <Icon size={15} /> {t(p.label)}
                  </button>
                )
              })}
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '14px', cursor: 'pointer' }}>
            <span>{t("Widget activé sur les sites")}</span>
            <span onClick={() => setEnabled(e => !e)} role="switch" aria-checked={enabled} style={{
              width: '42px', height: '24px', borderRadius: '999px', position: 'relative', transition: t('background .2s'),
              background: enabled ? SAND : 'var(--nv-line-strong)',
            }}>
              <span style={{
                position: 'absolute', top: '3px', left: enabled ? '21px' : '3px', width: '18px', height: '18px', borderRadius: '50%',
                background: enabled ? 'var(--nv-ink)' : 'var(--nv-menu-bg)', transition: t('left .2s'),
              }} />
            </span>
          </label>

          <Field label={t("Domaines autorisés")} hint={t("Séparés par des virgules (ex. novastore.ma). Vide = tous les sites.")}>
            <input value={domains} onChange={e => setDomains(e.target.value)} placeholder={t("novastore.ma")} style={inputStyle} />
          </Field>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <button type="button" onClick={save} disabled={saving} className="nv-btn nv-btn-primary">
              <Save size={15} /> {saving ? t('Enregistrement…') : t('Enregistrer')}
            </button>
            {msg && (
              <span style={{ fontSize: '13px', color: msg.ok ? 'var(--nv-success)' : 'var(--nv-danger)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                {msg.ok ? <CircleCheck size={15} /> : <CircleAlert size={15} />} {msg.text}
              </span>
            )}
          </div>
        </Card>

        <Card style={{ display: 'grid', gap: '14px' }}>
          <SectionTitle title={t("Installation")} hint={t("Une seule ligne à coller sur le site de la boutique.")} />
          <div style={{ display: 'flex', gap: '8px', minWidth: 0 }}>
            <code style={{ flex: 1, minWidth: 0, padding: '11px 12px', borderRadius: '10px', fontSize: '12px', background: 'var(--nv-code-bg)', color: SAND, overflowX: 'auto', whiteSpace: 'nowrap' }}>
              {snippet}
            </code>
            <button onClick={copy} style={ghostButton}><Copy size={14} /> {t("Copier")}</button>
          </div>
          <div style={{ display: 'grid', gap: '8px' }}>
            {PLATFORMS.map(p => (
              <div key={p.name} style={{ fontSize: '12.5px', lineHeight: 1.5 }}>
                <span style={{ fontWeight: 600, color: SAND }}>{t(p.name)} : </span>
                <span style={{ color: MUTED }}>{t(p.steps)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
      </div>

      {/* Section 2 : aperçu en direct, sur toute la hauteur */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0, minHeight: 0 }}>
        <style>{`.nova-scroll::-webkit-scrollbar{width:6px}.nova-scroll::-webkit-scrollbar-thumb{background:rgba(216,203,179,.25);border-radius:999px}.nova-scroll{scrollbar-width:thin;scrollbar-color:rgba(216,203,179,.25) transparent}
@media (max-width: 900px){.nv-widget-layout{grid-template-columns:1fr!important;height:auto!important}.nv-widget-layout>div{min-height:auto}.nv-widget-layout>div:last-child{height:640px}}`}</style>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap', minHeight: '38px', alignContent: 'center' }}>
          <span style={{ fontSize: '15px', fontWeight: 600 }}>{t("Aperçu en direct")}</span>
          <span style={{ fontSize: '12px', color: MUTED }}>{t("Votre site avec la bulle. Cliquez dessus pour ouvrir le vrai widget.")}</span>
        </div>
        <div style={{ flex: 1, minHeight: 0 }}><WidgetPreview icon={icon} position={position} shopName={shopName} label={labelShown} customIcon={customIcon} /></div>
      </div>
    </div>
  )
}
