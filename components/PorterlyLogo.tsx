/** Logo de la plateforme Porterly : une bulle de discussion dont la queue forme la hampe du « P ».
 *  (La marque de la boutique reste « Nova Store ».) */
const SHAPE = 'M76 108a64 64 0 1 0 128 0 64 64 0 1 0-128 0ZM110 108a30 30 0 1 0 60 0 30 30 0 1 0-60 0ZM76 108h32v68l-32 36Z'
const STYLE = `.pl-tile{fill:var(--nv-sand)}.pl-ink{fill:#1E1E1C}:root[data-theme="light"] .pl-ink{fill:#F7F3EC}`

type P = { size?: number; className?: string; style?: React.CSSProperties }

/** Symbole seul, couleur sable du thème */
export function PorterlyMark({ size = 36, className, style }: P) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="44 32 192 192" role="img" aria-label="Porterly">
      <path fill="var(--nv-sand)" fillRule="evenodd" d={SHAPE} />
    </svg>
  )
}

/** Symbole sur tuile arrondie (avatar, icône d'application) */
export function PorterlyTile({ size = 36, className, style }: P) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 256 256" role="img" aria-label="Porterly">
      <style>{STYLE}</style>
      <rect className="pl-tile" width="256" height="256" rx="70" />
      <path className="pl-ink" fillRule="evenodd" transform="translate(27.2 35.84) scale(.72)" d={SHAPE} />
    </svg>
  )
}

/** Symbole + nom */
export function PorterlyFull({ height = 30, className, style }: { height?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: height * 0.28, ...style }}>
      <PorterlyMark size={height} />
      <span style={{ fontSize: height * 0.74, fontWeight: 650, letterSpacing: '-0.035em', color: 'var(--nv-text)', lineHeight: 1 }}>Porterly</span>
    </span>
  )
}
