'use client'

import { toast } from 'sonner'
import { AlertTriangle } from 'lucide-react'

const CHARCOAL = '#1E1E1C'

/**
 * Toast de confirmation (remplace window.confirm).
 * Renvoie true si l'utilisateur confirme, false s'il annule ou ferme le toast.
 */
export function confirmToast(
  message: string,
  { confirmLabel = 'Supprimer', cancelLabel = 'Annuler', description }: { confirmLabel?: string; cancelLabel?: string; description?: string } = {},
): Promise<boolean> {
  return new Promise(resolve => {
    let settled = false
    const done = (value: boolean) => { if (!settled) { settled = true; resolve(value) } }
    toast.custom(id => (
      <div style={{
        width: '360px', padding: '16px', borderRadius: '14px', color: 'white',
        background: 'rgba(30,30,28,0.98)', border: '1px solid rgba(216,203,179,0.25)',
        boxShadow: '0 12px 40px rgba(0,0,0,0.5)', fontFamily: 'inherit',
      }}>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
          <AlertTriangle size={18} color="#f87171" style={{ flexShrink: 0, marginTop: '1px' }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '14px', fontWeight: 600 }}>{message}</div>
            {description && <div style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.6)', marginTop: '4px' }}>{description}</div>}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '14px' }}>
          <button onClick={() => { done(false); toast.dismiss(id) }} style={{
            padding: '7px 14px', borderRadius: '9px', fontSize: '13px', cursor: 'pointer',
            background: 'transparent', color: 'rgba(255,255,255,0.75)', border: '1px solid rgba(255,255,255,0.15)',
          }}>{cancelLabel}</button>
          <button onClick={() => { done(true); toast.dismiss(id) }} style={{
            padding: '7px 14px', borderRadius: '9px', fontSize: '13px', fontWeight: 600, cursor: 'pointer',
            background: '#f87171', color: CHARCOAL, border: '1px solid #f87171',
          }}>{confirmLabel}</button>
        </div>
      </div>
    ), { duration: Infinity, onDismiss: () => done(false), onAutoClose: () => done(false) })
  })
}

/** Notifications simples aux couleurs du thème */
export const notify = {
  success: (message: string) => toast.success(message),
  error: (message: string) => toast.error(message),
}

