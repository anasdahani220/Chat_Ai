'use client'

import { useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, Save } from 'lucide-react'
import { Card, Field, MUTED, SAND, inputStyle, primaryButton } from './ui'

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

  if (!s) return <p style={{ color: MUTED }}>Chargement…</p>
  const set = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setS({ ...s, [k]: e.target.value })
  const refusal = `Je n'ai pas cette information. Contactez notre service client ${s.whatsapp ? `sur WhatsApp au ${s.whatsapp}` : 'sur WhatsApp'} ${s.opening_hours}.`

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: '20px', alignItems: 'start' }}>
      <Card style={{ display: 'grid', gap: '18px' }}>
        <div>
          <div style={{ fontSize: '15px', fontWeight: 600 }}>Personnalisation</div>
          <div style={{ fontSize: '12px', color: MUTED, marginTop: '4px' }}>Ces informations sont utilisées par l’assistant dans ses réponses.</div>
        </div>
        <Field label="Nom de la boutique">
          <input value={s.shop_name} onChange={set('shop_name')} style={inputStyle} />
        </Field>
        <Field label="Message d’accueil" hint="Affiché après « Bonjour [prénom] ! » sur l’écran d’accueil du chat.">
          <input value={s.welcome_message} onChange={set('welcome_message')} style={inputStyle} />
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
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
        <div style={{ fontSize: '15px', fontWeight: 600 }}>Aperçu</div>
        <div style={{ fontSize: '12px', color: MUTED }}>Écran d’accueil</div>
        <div style={{ padding: '14px', borderRadius: '12px', background: 'rgba(0,0,0,0.3)', fontSize: '14px', textAlign: 'center', color: 'rgba(255,255,255,0.75)' }}>
          Bonjour Anas ! {s.welcome_message}
        </div>
        <div style={{ fontSize: '12px', color: MUTED }}>Réponse quand l’information est absente</div>
        <div style={{ padding: '14px', borderRadius: '12px', background: 'rgba(0,0,0,0.3)', fontSize: '14px', color: 'rgba(255,255,255,0.85)', lineHeight: 1.6 }}>
          {refusal}
        </div>
      </Card>
    </div>
  )
}
