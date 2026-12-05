'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Loader2, Mic, Square } from 'lucide-react'
import { notify } from '@/lib/toast'
import { t } from '@/lib/i18n'

const MAX = 2000

/**
 * Zone de saisie du chat : texte (Entrée pour envoyer, Maj+Entrée pour un retour à la ligne)
 * et message vocal (enregistré, transcrit par /api/transcribe puis envoyé).
 * Seules les actions réellement prises en charge par l'assistant sont proposées.
 */
export default function Composer({ onSend, busy, placeholder = t('Posez votre question…') }: {
  onSend: (text: string) => void
  busy: boolean
  placeholder?: string
}) {
  const [text, setText] = useState('')
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const startedRef = useRef(0)

  // Hauteur automatique du champ
  useEffect(() => {
    const el = areaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`
  }, [text])

  useEffect(() => {
    if (!recording) return
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedRef.current) / 1000)), 250)
    return () => clearInterval(timer)
  }, [recording])

  const send = () => {
    const value = text.trim()
    if (!value || busy) return
    onSend(value)
    setText('')
    areaRef.current?.focus()
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
      const rec = new MediaRecorder(stream, { mimeType })
      chunksRef.current = []
      rec.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      rec.onstop = async () => {
        stream.getTracks().forEach(track => track.stop())
        const duration = (Date.now() - startedRef.current) / 1000
        const blob = new Blob(chunksRef.current, { type: rec.mimeType })
        if (duration < 1 || !blob.size) return notify.error(t('Message vocal trop court'))
        await transcribe(blob)
      }
      rec.start()
      recorderRef.current = rec
      startedRef.current = Date.now()
      setSeconds(0)
      setRecording(true)
    } catch {
      notify.error(t('Micro inaccessible : autorisez-le dans votre navigateur.'))
    }
  }

  const stopRecording = () => {
    recorderRef.current?.stop()
    recorderRef.current = null
    setRecording(false)
  }

  const transcribe = async (blob: Blob) => {
    setTranscribing(true)
    try {
      const form = new FormData()
      form.append('audio', blob, blob.type.includes('webm') ? 'message.webm' : 'message.mp4')
      const res = await fetch('/api/transcribe', { method: 'POST', body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || `Erreur ${res.status}`)
      const value = String(data.text ?? '').trim()
      if (value) onSend(value)
      else notify.error(t('Aucune parole détectée'))
    } catch (e) {
      notify.error(t('Transcription impossible : {e}', { e: e instanceof Error ? e.message : t('erreur inconnue') }))
    } finally {
      setTranscribing(false)
    }
  }

  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <form className="nv-composer" onSubmit={e => { e.preventDefault(); send() }}>
      {recording ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '36px', color: 'var(--nv-text-2)', fontSize: '14px' }} aria-live="polite">
          <span className="nv-rec-dot" aria-hidden /> {t("Enregistrement…")} <span className="nv-num">{mmss}</span>
        </div>
      ) : (
        <textarea
          ref={areaRef}
          rows={1}
          value={text}
          maxLength={MAX}
          disabled={transcribing}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() }
          }}
          placeholder={transcribing ? t('Transcription du message vocal…') : placeholder}
          aria-label={t("Votre message")}
        />
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span className="nv-composer-hint" style={{ fontSize: '12px', color: 'var(--nv-text-3)' }}>
          {text.length > MAX - 200 ? <span className="nv-num">{text.length}/{MAX}</span> : t('Entrée pour envoyer · Maj+Entrée pour aller à la ligne')}
        </span>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px' }}>
          {recording ? (
            <button type="button" className="nv-icon-btn" onClick={stopRecording} aria-label={t("Arrêter et envoyer le message vocal")}
              style={{ color: 'var(--nv-danger)' }}>
              <Square size={16} fill="currentColor" />
            </button>
          ) : (
            <button type="button" className="nv-icon-btn" onClick={startRecording} disabled={busy || transcribing}
              aria-label={t("Envoyer un message vocal")} title={t("Message vocal")}>
              {transcribing ? <Loader2 size={18} className="animate-spin" /> : <Mic size={18} />}
            </button>
          )}
          <button type="submit" className="nv-send" disabled={busy || recording || transcribing || !text.trim()} aria-label={t("Envoyer")}>
            {busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} />}
          </button>
        </div>
      </div>
    </form>
  )
}
