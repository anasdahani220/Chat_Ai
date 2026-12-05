'use client'

import { toast } from 'sonner'
import { AlertTriangle } from 'lucide-react'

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
      <div role="alertdialog" aria-label={message} style={{
        width: '360px', padding: '16px', borderRadius: '14px', color: 'white',
        background: '#232321', border: '1px solid var(--nv-line-strong)',
        boxShadow: '0 12px 40px rgba(0,0,0,0.5)', fontFamily: 'inherit',
      }}>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
          <AlertTriangle size={18} color="var(--nv-danger)" style={{ flexShrink: 0, marginTop: '1px' }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '14px', fontWeight: 600 }}>{message}</div>
            {description && <div style={{ fontSize: '12.5px', color: 'var(--nv-text-2)', marginTop: '4px' }}>{description}</div>}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '14px' }}>
          <button type="button" autoFocus onClick={() => { done(false); toast.dismiss(id) }} className="nv-btn" style={{
            height: '34px', fontSize: '13px', background: 'transparent', color: 'var(--nv-text)', borderColor: 'var(--nv-line-strong)',
          }}>{cancelLabel}</button>
          <button type="button" onClick={() => { done(true); toast.dismiss(id) }} className="nv-btn" style={{
            height: '34px', fontSize: '13px', fontWeight: 600, background: 'var(--nv-danger)', color: 'var(--nv-ink)',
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

