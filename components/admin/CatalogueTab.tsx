'use client'

import { useEffect, useState } from 'react'
import { Check, CircleAlert, Pencil, Plus, Trash2, X } from 'lucide-react'
import { confirmToast } from '@/lib/toast'
import { BORDER, Card, MUTED, SAND, ghostButton, inputStyle, primaryButton } from './ui'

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
    if (!p.id || !(await confirmToast(`Supprimer ${p.ref} ?`, { description: `${p.name} sera retiré du catalogue.` }))) return
    const r = await fetch(`/api/admin/products?id=${p.id}`, { method: 'DELETE' })
    if (!r.ok) { setError((await r.json()).error); return }
    setProducts(prev => (prev || []).filter(x => x.id !== p.id))
  }

  const set = (k: keyof Product) => (e: React.ChangeEvent<HTMLInputElement>) =>
    editing && setEditing({ ...editing, [k]: k === 'in_stock' ? e.target.checked : e.target.value })

  const cell: React.CSSProperties = { padding: '10px 8px', verticalAlign: 'middle' }
  const small: React.CSSProperties = { ...inputStyle, padding: '7px 9px', fontSize: '13px' }

  const editRow = (key: string) => editing && (
    <tr key={key} style={{ borderTop: BORDER, background: 'rgba(216,203,179,0.05)' }}>
      <td style={cell}><input value={editing.ref} onChange={set('ref')} placeholder="NV-701" style={small} /></td>
      <td style={cell}><input value={editing.name} onChange={set('name')} placeholder="Nom du produit" style={small} /></td>
      <td style={cell}><input value={editing.price} onChange={set('price')} placeholder="0" inputMode="decimal" style={{ ...small, width: '80px' }} /></td>
      <td style={cell}><input value={editing.colors} onChange={set('colors')} placeholder="Noir, beige" style={small} /></td>
      <td style={cell}><input value={editing.sizes} onChange={set('sizes')} placeholder="36 à 41" style={small} /></td>
      <td style={{ ...cell, textAlign: 'center' }}><input type="checkbox" checked={editing.in_stock} onChange={set('in_stock')} /></td>
      <td style={{ ...cell, whiteSpace: 'nowrap', textAlign: 'right' }}>
        <button onClick={save} disabled={busy} style={{ ...ghostButton, marginRight: '6px' }} aria-label="Enregistrer"><Check size={14} /></button>
        <button onClick={() => { setEditing(null); setError('') }} style={ghostButton} aria-label="Annuler"><X size={14} /></button>
      </td>
    </tr>
  )

  return (
    <Card>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '6px' }}>
        <div>
          <div style={{ fontSize: '15px', fontWeight: 600 }}>Catalogue</div>
          <div style={{ fontSize: '12px', color: MUTED, marginTop: '4px' }}>
            Prix et stock à jour : l’assistant les utilise en priorité sur les documents.
          </div>
        </div>
        <button onClick={() => { setEditing({ ...EMPTY }); setError('') }} disabled={!!editing} style={{ ...primaryButton(!editing), marginLeft: 'auto' }}>
          <Plus size={15} /> Ajouter un produit
        </button>
      </div>
      {error && <p style={{ fontSize: '13px', color: '#f87171', display: 'flex', alignItems: 'center', gap: '6px' }}><CircleAlert size={15} /> {error}</p>}
      {!products ? <p style={{ color: MUTED, fontSize: '13px' }}>Chargement…</p> : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', marginTop: '12px' }}>
          <thead>
            <tr style={{ color: MUTED, fontSize: '12px', textAlign: 'left' }}>
              {['Référence', 'Produit', 'Prix (DH)', 'Couleurs', 'Tailles', 'En stock', ''].map(h => (
                <th key={h} style={{ padding: '8px', fontWeight: 500, textAlign: h === 'En stock' ? 'center' : 'left' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {editing && !editing.id && editRow('new')}
            {products.map(p => editing?.id === p.id ? editRow(p.id!) : (
              <tr key={p.id} style={{ borderTop: BORDER }}>
                <td style={{ ...cell, color: SAND, fontWeight: 600 }}>{p.ref}</td>
                <td style={cell}>{p.name}</td>
                <td style={cell}>{Number(p.price)}</td>
                <td style={{ ...cell, color: MUTED }}>{p.colors || '—'}</td>
                <td style={{ ...cell, color: MUTED }}>{p.sizes || '—'}</td>
                <td style={{ ...cell, textAlign: 'center' }}>
                  <span style={{ fontSize: '12px', padding: '3px 8px', borderRadius: '999px',
                    background: p.in_stock ? 'rgba(216,203,179,0.15)' : 'rgba(248,113,113,0.12)',
                    color: p.in_stock ? SAND : '#f87171' }}>
                    {p.in_stock ? 'Oui' : 'Rupture'}
                  </span>
                </td>
                <td style={{ ...cell, whiteSpace: 'nowrap', textAlign: 'right' }}>
                  <button onClick={() => { setEditing({ ...p }); setError('') }} disabled={!!editing} style={{ ...ghostButton, marginRight: '6px' }} aria-label="Modifier"><Pencil size={13} /></button>
                  <button onClick={() => remove(p)} disabled={!!editing} style={{ ...ghostButton, color: '#f87171', border: '1px solid rgba(248,113,113,0.3)', background: 'rgba(248,113,113,0.08)' }} aria-label="Supprimer"><Trash2 size={13} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {products && products.length === 0 && !editing && (
        <p style={{ color: MUTED, fontSize: '13px', marginTop: '12px' }}>Aucun produit. Exécutez le script SQL de l’étape 2 ou ajoutez un produit.</p>
      )}
    </Card>
  )
}
