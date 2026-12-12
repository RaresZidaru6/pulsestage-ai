import { m } from 'motion/react'
import { cx } from './cx'
import { useTransitions } from './motion'

export interface ForecastPoint {
  /** Eticheta axei X (ex. „21:30”). */
  label: string
  /** Valoare estimata (ex. ocupare in %). */
  mean: number
  /** Limita inferioara a intervalului de incredere. */
  lo: number
  /** Limita superioara a intervalului de incredere. */
  hi: number
}

export interface ForecastBandProps {
  points: ReadonlyArray<ForecastPoint>
  /** Descriere accesibila a prognozei, inclusiv intervalul. */
  label: string
  /** Prag de aglomerare afisat ca linie intrerupta. */
  threshold?: number
  /** Indexul punctului „acum” (linie verticala). */
  nowIndex?: number
  /** Valoarea maxima a axei Y (implicit 100). */
  max?: number
  /** Text de vechime sub grafic, ex. „Actualizat acum 40 s · interval 80%”. */
  caption?: string
  className?: string
}

const W = 320
const H = 150
const M = { left: 30, right: 8, top: 10, bottom: 22 }

/**
 * Prognoza cu interval de incredere, SVG pur: banda intervalului se „desfasoara” de la stanga la dreapta,
 * linia estimarii se deseneaza prin `pathLength`.
 */
export function ForecastBand({ points, label, threshold, nowIndex, max = 100, caption, className }: ForecastBandProps) {
  const t = useTransitions()
  if (points.length < 2) return null

  const plotW = W - M.left - M.right
  const plotH = H - M.top - M.bottom
  const x = (i: number) => M.left + (i / (points.length - 1)) * plotW
  const y = (v: number) => M.top + (1 - Math.min(max, Math.max(0, v)) / max) * plotH
  const fmt = (n: number) => n.toFixed(1)

  const upper = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${fmt(x(i))} ${fmt(y(p.hi))}`).join(' ')
  const lower = points
    .map((p, i) => `L${fmt(x(i))} ${fmt(y(p.lo))}`)
    .reverse()
    .join(' ')
  const band = `${upper} ${lower} Z`
  const mean = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${fmt(x(i))} ${fmt(y(p.mean))}`).join(' ')

  const grid = [0, max / 2, max]
  const labelIdx = Array.from(new Set([0, Math.floor((points.length - 1) / 2), points.length - 1]))
  const draw = t.reduced ? t.base : { duration: 0.8, ease: [0.2, 0.8, 0.2, 1] as [number, number, number, number] }

  return (
    <figure className={cx("ps-forecast", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={cx('ps-chart')}>
        {grid.map((g) => (
          <g key={g}>
            <line x1={M.left} x2={W - M.right} y1={y(g)} y2={y(g)} className="ps-chart__grid" />
            <text x={M.left - 6} y={y(g) + 3} textAnchor="end">{`${Math.round(g)}%`}</text>
          </g>
        ))}
        {threshold !== undefined && (
          <g>
            <line x1={M.left} x2={W - M.right} y1={y(threshold)} y2={y(threshold)} className="ps-chart__thr" />
            <text x={W - M.right} y={y(threshold) - 4} textAnchor="end" className="ps-chart__thr-label">{`prag ${threshold}%`}</text>
          </g>
        )}
        {nowIndex !== undefined && nowIndex >= 0 && nowIndex < points.length && (
          <line x1={x(nowIndex)} x2={x(nowIndex)} y1={M.top} y2={H - M.bottom} className="ps-chart__now" />
        )}
        <m.g initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={draw} style={{ transformOrigin: `${M.left}px 0px` }}>
          <path d={band} className="ps-chart__band" />
        </m.g>
        <m.path d={mean} className="ps-chart__line" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={draw} />
        {labelIdx.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>
            {points[i].label}
          </text>
        ))}
      </svg>
      {caption && <figcaption className="ps-forecast__caption">{caption}</figcaption>}
    </figure>
  )
}
