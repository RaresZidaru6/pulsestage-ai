import { m } from 'motion/react'
import { cx } from './cx'
import { useTransitions } from './motion'

export interface SparklineProps {
  values: ReadonlyArray<number>
  /** Descriere pentru cititoare de ecran (ex. „Ocupare în ultima oră”). */
  label: string
  tone?: 'accent' | 'free' | 'mid' | 'high'
  width?: number
  height?: number
  animated?: boolean
  className?: string
}

const PAD = 4

/** Mini-grafic SVG pur (fara librarie): linie desenata prin `pathLength`, arie sub linie, punct final. */
export function Sparkline({ values, label, tone = 'accent', width = 120, height = 36, animated = true, className }: SparklineProps) {
  const t = useTransitions()
  if (values.length < 2) return null

  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const stepX = (width - PAD * 2) / (values.length - 1)
  const pts = values.map((v, i): [number, number] => [PAD + i * stepX, PAD + (1 - (v - min) / span) * (height - PAD * 2)])
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${height} L${pts[0][0].toFixed(1)} ${height} Z`
  const [lastX, lastY] = pts[pts.length - 1]

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label} className={cx('ps-chart', tone !== 'accent' && `ps-chart--${tone}`, className)} style={{ width, height }}>
      <path d={area} className="ps-chart__area" />
      <m.path
        d={line}
        className="ps-chart__line"
        initial={animated ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={t.reduced ? t.base : { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
      />
      <circle cx={lastX} cy={lastY} r={3.5} className="ps-chart__dot" />
    </svg>
  )
}
