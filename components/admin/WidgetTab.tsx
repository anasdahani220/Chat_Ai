'use client'

import { useEffect, useState } from 'react'
import { AlignCenter, AlignLeft, AlignRight, CircleAlert, CircleCheck, Copy, Save } from 'lucide-react'
import { notify } from '@/lib/toast'
import { WIDGET_ICONS, WIDGET_POSITIONS, widgetIconHtml, type WidgetIconKey, type WidgetPosition } from '@/lib/widget-icons'
import WidgetPreview from './WidgetPreview'
import { BORDER, CHARCOAL, Card, Field, MUTED, SAND, ghostButton, inputStyle, primaryButton } from './ui'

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

export default function WidgetTab() {
  const [enabled, setEnabled] = useState(true)
  const [domains, setDomains] = useState('')
  const [icon, setIcon] = useState<WidgetIconKey>('logo')
  const [position, setPosition] = useState<WidgetPosition>('right')
  const [shopName, setShopName] = useState('Nova Store')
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
        if (!('widget_icon' in s)) setMsg({ ok: false, text: 'Exécutez supabase/step3_widget.sql puis step3b_widget_design.sql dans Supabase.' })
      }
      setLoaded(true)
    })
  }, [])

  const snippet = `<script src="${origin}/widget.js" defer></script>`

  const save = async () => {
    setSaving(true); setMsg(null)
    const r = await fetch('/api/admin/settings', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ widget_enabled: enabled, widget_allowed_domains: domains, widget_icon: icon, widget_position: position }),
    })
    const data = await r.json()
    setSaving(false)
    if (r.ok) { setMsg(null); notify.success('Widget enregistré : les sites l’affichent dès le prochain chargement de page.') }
    else setMsg({ ok: false, text: data.error })
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(snippet); notify.success('Code copié') } catch { notify.error('Copie impossible') }
  }

  if (!loaded) return <p style={{ color: MUTED }}>Chargement…</p>

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 0.9fr) minmax(0, 1.3fr)', gap: '24px', height: 'calc(100vh - 160px)', minHeight: '520px' }}>
      {/* Section 1 : réglages du widget */}
      <div className="nova-scroll" style={{ display: 'grid', gap: '20px', alignContent: 'start', minWidth: 0, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', paddingRight: '6px' }}>
        <Card style={{ display: 'grid', gap: '22px' }}>
          <SectionTitle title="Apparence" hint="Les changements s’affichent immédiatement dans l’aperçu." />

          <div style={{ display: 'grid', gap: '10px' }}>
            <span style={{ fontSize: '13px', fontWeight: 500 }}>Icône de la bulle</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {WIDGET_ICONS.map(i => {
                const active = icon === i.key
                return (
                  <button key={i.key} onClick={() => setIcon(i.key)} aria-pressed={active} style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '12px 8px',
                    borderRadius: '12px', cursor: 'pointer', color: active ? SAND : MUTED, fontSize: '12px',
                    background: active ? 'rgba(216,203,179,0.12)' : 'rgba(255,255,255,0.03)',
                    border: active ? `1px solid ${SAND}` : BORDER,
                  }}>
                    <span style={{
                      width: '44px', height: '44px', borderRadius: '50%', border: `2px solid ${SAND}`, background: CHARCOAL,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
                    }} dangerouslySetInnerHTML={{ __html: widgetIconHtml(i.key).replace('width="28" height="28"', 'width="22" height="22"') }} />
                    {i.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gap: '10px' }}>
            <span style={{ fontSize: '13px', fontWeight: 500 }}>Position sur le site</span>
            <div style={{ display: 'flex', padding: '4px', borderRadius: '12px', background: 'rgba(255,255,255,0.04)', border: BORDER }}>
              {WIDGET_POSITIONS.map(p => {
                const Icon = POSITION_ICONS[p.key]
                const active = position === p.key
                return (
                  <button key={p.key} onClick={() => setPosition(p.key)} aria-pressed={active} style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px',
                    borderRadius: '9px', fontSize: '13px', cursor: 'pointer', border: 'none',
                    background: active ? SAND : 'transparent', color: active ? CHARCOAL : MUTED, fontWeight: active ? 600 : 400,
                  }}>
                    <Icon size={15} /> {p.label}
                  </button>
                )
              })}
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '14px', cursor: 'pointer' }}>
            <span>Widget activé sur les sites</span>
            <span onClick={() => setEnabled(e => !e)} role="switch" aria-checked={enabled} style={{
              width: '42px', height: '24px', borderRadius: '999px', position: 'relative', transition: 'background .2s',
              background: enabled ? SAND : 'rgba(255,255,255,0.15)',
            }}>
              <span style={{
                position: 'absolute', top: '3px', left: enabled ? '21px' : '3px', width: '18px', height: '18px', borderRadius: '50%',
                background: enabled ? CHARCOAL : 'white', transition: 'left .2s',
              }} />
            </span>
          </label>

          <Field label="Domaines autorisés" hint="Séparés par des virgules (ex. novastore.ma). Vide = tous les sites.">
            <input value={domains} onChange={e => setDomains(e.target.value)} placeholder="novastore.ma" style={inputStyle} />
          </Field>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <button onClick={save} disabled={saving} style={primaryButton(!saving)}>
              <Save size={15} /> {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            {msg && (
              <span style={{ fontSize: '13px', color: msg.ok ? SAND : '#f87171', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                {msg.ok ? <CircleCheck size={15} /> : <CircleAlert size={15} />} {msg.text}
              </span>
            )}
          </div>
        </Card>

        <Card style={{ display: 'grid', gap: '14px' }}>
          <SectionTitle title="Installation" hint="Une seule ligne à coller sur le site de la boutique." />
          <div style={{ display: 'flex', gap: '8px', minWidth: 0 }}>
            <code style={{ flex: 1, minWidth: 0, padding: '11px 12px', borderRadius: '10px', fontSize: '12px', background: 'rgba(0,0,0,0.35)', color: SAND, overflowX: 'auto', whiteSpace: 'nowrap' }}>
              {snippet}
            </code>
            <button onClick={copy} style={ghostButton}><Copy size={14} /> Copier</button>
          </div>
          <div style={{ display: 'grid', gap: '8px' }}>
            {PLATFORMS.map(p => (
              <div key={p.name} style={{ fontSize: '12.5px', lineHeight: 1.5 }}>
                <span style={{ fontWeight: 600, color: SAND }}>{p.name} : </span>
                <span style={{ color: MUTED }}>{p.steps}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Section 2 : aperçu en direct */}
      <div className="nova-scroll" style={{ display: 'grid', gap: '10px', alignContent: 'start', minWidth: 0, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', paddingRight: '6px' }}>
        <style>{`.nova-scroll::-webkit-scrollbar{width:6px}.nova-scroll::-webkit-scrollbar-thumb{background:rgba(216,203,179,.25);border-radius:999px}.nova-scroll{scrollbar-width:thin;scrollbar-color:rgba(216,203,179,.25) transparent}`}</style>
        <SectionTitle title="Aperçu en direct" hint="Votre site avec la bulle. Cliquez dessus pour ouvrir le vrai widget." />
        <WidgetPreview icon={icon} position={position} shopName={shopName} />
      </div>
    </div>
  )
}
