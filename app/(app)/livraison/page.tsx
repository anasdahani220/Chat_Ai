'use client'

import { useCallback, useEffect, useState } from 'react'
import { Check, CircleAlert, Loader2, MapPin, Plug, Printer, Star, Trash2, Truck, Unplug, Wifi } from 'lucide-react'
import { PageHeader, Page } from '@/components/app/AppShell'
import { Card, LoadError, MUTED, Skeleton } from '@/components/admin/ui'
import { CARRIERS, carrierCities, type CarrierInfo } from '@/lib/carriers/catalog'
import { confirmToast, notify } from '@/lib/toast'
import { t } from '@/lib/i18n'

type Account = { id: string; enabled: boolean; isDefault: boolean; source: 'db' | 'env' | null; ready: boolean; values: Record<string, string> }

async function call(method: string, body?: unknown, query = '') {
  const r = await fetch('/api/admin/carriers' + query, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(data.error || `Erreur ${r.status}`)
  return data
}

const pill = (bg: string, color: string): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: '5px', height: '24px', padding: '0 9px', borderRadius: '999px',
  fontSize: '12px', fontWeight: 600, background: bg, color, whiteSpace: 'nowrap',
})

export default function DeliveryPage() {
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [tableMissing, setTableMissing] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState('')

  const load = useCallback(() => {
    call('GET').then(d => { setAccounts(d.carriers); setTableMissing(d.tableMissing); setError('') })
      .catch(e => { setError(String(e.message || e)); setAccounts([]) })
  }, [])
  useEffect(() => { load() }, [load])

  const byId = new Map((accounts ?? []).map(a => [a.id, a]))
  const connected = (accounts ?? []).filter(a => a.ready).length

  return (
    <Page>
      <PageHeader title={t('Livraison')} hint={t('Connectez vos sociétés de livraison : expédition en un clic, suivi en direct dans les réponses de l’assistant et tickets.')} />

      {tableMissing && (
        <Card style={{ marginBottom: '16px', display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13.5px' }}>
          <CircleAlert size={18} color="var(--nv-warning)" style={{ flexShrink: 0 }} />
          <span>{t('Exécutez')} <code>supabase/step6_carriers.sql</code> {t('dans Supabase › SQL Editor pour enregistrer vos transporteurs depuis cette page.')}</span>
        </Card>
      )}

      {error ? <LoadError message={error} onRetry={() => { setAccounts(null); load() }} />
        : !accounts ? <div style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>{[0, 1, 2].map(i => <Skeleton key={i} h={190} r={16} />)}</div>
          : (
            <>
              <p style={{ margin: '0 0 14px', fontSize: '13px', color: MUTED }}>
                {connected ? t('{n} transporteur(s) connecté(s).', { n: connected }) : t('Aucun transporteur connecté pour l’instant.')}
              </p>
              <div className="nv-stagger" style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', alignItems: 'start' }}>
                {CARRIERS.filter(c => c.status === 'available').map(c => (
                  <CarrierCard key={c.id} info={c} account={byId.get(c.id)} open={open === c.id}
                    onOpen={() => setOpen(open === c.id ? '' : c.id)} onChange={() => { setOpen(''); load() }} />
                ))}
              </div>
            </>
          )}
    </Page>
  )
}

function CarrierCard({ info, account, open, onOpen, onChange }: {
  info: CarrierInfo; account?: Account; open: boolean; onOpen: () => void; onChange: () => void
}) {
  const soon = info.status === 'soon'
  const ready = !!account?.ready
  const linked = !!account?.source
  const [busy, setBusy] = useState('')
  const local = carrierCities(info.id).length
  // Villes chargées depuis le compte du transporteur (Sendit, Digylog…) dès que des clés sont enregistrées
  const [remote, setRemote] = useState<number | 'loading' | 'error' | null>(null)
  useEffect(() => {
    if (info.cities !== 'api' || !linked || local) { setRemote(null); return }
    let alive = true
    setRemote('loading')
    fetch(`/api/admin/carriers/cities?id=${info.id}`).then(r => r.json())
      .then(d => { if (alive) setRemote(Array.isArray(d.cities) && d.cities.length ? d.cities.length : 'error') })
      .catch(() => { if (alive) setRemote('error') })
    return () => { alive = false }
  }, [info.id, info.cities, linked, local])
  const cities = local || (typeof remote === 'number' ? remote : 0)
  const citiesNote = !cities && info.cities === 'api' && !soon
    ? remote === 'loading' ? t('Chargement des villes…')
      : linked ? t('Villes indisponibles pour l’instant') : t('Villes chargées depuis votre compte')
    : ''

  const act = async (what: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(what)
    try { await fn(); notify.success(ok); onChange() } catch (e) { notify.error(e instanceof Error ? e.message : t('Erreur')) }
    finally { setBusy('') }
  }

  const status = soon ? <span style={pill('var(--nv-raise-2)', MUTED)}>{t('Bientôt')}</span>
    : ready ? <span style={pill('color-mix(in srgb, var(--nv-success) 16%, transparent)', 'var(--nv-success)')}><Check size={12} /> {t('Connecté')}</span>
      : linked ? <span style={pill('var(--nv-raise-2)', MUTED)}>{t('Déconnecté')}</span>
        : <span style={pill('var(--nv-raise-2)', MUTED)}>{t('Non connecté')}</span>

  return (
    <Card hover={soon ? undefined : 'lift'} style={{ display: 'grid', gap: '14px', opacity: soon ? 0.62 : 1, borderColor: account?.isDefault && ready ? 'var(--nv-sand-line)' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {info.logo ? (
          // Tuile claire dans les deux thèmes : les couleurs des logos restent lisibles
          <div aria-hidden style={{
            width: 44, height: 44, borderRadius: 12, flexShrink: 0, display: 'grid', placeItems: 'center', padding: 7,
            background: '#FFFDF9', border: '1px solid var(--nv-line-strong)', boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
          }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={info.logo} alt="" width={30} height={30} style={{ width: 30, height: 30, objectFit: 'contain', display: 'block' }} />
          </div>
        ) : (
          <div aria-hidden style={{
            width: 44, height: 44, borderRadius: 12, flexShrink: 0, display: 'grid', placeItems: 'center',
            background: 'var(--nv-sand-soft)', color: 'var(--nv-sand)', border: '1px solid var(--nv-sand-line)', fontWeight: 700, fontSize: 15,
          }}>{info.name.slice(0, 2).toUpperCase()}</div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 650, fontSize: '15px' }}>{info.name}</span>
            {account?.isDefault && ready && <span style={pill('var(--nv-sand-soft)', 'var(--nv-sand)')}><Star size={11} fill="currentColor" /> {t('Par défaut')}</span>}
          </div>
          <div style={{ fontSize: '12.5px', color: MUTED }}>{info.site}</div>
        </div>
        {status}
      </div>

      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '12.5px', color: MUTED }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Truck size={13} /> {t('Expédition')}</span>
        {info.features.tracking && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Wifi size={13} /> {t('Suivi en direct')}</span>}
        {info.features.labels && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Printer size={13} /> {t('Tickets')}</span>}
        {cities > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><MapPin size={13} /> {t('{n} villes', { n: cities })}</span>}
        {citiesNote && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>{remote === 'loading' ? <Loader2 size={13} className="animate-spin" /> : <MapPin size={13} />} {citiesNote}</span>}
      </div>

      {account?.source === 'env' && (
        <p style={{ margin: 0, fontSize: '12.5px', color: MUTED }}>{t('Identifiants lus depuis .env.local. Enregistrez-les ici pour les gérer depuis l’application.')}</p>
      )}

      {soon ? (
        <p style={{ margin: 0, fontSize: '12.5px', color: MUTED }}>{t('Intégration en préparation.')}</p>
      ) : open ? (
        <CredentialsForm info={info} account={account} onDone={onChange} onCancel={onOpen} />
      ) : (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {ready ? (
            <>
              <button type="button" className="nv-btn" onClick={onOpen}
                style={{ height: '34px', fontSize: '13px', background: 'transparent', color: 'var(--nv-text)', borderColor: 'var(--nv-line-strong)' }}>
                <Plug size={14} /> {t('Modifier')}
              </button>
              {!account?.isDefault && (
                <button type="button" className="nv-btn nv-btn-soft" style={{ height: '34px', fontSize: '13px' }} disabled={!!busy}
                  onClick={() => act('default', () => call('PUT', { id: info.id, isDefault: true }), t('{c} est le transporteur par défaut', { c: info.name }))}>
                  {busy === 'default' ? <Loader2 size={14} className="animate-spin" /> : <Star size={14} />} {t('Par défaut')}
                </button>
              )}
              {/* Déconnecter = désactiver : les identifiants sont gardés, « Connecter » les réactive en un clic */}
              <button type="button" className="nv-btn" disabled={!!busy}
                style={{ height: '34px', fontSize: '13px', background: 'transparent', color: MUTED, marginLeft: 'auto' }}
                onClick={() => act('toggle', () => call('PUT', { id: info.id, enabled: false }), t('{c} déconnecté', { c: info.name }))}>
                {busy === 'toggle' ? <Loader2 size={14} className="animate-spin" /> : <Unplug size={14} />} {t('Déconnecter')}
              </button>
            </>
          ) : linked ? (
            <>
              {/* Identifiants déjà enregistrés : reconnexion directe */}
              <button type="button" className="nv-btn nv-btn-primary" style={{ height: '34px', fontSize: '13px' }} disabled={!!busy}
                onClick={() => act('toggle', () => call('PUT', { id: info.id, enabled: true }), t('{c} connecté', { c: info.name }))}>
                {busy === 'toggle' ? <Loader2 size={14} className="animate-spin" /> : <Plug size={14} />} {t('Connecter')}
              </button>
              <button type="button" className="nv-btn" onClick={onOpen}
                style={{ height: '34px', fontSize: '13px', background: 'transparent', color: 'var(--nv-text)', borderColor: 'var(--nv-line-strong)' }}>
                {t('Modifier les identifiants')}
              </button>
              {account?.source === 'db' && (
                <button type="button" className="nv-btn" disabled={!!busy}
                  style={{ height: '34px', fontSize: '13px', background: 'transparent', color: MUTED, marginLeft: 'auto' }}
                  onClick={async () => {
                    if (!await confirmToast(t('Supprimer les identifiants de {c} ?', { c: info.name }), { description: t('Les colis déjà expédiés gardent leur numéro de suivi.'), confirmLabel: t('Supprimer') })) return
                    act('remove', () => call('DELETE', undefined, `?id=${info.id}`), t('Identifiants de {c} supprimés', { c: info.name }))
                  }}>
                  {busy === 'remove' ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} {t('Supprimer')}
                </button>
              )}
            </>
          ) : (
            <button type="button" className="nv-btn nv-btn-primary" onClick={onOpen} style={{ height: '34px', fontSize: '13px' }}>
              <Plug size={14} /> {t('Connecter')}
            </button>
          )}
        </div>
      )}
    </Card>
  )
}

function CredentialsForm({ info, account, onDone, onCancel }: { info: CarrierInfo; account?: Account; onDone: () => void; onCancel: () => void }) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(info.fields.map(f => [f.key, f.secret ? '' : account?.values[f.key] ?? ''])))
  const [busy, setBusy] = useState<'' | 'test' | 'save'>('')
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const hasSaved = (key: string) => !!account?.values[key]

  const credentials = () => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]))
  const test = async () => {
    setBusy('test'); setResult(null)
    try { await call('POST', { id: info.id, credentials: credentials() }); setResult({ ok: true, text: t('Connexion réussie') }) }
    catch (e) { setResult({ ok: false, text: e instanceof Error ? e.message : t('Erreur') }) }
    finally { setBusy('') }
  }
  const save = async () => {
    setBusy('save'); setResult(null)
    try {
      await call('PUT', { id: info.id, credentials: credentials(), enabled: true })
      notify.success(t('{c} connecté', { c: info.name })); onDone()
    } catch (e) { setResult({ ok: false, text: e instanceof Error ? e.message : t('Erreur') }); setBusy('') }
  }

  return (
    <form onSubmit={e => { e.preventDefault(); save() }} onKeyDown={e => { if (e.key === 'Escape') onCancel() }} style={{ display: 'grid', gap: '10px' }}>
      {info.fields.map(f => (
        <div key={f.key}>
          <label htmlFor={`${info.id}-${f.key}`} className="nv-label" style={{ display: 'block', fontSize: '13px', fontWeight: 500, marginBottom: '6px' }}>{t(f.label)}</label>
          <input id={`${info.id}-${f.key}`} className="nv-field" style={{ height: '40px', width: '100%' }} autoComplete="off"
            type={f.secret ? 'password' : 'text'} value={values[f.key]} onChange={e => setValues(v => ({ ...v, [f.key]: e.target.value }))}
            placeholder={f.secret && hasSaved(f.key) ? t('{m} · laisser vide pour garder', { m: account!.values[f.key] }) : f.placeholder ? t(f.placeholder) : ''} />
          {f.hint && <p style={{ margin: '5px 0 0', fontSize: '12px', color: MUTED }}>{t(f.hint)}</p>}
        </div>
      ))}
      {info.help && <p style={{ margin: 0, fontSize: '12.5px', color: MUTED }}>{t('Où les trouver :')} {t(info.help)}</p>}
      {result && (
        <p role="status" style={{ margin: 0, fontSize: '13px', display: 'flex', gap: '6px', alignItems: 'center', color: result.ok ? 'var(--nv-success)' : 'var(--nv-danger)' }}>
          {result.ok ? <Check size={14} /> : <CircleAlert size={14} />} {result.text}
        </p>
      )}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button type="submit" className="nv-btn nv-btn-primary" style={{ height: '34px', fontSize: '13px' }} disabled={!!busy}>
          {busy === 'save' ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {t('Enregistrer')}
        </button>
        <button type="button" className="nv-btn nv-btn-soft" style={{ height: '34px', fontSize: '13px' }} disabled={!!busy} onClick={test}>
          {busy === 'test' ? <Loader2 size={14} className="animate-spin" /> : <Wifi size={14} />} {t('Tester la connexion')}
        </button>
        <button type="button" className="nv-btn" style={{ height: '34px', fontSize: '13px', background: 'transparent', color: MUTED, marginLeft: 'auto' }} onClick={onCancel} disabled={!!busy}>
          {t('Annuler')}
        </button>
      </div>
    </form>
  )
}
