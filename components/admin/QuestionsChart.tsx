'use client'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { t } from '@/lib/i18n'

type Pt = { day: string; count: number }
const H = 210, PAD = { t: 26, r: 14, b: 30, l: 30 }
const fmt = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** Courbe monotone (Fritsch–Carlson) : lisse, sans dépasser les données ni passer sous zéro */
function smooth(p: [number, number][]) {
  const n = p.length
  if (n < 2) return ''
  const dx = p.slice(1).map((q, i) => q[0] - p[i][0])
  const m = p.slice(1).map((q, i) => (q[1] - p[i][1]) / dx[i])
  const tg = [m[0]]
  for (let i = 1; i < n - 1; i++) tg.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2)
  tg.push(m[n - 2])
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { tg[i] = 0; tg[i + 1] = 0; continue }
    const a = tg[i] / m[i], b = tg[i + 1] / m[i], s = a * a + b * b
    if (s > 9) { const k = 3 / Math.sqrt(s); tg[i] = k * a * m[i]; tg[i + 1] = k * b * m[i] }
  }
  let d = `M${p[0][0]},${p[0][1]}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += `C${p[i][0] + h},${p[i][1] + tg[i] * h} ${p[i + 1][0] - h},${p[i + 1][1] - tg[i + 1] * h} ${p[i + 1][0]},${p[i + 1][1]}`
  }
  return d
}

/** Questions par jour : courbe en aire, survol avec repère et infobulle, clavier, tableau pour lecteurs d'écran */
export default function QuestionsChart({ data, today }: { data: Pt[]; today: string }) {
  const id = useId().replace(/:/g, '')
  const wrap = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(640)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = wrap.current; if (!el) return
    const ro = new ResizeObserver(() => setW(Math.max(280, el.clientWidth)))
    ro.observe(el); setW(Math.max(280, el.clientWidth))
    return () => ro.disconnect()
  }, [])

  const g = useMemo(() => {
    const max = Math.max(1, ...data.map(d => d.count))
    const top = max <= 4 ? 4 : Math.ceil(max / 4) * 4          // axe propre : 0, ¼, ½, ¾, max
    const iw = w - PAD.l - PAD.r, ih = H - PAD.t - PAD.b
    const x = (i: number) => PAD.l + (data.length < 2 ? iw / 2 : (i / (data.length - 1)) * iw)
    const y = (v: number) => PAD.t + ih - (v / top) * ih
    const pts = data.map((d, i) => [x(i), y(d.count)] as [number, number])
    const line = smooth(pts)
    const area = `${line}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`
    const peak = data.reduce((b, d, i) => (d.count > data[b].count ? i : b), 0)
    return { top, x, y, pts, line, area, peak, ih }
  }, [data, w])

  const ticks = [0, 0.5, 1].map(f => Math.round(g.top * f))
  const step = w < 520 ? 3 : 2
  const active = hover ?? data.length - 1
  const a = data[active]
  const tipLeft = Math.min(Math.max(g.x(active), 64), w - 64)

  const onMove = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const rel = (e.clientX - r.left - PAD.l) / (w - PAD.l - PAD.r)
    setHover(Math.min(data.length - 1, Math.max(0, Math.round(rel * (data.length - 1)))))
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setHover(h => Math.min(data.length - 1, (h ?? data.length - 1) + 1)) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); setHover(h => Math.max(0, (h ?? data.length - 1) - 1)) }
  }

  const list = data.map(d => `${fmt(d.day)} ${d.count}`).join(', ')
  return (
    <div ref={wrap} className="nv-qchart" style={{ position: 'relative', height: H, marginTop: 6 }}>
      <style>{`
        .nv-qchart svg { display: block; overflow: visible; touch-action: pan-y; outline: none; }
        .nv-qchart svg:focus-visible { outline: 2px solid var(--nv-sand-line); outline-offset: 4px; border-radius: 8px; }
        .nv-qline { stroke-dasharray: 1; stroke-dashoffset: 1; animation: nv-qdraw 1s var(--nv-ease-out, cubic-bezier(.23,1,.32,1)) .1s forwards; }
        .nv-qarea { opacity: 0; animation: nv-qfade .7s ease-out .35s forwards; }
        @keyframes nv-qdraw { to { stroke-dashoffset: 0 } }
        @keyframes nv-qfade { to { opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .nv-qline { animation: none; stroke-dashoffset: 0 } .nv-qarea { animation: none; opacity: 1 } }
      `}</style>
      <svg width={w} height={H} role="img" aria-label={t('Questions par jour : {list}', { list })} tabIndex={0}
        onPointerMove={onMove} onPointerLeave={() => setHover(null)} onFocus={() => setHover(h => h ?? data.length - 1)} onBlur={() => setHover(null)} onKeyDown={onKey}>
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--nv-sand)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--nv-sand)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map(v => (
          <g key={v}>
            <line x1={PAD.l} x2={w - PAD.r} y1={g.y(v)} y2={g.y(v)} stroke="var(--nv-line)" strokeWidth="1" />
            <text x={PAD.l - 10} y={g.y(v) + 4} textAnchor="end" fontSize="11" fill="var(--nv-text-3)" className="nv-num">{v}</text>
          </g>
        ))}
        <path className="nv-qarea" d={g.area} fill={`url(#${id}f)`} />
        <path className="nv-qline" d={g.line} pathLength={1} fill="none" stroke="var(--nv-sand)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
        {data.map((d, i) => (i % step === (data.length - 1) % step || i === data.length - 1) && (
          <text key={d.day} x={g.x(i)} y={H - 8} textAnchor="middle" fontSize="11" className="nv-num"
            fill={d.day === today ? 'var(--nv-sand)' : 'var(--nv-text-3)'} fontWeight={d.day === today ? 650 : 400}>
            {d.day === today ? t('Auj.') : fmt(d.day)}
          </text>
        ))}
        {/* repère + point actif */}
        <line x1={g.x(active)} x2={g.x(active)} y1={PAD.t - 6} y2={g.y(0)} stroke="var(--nv-sand)" strokeOpacity={hover === null ? 0 : 0.45} strokeWidth="1" style={{ transition: 'stroke-opacity .15s' }} />
        {/* étiquettes directes : pic et aujourd'hui (si pas survolé) */}
        {hover === null && [g.peak, data.length - 1].filter((v, i, s) => s.indexOf(v) === i && data[v].count > 0).map(i => (
          <text key={i} x={g.x(i)} y={g.y(data[i].count) - 12} textAnchor="middle" fontSize="12" fontWeight="650" fill="var(--nv-text)" className="nv-num">{data[i].count}</text>
        ))}
        <circle cx={g.x(active)} cy={g.y(a.count)} r={hover === null ? 4.5 : 5.5} fill="var(--nv-sand)" stroke="var(--nv-ink)" strokeWidth="2.5" style={{ transition: 'cx .12s, cy .12s' }} />
      </svg>
      {hover !== null && (
        <div role="status" style={{
          position: 'absolute', left: tipLeft, top: Math.max(0, g.y(a.count) - 62), transform: 'translateX(-50%)', pointerEvents: 'none',
          padding: '8px 12px', borderRadius: 10, background: 'var(--nv-menu-bg)', boxShadow: 'var(--nv-card-shadow-hover)', whiteSpace: 'nowrap', textAlign: 'center',
        }}>
          <div className="nv-num" style={{ fontSize: 15, fontWeight: 650, color: 'var(--nv-text)', lineHeight: 1.2 }}>{a.count}</div>
          <div className="nv-num" style={{ fontSize: 11.5, color: 'var(--nv-text-2)' }}>{a.day === today ? t('Auj.') : fmt(a.day)}</div>
        </div>
      )}
      {/* tableau équivalent, pour les lecteurs d'écran */}
      <table style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>
        <caption>{t('Questions par jour')}</caption>
        <tbody>{data.map(d => <tr key={d.day}><th scope="row">{fmt(d.day)}</th><td>{d.count}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
