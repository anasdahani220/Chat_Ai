'use client'

import { useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, Copy, ExternalLink, Save } from 'lucide-react'
import { notify } from '@/lib/toast'
import { Card, Field, MUTED, SAND, ghostButton, inputStyle, primaryButton } from './ui'

const PLATFORMS = [
  { name: 'Shopify', steps: 'Boutique en ligne > Thèmes > ⋯ > Modifier le code > layout/theme.liquid : coller le code juste avant </body>.' },
  { name: 'WooCommerce (WordPress)', steps: 'Apparence > Éditeur de thème > footer.php (ou une extension « Insert Headers and Footers ») : coller le code avant </body>.' },
  { name: 'YouCan', steps: 'Paramètres > Codes de suivi / Scripts personnalisés : coller le code dans la zone « Pied de page ».' },
  { name: 'Site HTML', steps: 'Coller le code juste avant la balise </body> de chaque page.' },
]

export default function WidgetTab() {
  const [enabled, setEnabled] = useState(true)
  const [domains, setDomains] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [origin, setOrigin] = useState('')

  useEffect(() => {
    fetch('/api/admin/settings').then(async r => {
      const data = await r.json()
      setOrigin(window.location.origin)
      if (data.settings) {
        setEnabled(data.settings.widget_enabled ?? true)
        setDomains(data.settings.widget_allowed_domains ?? '')
        if (!('widget_enabled' in data.settings)) setMsg({ ok: false, text: 'Exécutez d’abord supabase/step3_widget.sql dans Supabase.' })
      }
      setLoaded(true)
    })
  }, [])

  const snippet = `<script src="${origin}/widget.js" defer></script>`

  const save = async () => {
    setSaving(true); setMsg(null)
    const r = await fetch('/api/admin/settings', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ widget_enabled: enabled, widget_allowed_domains: domains }),
    })
    const data = await r.json()
    setSaving(false)
    setMsg(r.ok ? { ok: true, text: 'Réglages du widget enregistrés.' } : { ok: false, text: data.error })
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(snippet); notify.success('Code copié') } catch { notify.error('Copie impossible') }
  }

  if (!loaded) return <p style={{ color: MUTED }}>Chargement…</p>

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)', gap: '20px', alignItems: 'start' }}>
      <div style={{ display: 'grid', gap: '20px' }}>
        <Card style={{ display: 'grid', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 600 }}>Code d’intégration</div>
            <div style={{ fontSize: '12px', color: MUTED, marginTop: '4px' }}>
              Collez cette ligne sur le site de la boutique : une bulle de discussion apparaît en bas à droite.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'stretch' }}>
            <code style={{ flex: 1, padding: '12px', borderRadius: '10px', fontSize: '12.5px', background: 'rgba(0,0,0,0.35)', color: SAND, overflowX: 'auto', whiteSpace: 'nowrap' }}>
              {snippet}
            </code>
            <button onClick={copy} style={ghostButton}><Copy size={14} /> Copier</button>
          </div>
          <div style={{ display: 'grid', gap: '10px' }}>
            {PLATFORMS.map(p => (
              <div key={p.name} style={{ fontSize: '13px' }}>
                <span style={{ fontWeight: 600 }}>{p.name} : </span>
                <span style={{ color: MUTED }}>{p.steps}</span>
              </div>
            ))}
          </div>
          <div style={{ fontSize: '12px', color: MUTED }}>
            Le widget doit être servi depuis une adresse publique (par ex. le site déployé sur Vercel) : en local, il ne fonctionne que sur votre ordinateur.
          </div>
        </Card>

        <Card style={{ display: 'grid', gap: '16px' }}>
          <div style={{ fontSize: '15px', fontWeight: 600 }}>Réglages</div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', cursor: 'pointer' }}>
            <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />
            Widget activé
          </label>
          <Field label="Domaines autorisés" hint="Séparés par des virgules, ex. novastore.ma, novastore.myshopify.com. Laisser vide pour autoriser tous les sites.">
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
      </div>

      <Card style={{ display: 'grid', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ fontSize: '15px', fontWeight: 600 }}>Aperçu</div>
          <a href="/widget" target="_blank" rel="noreferrer" style={{ ...ghostButton, marginLeft: 'auto', textDecoration: 'none' }}>
            <ExternalLink size={13} /> Ouvrir
          </a>
        </div>
        <iframe src="/widget" title="Aperçu du widget" style={{ width: '100%', height: '560px', border: '1px solid rgba(216,203,179,0.3)', borderRadius: '16px', background: '#1E1E1C' }} />
      </Card>
    </div>
  )
}
