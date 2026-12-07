'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Message } from '@/lib/types'
import { Check, Copy, FileText, ThumbsUp, ThumbsDown } from 'lucide-react'
import { t } from '@/lib/i18n'

const SAND = '#D8CBB3'

interface MessageFooterProps {
    message: Message
    onFeedback: (value: 1 | -1 | null) => void
}

// Sources utilisées pour la réponse + boutons de feedback (j'aime / je n'aime pas)
export default function MessageFooter({ message, onFeedback }: MessageFooterProps) {
    const [open, setOpen] = useState<number | null>(null)
    const [saving, setSaving] = useState(false)
    const supabase = createClient()
    const sources = message.sources || []

    const sendFeedback = async (value: 1 | -1) => {
        if (!message.id || saving) return
        const next = message.feedback === value ? null : value
        setSaving(true)
        onFeedback(next)
        const { error } = await supabase.from('messages').update({ feedback: next }).eq('id', message.id)
        if (error) {
            console.error('Error saving feedback:', error)
            onFeedback(message.feedback ?? null)
        } else {
            window.dispatchEvent(new Event('nv-notifications')) // cloche mise à jour tout de suite
        }
        setSaving(false)
    }

    const [copied, setCopied] = useState(false)
    const copy = async () => {
        try { await navigator.clipboard.writeText(message.content); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* presse-papiers indisponible */ }
    }

    const btn = (active: boolean): React.CSSProperties => ({
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer',
        background: active ? 'rgba(216,203,179,0.2)' : 'transparent',
        border: `1px solid ${active ? 'var(--nv-sand-line)' : 'var(--nv-raise-2)'}`,
        color: active ? SAND : 'var(--nv-text-3)',
    })

    return (
        <div style={{ marginTop: '10px' }}>
            {sources.length > 0 && (
                <div style={{ marginBottom: '8px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--nv-text-3)', marginRight: '2px' }}>{t("Sources :")}</span>
                        {sources.map((s, i) => (
                            <button
                                key={i}
                                type="button"
                                aria-expanded={open === i}
                                onClick={() => setOpen(open === i ? null : i)}
                                title={t("Voir le passage utilisé")}
                                style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', padding: '4px 10px', borderRadius: '999px', cursor: 'pointer',
                                    background: open === i ? 'rgba(216,203,179,0.2)' : 'rgba(216,203,179,0.08)',
                                    border: '1px solid rgba(216,203,179,0.3)', color: SAND,
                                }}
                            >
                                <FileText size={12} style={{ flexShrink: 0 }} /> {s.source}{s.page ? ` · p. ${s.page}` : ''}
                            </button>
                        ))}
                    </div>
                    {open !== null && sources[open] && (
                        <div style={{
                            marginTop: '8px', padding: '10px 12px', borderRadius: '10px', fontSize: '12.5px', lineHeight: 1.6,
                            background: 'var(--nv-raise)', border: '1px solid var(--nv-sand-line)', color: 'var(--nv-text-2)',
                        }}>
                            « {sources[open].excerpt}{sources[open].excerpt.length >= 240 ? '…' : ''} »
                        </div>
                    )}
                </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button type="button" aria-label={t("Copier la réponse")} title={t("Copier")} onClick={copy} style={btn(copied)}>
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
                <button type="button" aria-pressed={message.feedback === 1} aria-label={t("Réponse utile")} onClick={() => sendFeedback(1)} style={btn(message.feedback === 1)}>
                    <ThumbsUp size={14} />
                </button>
                <button type="button" aria-pressed={message.feedback === -1} aria-label={t("Réponse pas utile")} onClick={() => sendFeedback(-1)} style={btn(message.feedback === -1)}>
                    <ThumbsDown size={14} />
                </button>
                {message.feedback === -1 && (
                    <span style={{ fontSize: '12px', color: 'var(--nv-text-2)', marginLeft: '4px' }}>
                        Merci ! Pour plus d&apos;aide, contactez notre service client sur WhatsApp.
                    </span>
                )}
            </div>
        </div>
    )
}
