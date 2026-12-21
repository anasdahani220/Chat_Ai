'use client'

import { useEffect, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Loader2, RotateCcw, Save } from 'lucide-react'
import { DEFAULT_REFUSAL, refusalMessage } from '@/lib/prompt'
import { Card, CardTitle, Field, MUTED, Skeleton, inputStyle } from './ui'
import { t } from '@/lib/i18n'
import { FAKE, FAKE_NAME } from '@/lib/fake-data'

/** Rejoue une courte mise en évidence quand `value` change (l'aperçu « réagit » à la saisie) */
function useFlash(value: string) {
  const [tick, setTick] = useState(0)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setTick(n => n + 1) // eslint-disable-line react-hooks/set-state-in-effect
  }, [value])
  return tick
}

const PLACEHOLDERS = [
  { key: '{whatsapp}', label: 'Numéro WhatsApp' },
  { key: '{horaires}', label: 'Horaires' },
]

type Settings = {
  shop_name: string
  welcome_message: string
  whatsapp: string
  opening_hours: string
  extra_instructions: string
  refusal_message: string
}

const FR_WELCOME = 'Comment puis-je vous aider ?'
const FR_HOURS = 'du lundi au samedi, de 9h à 19h'
/** Valeur par défaut (vide ou texte français d'origine) → affichée dans la langue de l'interface */
const shown = (v: string, fr: string) => (!v.trim() || v === fr ? t(fr) : v)

const EMPTY: Settings = { shop_name: '', welcome_message: '', whatsapp: '', opening_hours: '', extra_instructions: '', refusal_message: '' }

export default function SettingsTab() {
  const [s, setS] = useState<Settings | null>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [saved, setSaved] = useState<Settings | null>(null)
  const refusalRef = useRef<HTMLTextAreaElement>(null)
  const welcomeFlash = useFlash(s?.welcome_message ?? '')
  const refusalFlash = useFlash(s ? `${s.refusal_message}|${s.whatsapp}|${s.opening_hours}` : '')

  useEffect(() => {
    fetch('/api/admin/settings').then(async r => {
      const data = await r.json()
      if (!r.ok) setMsg({ ok: false, text: data.error || r.statusText })
      const loaded = { ...EMPTY, ...(data.settings || {}) }
      setS(loaded); setSaved(loaded)
    })
  }, [])

  const save = async () => {
    if (!s) return
    setSaving(true); setMsg(null)
    const r = await fetch('/api/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) })
    const data = await r.json()
    setSaving(false)
    if (r.ok) setSaved(s)
    setMsg(r.ok ? { ok: true, text: t('Enregistré. L’assistant utilise ces réglages dès la prochaine question.') } : { ok: false, text: /refusal_message/.test(data.error || '') ? 'Exécutez supabase/step5b_refusal.sql dans Supabase.' : data.error })
  }

  if (!s) return <div style={{ display: 'grid', gap: '12px' }} aria-busy="true"><Skeleton h={320} r={16} /></div>
  const set = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setMsg(null); setS({ ...s, [k]: e.target.value }) }
  const dirty = !!saved && (Object.keys(EMPTY) as (keyof Settings)[]).some(k => s[k] !== saved[k])
  const welcome = shown(s.welcome_message, FR_WELCOME)
  const hours = shown(s.opening_hours, FR_HOURS)
  const refusalShown = refusalMessage({ ...s, opening_hours: hours, refusal_message: !s.refusal_message || s.refusal_message === DEFAULT_REFUSAL ? t(DEFAULT_REFUSAL) : s.refusal_message }, t('sur WhatsApp au'), t('sur WhatsApp'))
  const insert = (token: string) => {
    const el = refusalRef.current
    const base = s.refusal_message || DEFAULT_REFUSAL
    const at = el && s.refusal_message ? el.selectionStart : base.length
    setS({ ...s, refusal_message: base.slice(0, at) + token + base.slice(at) })
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + token.length, at + token.length) })
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: '20px', alignItems: 'start' }}>
      <Card style={{ display: 'grid', gap: '18px' }}>
        <CardTitle title={t("Informations de la boutique")} hint={t("Utilisées par l’assistant dans ses réponses.")} />
        <Field label={t("Nom de la boutique")}>
          <input value={s.shop_name} onChange={set('shop_name')} style={inputStyle} />
        </Field>
        <Field label={t("Message d’accueil")} hint={t("Affiché après « Bonjour [prénom], » sur l’écran d’accueil du chat.")}>
          <input value={welcome} onChange={set('welcome_message')} style={inputStyle} />
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
          <Field label={t("Numéro WhatsApp")} hint={t("Ex. +212 6 00 00 00 00")}>
            <input value={s.whatsapp} onChange={set('whatsapp')} style={inputStyle} />
          </Field>
          <Field label={t("Horaires du service client")} hint={t("Ex. du lundi au samedi, de 9h à 19h")}>
            <input value={hours} onChange={set('opening_hours')} style={inputStyle} />
          </Field>
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
            <label htmlFor="refusal" style={{ fontSize: '13px', fontWeight: 500 }}>{t("Réponse quand l’information est absente")}</label>
            {s.refusal_message && (
              <button type="button" onClick={() => setS({ ...s, refusal_message: '' })} style={{ marginLeft: 'auto', background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--nv-sand)', fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <RotateCcw size={12} /> {t('Message par défaut')}
              </button>
            )}
          </div>
          <textarea id="refusal" ref={refusalRef} value={s.refusal_message} onChange={set('refusal_message')} rows={3} maxLength={500}
            placeholder={t(DEFAULT_REFUSAL)} style={{ ...inputStyle, resize: 'vertical', marginTop: '6px', lineHeight: 1.5 }} aria-describedby="refusal-hint" />
          <div id="refusal-hint" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '6px', fontSize: '12.5px', color: MUTED }}>
            {t('Insérer :')}
            {PLACEHOLDERS.map(p => (
              <button key={p.key} type="button" onClick={() => insert(p.key)} className="nv-chip"
                style={{ cursor: 'pointer', color: 'var(--nv-sand)', background: 'var(--nv-sand-soft)', border: '1px solid var(--nv-sand-line)' }}>
                {t(p.label)}
              </button>
            ))}
            <span>{t("· Vide = message par défaut.")}</span>
          </div>
        </div>
        <Field label={t("Consignes supplémentaires")} hint={t("Ex. « Mets en avant l’offre de bienvenue BIENVENUE10 » ou « Tutoie le client ».")}>
          <textarea value={s.extra_instructions} onChange={set('extra_instructions')} rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
        </Field>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button type="button" onClick={save} disabled={saving || !dirty} className="nv-btn nv-btn-primary">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {saving ? t('Enregistrement…') : t('Enregistrer')}
          </button>
          {dirty && !msg && <span role="status" style={{ fontSize: '13px', color: 'var(--nv-warning)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><span aria-hidden style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--nv-warning)' }} /> {t("Modifications non enregistrées")}</span>}
          {msg && (
            <span role={msg.ok ? 'status' : 'alert'} style={{ fontSize: '13px', color: msg.ok ? 'var(--nv-success)' : 'var(--nv-danger)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              {msg.ok ? <CircleCheck size={15} /> : <CircleAlert size={15} />} {msg.text}
            </span>
          )}
        </div>
      </Card>

      <Card style={{ display: 'grid', gap: '12px', position: 'sticky', top: '120px' }}>
        <CardTitle title={t("Aperçu")} hint={t("Mis à jour pendant la saisie.")} />
        <h3 style={{ fontSize: '13px', fontWeight: 500, color: MUTED, margin: 0 }}>{t("Écran d’accueil du chat")}</h3>
        <div key={`w${welcomeFlash}`} className={welcomeFlash ? 'nv-flash' : undefined}
          style={{ padding: '26px 18px 22px', borderRadius: '14px', background: 'var(--nv-ink)', textAlign: 'center', display: 'grid', justifyItems: 'center', gap: '8px' }}>
          <img src="/logo.png" alt="" aria-hidden style={{ width: '40px', height: '40px', borderRadius: '12px' }} />
          <div aria-live="polite" style={{ fontSize: '18px', fontWeight: 650, letterSpacing: '-0.01em', textWrap: 'balance' }}>
            {t('Bonjour')} {FAKE ? FAKE_NAME : 'Anas'}, {(welcome.charAt(0).toLowerCase() + welcome.slice(1)).replace(/ ([?!:;])/g, '\u00a0$1')}
          </div>
          <div style={{ fontSize: '12.5px', color: MUTED }}>{s.shop_name || t('Votre boutique')} · {t('Assistant en ligne')}</div>
        </div>

        <h3 style={{ fontSize: '13px', fontWeight: 500, color: MUTED, margin: '8px 0 0' }}>{t("Réponse quand l’information est absente")}</h3>
        <div style={{ padding: '16px', borderRadius: '14px', background: 'var(--nv-ink)', display: 'grid', gap: '12px' }}>
          <div style={{ alignSelf: 'end', justifySelf: 'end', maxWidth: '85%', padding: '8px 12px', borderRadius: '14px 14px 4px 14px', background: 'var(--nv-sand-soft)', border: '1px solid rgba(216,203,179,0.2)', fontSize: '13.5px' }}>
            {t('Vous livrez le dimanche ?')}
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
            <img src="/logo.png" alt="" aria-hidden style={{ width: '26px', height: '26px', borderRadius: '50%', flexShrink: 0 }} />
            <div key={`r${refusalFlash}`} className={refusalFlash ? 'nv-flash' : undefined} aria-live="polite"
              style={{ padding: '10px 12px', borderRadius: '14px 14px 14px 4px', background: 'var(--nv-raise-2)', border: '1px solid var(--nv-line)', fontSize: '13.5px', lineHeight: 1.55 }}>
              {refusalShown}
            </div>
          </div>
          <p style={{ margin: 0, fontSize: '12px', color: MUTED }}>{t("L’assistant traduit ce message si le client écrit en darija ou en arabe.")}</p>
        </div>
      </Card>
    </div>
  )
}
