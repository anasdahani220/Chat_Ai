'use client'

import { useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, Loader2, Save } from 'lucide-react'
import { BORDER, Card, CardTitle, Field, MUTED, Skeleton, inputStyle } from './ui'

type Settings = {
  shop_name: string
  welcome_message: string
  whatsapp: string
  opening_hours: string
  extra_instructions: string
}

const EMPTY: Settings = { shop_name: '', welcome_message: '', whatsapp: '', opening_hours: '', extra_instructions: '' }

export default function SettingsTab() {
  const [s, setS] = useState<Settings | null>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    fetch('/api/admin/settings').then(async r => {
      const data = await r.json()
      if (!r.ok) setMsg({ ok: false, text: data.error || r.statusText })
      setS({ ...EMPTY, ...(data.settings || {}) })
    })
  }, [])

  const save = async () => {
    if (!s) return
    setSaving(true); setMsg(null)
    const r = await fetch('/api/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) })
    const data = await r.json()
    setSaving(false)
    setMsg(r.ok ? { ok: true, text: 'Paramètres enregistrés. L’assistant les utilise dès la prochaine question.' } : { ok: false, text: data.error })
  }

  if (!s) return <div style={{ display: 'grid', gap: '12px' }} aria-busy="true"><Skeleton h={320} r={16} /></div>
  const set = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setS({ ...s, [k]: e.target.value })
  const refusal = `Je n'ai pas cette information. Contactez notre service client ${s.whatsapp ? `sur WhatsApp au ${s.whatsapp}` : 'sur WhatsApp'} ${s.opening_hours}.`

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: '20px', alignItems: 'start' }}>
      <Card style={{ display: 'grid', gap: '18px' }}>
        <CardTitle title="Personnalisation" hint="Ces informations sont utilisées par l’assistant dans ses réponses." />
        <Field label="Nom de la boutique">
          <input value={s.shop_name} onChange={set('shop_name')} style={inputStyle} />
        </Field>
        <Field label="Message d’accueil" hint="Affiché après « Bonjour [prénom], » sur l’écran d’accueil du chat.">
          <input value={s.welcome_message} onChange={set('welcome_message')} style={inputStyle} />
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
          <Field label="Numéro WhatsApp" hint="Ex. +212 6 00 00 00 00">
            <input value={s.whatsapp} onChange={set('whatsapp')} style={inputStyle} />
          </Field>
          <Field label="Horaires du service client" hint="Ex. du lundi au samedi, de 9h à 19h">
            <input value={s.opening_hours} onChange={set('opening_hours')} style={inputStyle} />
          </Field>
        </div>
        <Field label="Consignes supplémentaires" hint="Ex. « Mets en avant l’offre de bienvenue BIENVENUE10 » ou « Tutoie le client ».">
          <textarea value={s.extra_instructions} onChange={set('extra_instructions')} rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
        </Field>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button type="button" onClick={save} disabled={saving} className="nv-btn nv-btn-primary">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          {msg && (
            <span role={msg.ok ? 'status' : 'alert'} style={{ fontSize: '13px', color: msg.ok ? 'var(--nv-success)' : 'var(--nv-danger)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              {msg.ok ? <CircleCheck size={15} /> : <CircleAlert size={15} />} {msg.text}
            </span>
          )}
        </div>
      </Card>

      <Card style={{ display: 'grid', gap: '12px', position: 'sticky', top: '120px' }}>
        <CardTitle title="Aperçu" hint="Mis à jour pendant la saisie." />
        <h3 style={{ fontSize: '13px', fontWeight: 500, color: MUTED, margin: 0 }}>Écran d’accueil</h3>
        <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--nv-ink)', border: BORDER, fontSize: '16px', fontWeight: 600, textAlign: 'center' }}>
          Bonjour Anas, {s.welcome_message.charAt(0).toLowerCase() + s.welcome_message.slice(1)}
        </div>
        <h3 style={{ fontSize: '13px', fontWeight: 500, color: MUTED, margin: '6px 0 0' }}>Réponse quand l’information est absente</h3>
        <div style={{ padding: '14px', borderRadius: '12px', background: 'var(--nv-ink)', border: BORDER, fontSize: '14px', color: 'var(--nv-text)', lineHeight: 1.6 }}>
          {refusal}
        </div>
      </Card>
    </div>
  )
}
