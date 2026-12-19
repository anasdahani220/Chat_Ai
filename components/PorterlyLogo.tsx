/** Logo de la plateforme Porterly (la marque de la boutique reste « Nova Store ») */
const INK = `.pl-tile{fill:var(--nv-sand)}.pl-glyph{fill:#1E1E1C}:root[data-theme="light"] .pl-glyph{fill:#F7F3EC}`

export function PorterlyMark({ size = 36, className, style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 40 40" role="img" aria-label="Porterly">
      <style>{INK}</style>
      <rect className="pl-tile" width="40" height="40" rx="11" />
      <path className="pl-glyph" fillRule="evenodd" d="M13 9h9.5a8 8 0 0 1 0 16H18v6h-5zM18 14v7h4.5a3.5 3.5 0 0 0 0-7z" />
    </svg>
  )
}

export function PorterlyFull({ height = 30, className, style }: { height?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: height * 0.3, ...style }}>
      <PorterlyMark size={height} />
      <span style={{ fontSize: height * 0.72, fontWeight: 650, letterSpacing: '-0.035em', color: 'var(--nv-text)', lineHeight: 1 }}>Porterly</span>
    </span>
  )
}
