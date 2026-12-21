'use client'

import { useEffect, useRef, useState } from 'react'
import { PorterlyTile } from '@/components/PorterlyLogo'
import Composer from '@/components/Composer'
import { PackageSearch, ShoppingBag, Truck, RotateCcw } from 'lucide-react'
import { useChatContext } from '@/lib/ChatContext'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Message, Source } from '@/lib/types'
import MessageFooter from '@/components/MessageFooter'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { t } from '@/lib/i18n'

interface ChatViewProps {
    sessionId?: string
}

const ERROR_TEXT = 'Désolé, la réponse n’a pas pu être générée. Réessayez dans un instant.'

// Exemples de l'écran d'accueil : ils montrent ce que l'assistant sait faire
const SUGGESTIONS = [
    { icon: Truck, text: 'Combien coûte la livraison à Agadir ?' },
    { icon: ShoppingBag, text: 'Quels sacs avez-vous en noir ?' },
    { icon: PackageSearch, text: 'Où en est ma commande ?' },
    { icon: RotateCcw, text: 'Comment retourner un article ?' },
]

const md = {
    h1: ({ children }: { children?: React.ReactNode }) => <h3 style={{ fontSize: '16px', fontWeight: 650, margin: '14px 0 6px' }}>{children}</h3>,
    h2: ({ children }: { children?: React.ReactNode }) => <h3 style={{ fontSize: '15px', fontWeight: 650, margin: '12px 0 6px' }}>{children}</h3>,
    h3: ({ children }: { children?: React.ReactNode }) => <h4 style={{ fontSize: '14.5px', fontWeight: 600, margin: '10px 0 4px' }}>{children}</h4>,
    p: ({ children }: { children?: React.ReactNode }) => <p style={{ margin: '6px 0', lineHeight: 1.65 }}>{children}</p>,
    ul: ({ children }: { children?: React.ReactNode }) => <ul style={{ paddingLeft: '20px', margin: '6px 0', listStyle: 'disc' }}>{children}</ul>,
    ol: ({ children }: { children?: React.ReactNode }) => <ol style={{ paddingLeft: '20px', margin: '6px 0', listStyle: 'decimal' }}>{children}</ol>,
    li: ({ children }: { children?: React.ReactNode }) => <li style={{ margin: '3px 0', lineHeight: 1.6 }}>{children}</li>,
    strong: ({ children }: { children?: React.ReactNode }) => <strong style={{ fontWeight: 650, color: 'var(--nv-sand-hi)' }}>{children}</strong>,
    a: ({ children, href }: { children?: React.ReactNode; href?: string }) => <a href={href} target="_blank" rel="noreferrer" style={{ color: 'var(--nv-sand)', textDecoration: 'underline' }}>{children}</a>,
    code: ({ children }: { children?: React.ReactNode }) => <code style={{ background: 'var(--nv-code-bg)', padding: '1px 6px', borderRadius: '6px', fontSize: '13px', fontFamily: 'var(--font-geist-mono), ui-monospace, monospace', color: 'var(--nv-sand)' }}>{children}</code>,
    blockquote: ({ children }: { children?: React.ReactNode }) => <blockquote style={{ border: '1px solid var(--nv-line)', background: 'var(--nv-raise)', borderRadius: '10px', padding: '8px 12px', margin: '8px 0', color: 'var(--nv-text-2)' }}>{children}</blockquote>,
    table: ({ children }: { children?: React.ReactNode }) => <div style={{ overflowX: 'auto', margin: '8px 0' }}><table className="nv-num" style={{ borderCollapse: 'collapse', fontSize: '13px', width: '100%' }}>{children}</table></div>,
    th: ({ children }: { children?: React.ReactNode }) => <th style={{ textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid var(--nv-line-strong)', color: 'var(--nv-text-2)', fontWeight: 600 }}>{children}</th>,
    td: ({ children }: { children?: React.ReactNode }) => <td style={{ padding: '6px 10px', borderBottom: '1px solid var(--nv-line)' }}>{children}</td>,
}

export default function ChatView({ sessionId }: ChatViewProps) {
    const { userName, userId, setSessions } = useChatContext()
    const [messages, setMessages] = useState<Message[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [loadingMessages, setLoadingMessages] = useState(false)
    const [welcome, setWelcome] = useState('Comment puis-je vous aider ?')
    const shownWelcome = welcome === 'Comment puis-je vous aider ?' ? t(welcome) : welcome
    const messagesEndRef = useRef<HTMLDivElement>(null)
    const pathname = usePathname()
    const createdSession = useRef<string | undefined>(undefined)
    const supabase = createClient()

    // Retour sur /tester (nouveau test) alors qu'un test créé sur place est affiché : repartir de zéro
    useEffect(() => {
        if (!sessionId && pathname === '/tester' && createdSession.current) {
            createdSession.current = undefined
            setMessages([])
        }
    }, [pathname, sessionId])

    // Load messages from Supabase when sessionId changes
    useEffect(() => {
        if (!sessionId) {
            setMessages([])
            return
        }

        const loadMessages = async () => {
            setLoadingMessages(true)
            const { data, error } = await supabase
                .from('messages')
                .select('*')
                .eq('session_id', sessionId)
                .order('created_at', { ascending: true })

            if (error) console.error('Error loading messages:', error)
            else setMessages(data || [])

            setLoadingMessages(false)
        }
        loadMessages()
    }, [sessionId])

    // Message d'accueil personnalisé (panneau d'administration > Personnalisation)
    useEffect(() => {
        supabase.from('shop_settings').select('welcome_message').eq('id', 1).maybeSingle()
            .then(({ data }) => { if (data?.welcome_message) setWelcome(data.welcome_message) })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, isLoading])

    const handleMessages = async (message: string) => {
        let currentSessionId = sessionId ?? createdSession.current

        // If on home page (no session yet), create one first
        if (!currentSessionId) {
            const title = message.slice(0, 40) + (message.length > 40 ? '...' : '')
            const { data: newSession, error } = await supabase
                .from('chat_sessions')
                .insert({
                    user_id: userId,
                    title,
                    session_id: crypto.randomUUID(),
                })
                .select()
                .single()

            if (error || !newSession) {
                console.error('Error creating session:', error)
                return
            }

            currentSessionId = newSession.id
            setSessions(prev => [newSession, ...prev])
            // Pas de router.push : changer de page démonterait ChatView et perdrait la réponse en cours de flux
            createdSession.current = currentSessionId
            window.history.replaceState(null, '', `/tester/${currentSessionId}`)
        }

        // Save user message to DB
        const userMessage: Message = { role: 'user', content: message }
        const optimistic = [...messages, userMessage]
        setMessages(optimistic)
        setIsLoading(true)

        const { error: insertError } = await supabase
            .from('messages')
            .insert({
                session_id: currentSessionId,
                role: 'user',
                content: message,
            })

        if (insertError) {
            console.error('Error saving user message:', insertError)
            setIsLoading(false)
            return
        }

        // If this is the first message, update session title
        if (messages.length === 0) {
            const title = message.slice(0, 40) + (message.length > 40 ? '...' : '')
            await supabase
                .from('chat_sessions')
                .update({ title, updated_at: new Date().toISOString() })
                .eq('id', currentSessionId)

            setSessions(prev => prev.map(s =>
                s.id === currentSessionId ? { ...s, title } : s
            ))
        }

        // Envoi à l'assistant (réponse en flux)
        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message,
                    sessionId: currentSessionId,
                }),
            })

            if (!res.ok || !res.body) {
                const errBody = await res.text().catch(() => '')
                // Page d'erreur HTML de Next : on garde seulement le code (le détail est dans le terminal)
                const detail = errBody.trimStart().startsWith('<') ? 'erreur serveur, voir le terminal' : errBody.slice(0, 300)
                throw new Error(`Réponse impossible (${res.status}) : ${detail || 'pas de contenu'}`)
            }

            const assistantId = res.headers.get('x-message-id') || undefined
            let sources: Source[] = []
            try { sources = JSON.parse(decodeURIComponent(res.headers.get('x-sources') || '%5B%5D')) } catch { sources = [] }

            const reader = res.body.getReader()
            const decoder = new TextDecoder()
            let fullReply = ''
            let assistantStarted = false

            while (true) {
                const { done, value } = await reader.read()
                if (done) break

                fullReply += decoder.decode(value, { stream: true })

                if (!assistantStarted) {
                    assistantStarted = true
                    setMessages(prev => [...prev, { id: assistantId, role: 'assistant', content: fullReply, sources, feedback: null }])
                } else {
                    setMessages(prev => {
                        const updated = [...prev]
                        updated[updated.length - 1] = { ...updated[updated.length - 1], content: fullReply }
                        return updated
                    })
                }
            }

            // Flux vide : le modèle n'a rien renvoyé (clé, quota ou modèle invalide côté serveur)
            if (!assistantStarted) {
                throw new Error(t('Réponse vide du modèle : voir le terminal du serveur (npm run dev)'))
            }

            await supabase
                .from('chat_sessions')
                .update({ updated_at: new Date().toISOString() })
                .eq('id', currentSessionId)

        } catch (error) {
            console.error('Error:', error)
            setMessages(prev => {
                const last = prev[prev.length - 1]
                if (last?.role === 'assistant') {
                    const updated = [...prev]
                    updated[updated.length - 1] = { role: 'assistant', content: ERROR_TEXT }
                    return updated
                }
                return [...prev, { role: 'assistant', content: ERROR_TEXT }]
            })
            } finally {
                setIsLoading(false)
            }
        }

        const lastIsStreamingAssistant = isLoading && messages[messages.length - 1]?.role === 'assistant'
        const avatar = (
            <PorterlyTile size={30} style={{ flexShrink: 0, marginTop: '2px' }} />
        )

        return (
            <>
                <div style={{ flex: 1, overflowY: 'auto', padding: '28px 16px 12px' }} aria-live="polite" aria-busy={isLoading}>
                    <div style={{ maxWidth: '720px', margin: t('0 auto') }}>
                        {loadingMessages && (
                            <div style={{ display: 'grid', gap: '18px' }} aria-label={t("Chargement de la conversation")}>
                                {[70, 45, 60].map((w, i) => (
                                    <div key={i} style={{ height: '44px', width: `${w}%`, borderRadius: '14px', background: 'var(--nv-raise)', justifySelf: i % 2 ? 'end' : 'start' }} />
                                ))}
                            </div>
                        )}

                        {!loadingMessages && messages.length === 0 && !isLoading && (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 'min(12vh, 96px)', gap: '6px', textAlign: 'center' }}>
                                <PorterlyTile size={56} className="nv-pop-in" style={{ marginBottom: '14px' }} />
                                <h2 style={{ fontSize: '24px', fontWeight: 650, letterSpacing: '-0.02em', margin: 0, color: 'var(--nv-text)', textWrap: 'balance' }}>
                                    {t('Bonjour')}{userName ? ` ${userName}` : ''}, {(shownWelcome.charAt(0).toLowerCase() + shownWelcome.slice(1)).replace(/ ([?!:;])/g, '\u00a0$1')}
                                </h2>
                                <p style={{ margin: '0 0 26px', fontSize: '14px', color: 'var(--nv-text-2)', maxWidth: '46ch' }}>
                                    {t('Livraison, produits, commandes, retours : je réponds à partir des informations de la boutique.')}
                                </p>
                                <div className="nv-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '10px', width: '100%', maxWidth: '600px' }}>
                                    {SUGGESTIONS.map(({ icon: Icon, text }) => (
                                        <button key={text} type="button" className="nv-suggestion" onClick={() => handleMessages(t(text))}>
                                            <Icon size={16} /> {t(text)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
                            {messages.map((msg, i) => msg.role === 'user' ? (
                                <div key={msg.id || i} className="nv-msg-in" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                    <div style={{
                                        maxWidth: 'min(78%, 560px)', padding: '10px 16px', borderRadius: '18px 18px 6px 18px',
                                        background: 'var(--nv-sand-soft)', border: '1px solid rgba(216,203,179,0.2)',
                                        color: 'var(--nv-text)', fontSize: '14.5px', lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
                                    }}>
                                        {msg.content}
                                    </div>
                                </div>
                            ) : (
                                <div key={msg.id || i} className="nv-msg-in" style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                    {avatar}
                                    <div style={{ flex: 1, minWidth: 0, fontSize: '14.5px', color: 'var(--nv-text)', overflowWrap: 'anywhere' }}>
                                        {msg.content === ERROR_TEXT ? (
                                            <div role="alert" style={{
                                                padding: '10px 14px', borderRadius: '12px', fontSize: '14px',
                                                background: 'rgba(240,138,128,0.1)', border: '1px solid rgba(240,138,128,0.3)', color: 'var(--nv-danger)',
                                            }}>{t(ERROR_TEXT)}</div>
                                        ) : (
                                            <ReactMarkdown remarkPlugins={[remarkGfm]} components={md}>{msg.content}</ReactMarkdown>
                                        )}
                                        {msg.content !== ERROR_TEXT && !(lastIsStreamingAssistant && i === messages.length - 1) && (
                                            <MessageFooter
                                                message={msg}
                                                onFeedback={value => setMessages(prev => prev.map((m, j) => j === i ? { ...m, feedback: value } : m))}
                                            />
                                        )}
                                    </div>
                                </div>
                            ))}

                            {isLoading && !lastIsStreamingAssistant && (
                                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                    {avatar}
                                    <div className="nv-typing" style={{ display: 'flex', gap: '5px', padding: '8px 0' }} aria-label={t("L’assistant écrit")}>
                                        <span /><span /><span />
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>
                    </div>
                </div>

                <div style={{ flexShrink: 0, padding: '8px 16px 20px' }}>
                    <div style={{ maxWidth: '720px', margin: t('0 auto') }}>
                        <Composer onSend={handleMessages} busy={isLoading} />
                        <p style={{ margin: '8px 0 0', textAlign: 'center', fontSize: '11.5px', color: 'var(--nv-text-3)' }}>
                            {t('Réponses générées par IA à partir des documents de la boutique. Vérifiez les informations importantes.')}
                        </p>
                    </div>
                </div>
            </>
        )
    }
