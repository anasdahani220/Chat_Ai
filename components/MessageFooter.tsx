'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Message } from '@/lib/types'
import { FileText, ThumbsUp, ThumbsDown } from 'lucide-react'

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
        }
        setSaving(false)
    }

    const btn = (active: boolean): React.CSSProperties => ({
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: '28px', height: '28px', borderRadius: '8px', cursor: message.id ? 'pointer' : 'default',
        background: active ? 'rgba(216,203,179,0.2)' : 'transparent',
        border: `1px solid ${active ? 'rgba(216,203,179,0.5)' : 'rgba(255,255,255,0.08)'}`,
        color: active ? SAND : 'rgba(255,255,255,0.5)',
        opacity: message.id ? 1 : 0.4,
    })

    return (
        <div style={{ marginTop: '10px', borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '10px' }}>
            {sources.length > 0 && (
                <div style={{ marginBottom: '8px' }}>
                    <div style={{ fontSize: '11px', letterSpacing: '0.5px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', marginBottom: '6px' }}>
                        Sources
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {sources.map((s, i) => (
                            <button
                                key={i}
                                onClick={() => setOpen(open === i ? null : i)}
                                title="Voir le passage utilisé"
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
                            background: 'rgba(0,0,0,0.3)', borderLeft: `3px solid ${SAND}`, color: 'rgba(255,255,255,0.8)',
                        }}>
                            « {sources[open].excerpt}{sources[open].excerpt.length >= 240 ? '…' : ''} »
                        </div>
                    )}
                </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button aria-label="Réponse utile" onClick={() => sendFeedback(1)} style={btn(message.feedback === 1)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 10v12" /><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" /></svg>
                </button>
                <button aria-label="Réponse pas utile" onClick={() => sendFeedback(-1)} style={btn(message.feedback === -1)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 14V2" /><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" /></svg>
                </button>
                {message.feedback === -1 && (
                    <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.55)', marginLeft: '4px' }}>
                        Merci ! Pour plus d&apos;aide, contactez notre service client sur WhatsApp.
                    </span>
                )}
            </div>
        </div>
    )
}
