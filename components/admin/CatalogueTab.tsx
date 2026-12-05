'use client'

import { useEffect, useState } from 'react'
import { Check, CircleAlert, Loader2, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { confirmToast } from '@/lib/toast'
import { Card, CardTitle, MUTED, SAND, Skeleton, inputStyle } from './ui'
import { locale, t } from '@/lib/i18n'

type Product = {
  id?: string
  ref: string
  name: string
  price: number | string
  colors: string
  sizes: string
  description: string
  in_stock: boolean
}

const EMPTY: Product = { ref: '', name: '', price: '', colors: '', sizes: '', description: '', in_stock: true }

export default function CatalogueTab() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [editing, setEditing] = useState<Product | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    fetch('/api/admin/products').then(async r => {
      const data = await r.json()
      if (!r.ok) setError(data.error || r.statusText)
      else setProducts(data.products)
    })
  }, [])

  const save = async () => {
    if (!editing) return
    setBusy(true); setError('')
    const r = await fetch('/api/admin/products', {
      method: editing.id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editing),
    })
    const data = await r.json()
    setBusy(false)
    if (!r.ok) { setError(data.error); return }
    setProducts(prev => {
      const list = prev || []
      const next = editing.id ? list.map(p => p.id === data.product.id ? data.product : p) : [...list, data.product]
      return next.sort((a, b) => a.ref.localeCompare(b.ref))
    })
    setEditing(null)
  }

  const remove = async (p: Product) => {
    if (!p.id || !(await confirmToast(t('Supprimer {ref} ?', { ref: p.ref }), { description: t('{name} sera retiré du catalogue.', { name: p.name }), confirmLabel: t('Supprimer') }))) return
    const r = await fetch(`/api/admin/products?id=${p.id}`, { method: 'DELETE' })
    if (!r.ok) { setError((await r.json()).error); return }
    setProducts(prev => (prev || []).filter(x => x.id !== p.id))
  }

  const set = (k: keyof Product) => (e: React.ChangeEvent<HTMLInputElement>) =>
    editing && setEditing({ ...editing, [k]: k === 'in_stock' ? e.target.checked : e.target.value })

  const small: React.CSSProperties = { ...inputStyle, padding: '7px 9px', fontSize: '13px' }
  // Entrée enregistre, Échap annule (édition en ligne)
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); save() }
    if (e.key === 'Escape') { setEditing(null); setError('') }
  }

  const editRow = (key: string) => editing && (
    <tr key={key} style={{ background: 'var(--nv-sand-soft)' }} onKeyDown={keys}>
      <td><input value={editing.ref} onChange={set('ref')} placeholder={t("NV-701")} style={small} aria-label={t("Référence")} autoFocus /></td>
      <td><input value={editing.name} onChange={set('name')} placeholder={t("Nom du produit")} style={small} aria-label={t("Nom du produit")} /></td>
      <td><input value={editing.price} onChange={set('price')} placeholder="0" inputMode="decimal" style={{ ...small, width: '84px' }} aria-label={t("Prix en dirhams")} /></td>
      <td><input value={editing.colors} onChange={set('colors')} placeholder={t("Noir, beige")} style={small} aria-label={t("Couleurs")} /></td>
      <td><input value={editing.sizes} onChange={set('sizes')} placeholder={t("36 à 41")} style={small} aria-label={t("Tailles")} /></td>
      <td style={{ textAlign: 'center' }}><input type="checkbox" checked={editing.in_stock} onChange={set('in_stock')} aria-label={t("En stock")} /></td>
      <td style={{ whiteSpace: 'nowrap', textAlign: 'right', paddingRight: 0 }}>
        <button type="button" onClick={save} disabled={busy} className="nv-icon-btn" style={{ color: 'var(--nv-success)' }} aria-label={t("Enregistrer le produit")} title={t("Enregistrer (Entrée)")}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={16} />}
        </button>
        <button type="button" onClick={() => { setEditing(null); setError('') }} className="nv-icon-btn" aria-label={t("Annuler")} title={t("Annuler (Échap)")}><X size={16} /></button>
      </td>
    </tr>
  )

  const shown = (products || []).filter(p => !query || `${p.ref} ${p.name} ${p.colors}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <Card>
      <CardTitle title={t("Produits")} hint={products ? t(products.length > 1 ? '{n} produits' : '{n} produit', { n: products.length }) : undefined}
        action={
          <button type="button" onClick={() => { setEditing({ ...EMPTY }); setError('') }} disabled={!!editing} className="nv-btn nv-btn-primary">
            <Plus size={15} /> {t('Ajouter un produit')}
          </button>
        } />
      {products && products.length > 6 && (
        <div style={{ position: 'relative', maxWidth: '320px', marginBottom: '12px' }}>
          <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--nv-text-3)' }} />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder={t("Rechercher une référence, un nom…")} aria-label={t("Rechercher dans le catalogue")}
            className="nv-field" style={{ height: '38px', paddingLeft: '34px', fontSize: '13.5px' }} />
        </div>
      )}
      {error && <p role="alert" style={{ fontSize: '13px', color: 'var(--nv-danger)', display: 'flex', alignItems: 'center', gap: '6px' }}><CircleAlert size={15} /> {error}</p>}
      {!products ? <div style={{ display: 'grid', gap: '10px' }}><Skeleton h={40} /><Skeleton h={40} /><Skeleton h={40} /></div> : (
        <div style={{ overflowX: 'auto' }}>
          <table className="nv-table">
            <thead>
              <tr>
                <th>{t("Référence")}</th><th>{t("Produit")}</th><th>{t("Prix (DH)")}</th><th>{t("Couleurs")}</th><th>{t("Tailles")}</th>
                <th style={{ textAlign: 'center' }}>{t("Stock")}</th><th><span className="sr-only">{t("Actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {editing && !editing.id && editRow('new')}
              {shown.map(p => editing?.id === p.id ? editRow(p.id!) : (
                <tr key={p.id}>
                  <td style={{ color: SAND, fontWeight: 600 }}>{p.ref}</td>
                  <td>{p.name}</td>
                  <td>{Number(p.price).toLocaleString(locale())}</td>
                  <td style={{ color: MUTED }}>{p.colors || '—'}</td>
                  <td style={{ color: MUTED }}>{p.sizes || '—'}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: p.in_stock ? 'var(--nv-success)' : 'var(--nv-danger)' }}>
                      <span aria-hidden style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }} />
                      {p.in_stock ? t('En stock') : t('Rupture')}
                    </span>
                  </td>
                  <td style={{ whiteSpace: 'nowrap', textAlign: 'right', paddingRight: 0 }}>
                    <button type="button" onClick={() => { setEditing({ ...p }); setError('') }} disabled={!!editing} className="nv-icon-btn" aria-label={t('Modifier {ref}', { ref: p.ref })} title={t("Modifier")}><Pencil size={15} /></button>
                    <button type="button" onClick={() => remove(p)} disabled={!!editing} className="nv-icon-btn nv-danger-btn" aria-label={t('Supprimer {ref}', { ref: p.ref })} title={t("Supprimer")}><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {products && products.length === 0 && !editing && (
        <p style={{ color: MUTED, fontSize: '13.5px', marginTop: '12px' }}>{t("Aucun produit. Ajoutez votre premier produit : l’assistant pourra donner son prix, ses couleurs et son stock.")}</p>
      )}
      {products && products.length > 0 && query && shown.length === 0 && (
        <p style={{ color: MUTED, fontSize: '13.5px', marginTop: '12px' }}>{t("Aucun produit ne correspond à «")} {query} ».</p>
      )}
    </Card>
  )
}
