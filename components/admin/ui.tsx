'use client'

export const CHARCOAL = '#1E1E1C'
export const SAND = '#D8CBB3'
export const MUTED = 'rgba(255,255,255,0.55)'
export const BORDER = '1px solid rgba(255,255,255,0.08)'

export const inputStyle: React.CSSProperties = {
  width: '100%', padding: '10px 12px', borderRadius: '10px', fontSize: '14px', color: 'white',
  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', outline: 'none',
}

export const primaryButton = (enabled = true): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: '6px',
  padding: '10px 18px', borderRadius: '10px', fontSize: '14px', fontWeight: 600,
  background: SAND, color: CHARCOAL, border: 'none',
  cursor: enabled ? 'pointer' : 'not-allowed', opacity: enabled ? 1 : 0.5,
})

export const ghostButton: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: '6px',
  padding: '6px 10px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer',
  background: 'rgba(216,203,179,0.08)', border: '1px solid rgba(216,203,179,0.3)', color: SAND,
}

export function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.04)', border: BORDER, borderRadius: '16px', padding: '20px', ...style }}>
      {children}
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'grid', gap: '6px' }}>
      <span style={{ fontSize: '13px', fontWeight: 500 }}>{label}</span>
      {children}
      {hint && <span style={{ fontSize: '12px', color: MUTED }}>{hint}</span>}
    </label>
  )
}
