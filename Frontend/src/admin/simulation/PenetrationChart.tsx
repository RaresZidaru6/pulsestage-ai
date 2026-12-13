import { fmtNum } from '../format'
import type { PenetrationSweepPoint, SimulationParams } from '../types'

const W = 640
const PANEL_H = 180
const M = { l: 64, r: 20, t: 34, b: 34 }
const TICKS = 4

type EffectKey = 'effect_minutes_critical' | 'effect_person_minutes_over_critical'

interface Panel {
  key: EffectKey
  title: string
  unit: string
}

/** Două panouri separate (unități diferite, scări proprii): minute critice și persoane-minute. */
const PANELS: ReadonlyArray<Panel> = [
  { key: 'effect_minutes_critical', title: 'Efect asupra minutelor critice', unit: 'min' },
  { key: 'effect_person_minutes_over_critical', title: 'Efect asupra persoane-minute peste pragul critic', unit: 'pers·min' },
]

/** Semnul explicit: + mai multe, − mai puține (cu − fără). */
const signed = (v: number): string => (v === 0 ? '0' : `${v > 0 ? '+' : '−'}${fmtNum(Math.abs(v), Number.isInteger(v) ? 0 : 1)}`)

interface Domain {
  lo: number
  hi: number
}

/** Domeniul include mereu zero, ca linia de referință „fără efect” să fie vizibilă. */
function domainOf(values: number[]): Domain {
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  return hi - lo < 1 ? { lo: lo - 0.5, hi: hi + 0.5 } : { lo, hi }
}

const yAt = (v: number, d: Domain, top: number, bottom: number): number => bottom - ((v - d.lo) / (d.hi - d.lo)) * (bottom - top)
const xAt = (p: number): number => M.l + p * (W - M.l - M.r)

export interface PenetrationChartProps {
  points: ReadonlyArray<PenetrationSweepPoint> | null
  loading: boolean
  error: string | null
  params: SimulationParams | null
  assumptions: ReadonlyArray<string>
}

/** Curba „efect vs penetrare” în SVG propriu. Valorile sunt simulate; zero = fără efect. */
export function PenetrationChart({ points, loading, error, params, assumptions }: PenetrationChartProps) {
  const pts = points ?? []
  const ready = pts.length > 0

  return (
    <section className="ad-panel sim-pen" aria-labelledby="ad-pen-title" aria-busy={loading}>
      <header className="ad-panel__head">
        <h2 id="ad-pen-title">Efect vs penetrare</h2>
        <span className="sim-replay__badge" title="Rezultatele sunt calculate de model, nu măsurate">SIMULARE</span>
        {loading && (
          <span className="sim-pen__loader" role="status">
            <span className="sim-pen__spinner" aria-hidden="true" />
            Se calculează cele 5 rulări…
          </span>
        )}
      </header>

      {error && <p className="ad-queue__error" role="alert">{`Curba nu s-a calculat (${error}).`}</p>}
      {!error && !ready && !loading && <p className="ad-empty">Curba apare după prima rulare.</p>}

      {ready && (
        <>
          <svg
            className="sim-pen__svg"
            viewBox={`0 0 ${W} ${PANEL_H * PANELS.length + 16}`}
            role="img"
            aria-label="Diagramă: efectul PulseStage asupra minutelor critice și a persoane-minutelor peste prag, la penetrări de la 10% la 80%"
          >
            {PANELS.map((panel, pi) => {
              const oy = pi * PANEL_H
              const top = oy + M.t
              const bottom = oy + PANEL_H - M.b
              const values = pts.map((p) => p[panel.key])
              const d = domainOf(values)
              const ticks = Array.from({ length: TICKS }, (_, i) => d.lo + (i * (d.hi - d.lo)) / (TICKS - 1))
              const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(p.penetration).toFixed(1)},${yAt(p[panel.key], d, top, bottom).toFixed(1)}`).join(' ')
              return (
                <g key={panel.key}>
                  <text x={M.l} y={oy + 20} className="sim-pen__ptitle">{`${panel.title} (${panel.unit})`}</text>
                  {ticks.map((t) => (
                    <g key={t}>
                      <line x1={M.l} x2={W - M.r} y1={yAt(t, d, top, bottom)} y2={yAt(t, d, top, bottom)} className={t === 0 ? 'sim-pen__zero' : 'sim-pen__grid'} />
                      <text x={M.l - 8} y={yAt(t, d, top, bottom) + 4} textAnchor="end" className="sim-pen__tick">{signed(t)}</text>
                    </g>
                  ))}
                  {pts.map((p) => (
                    <text key={p.penetration} x={xAt(p.penetration)} y={bottom + 20} textAnchor="middle" className="sim-pen__tick">
                      {`${fmtNum(p.penetration * 100, 0)}%`}
                    </text>
                  ))}
                  <path d={path} className="sim-pen__line" fill="none" />
                  {pts.map((p) => (
                    <g key={p.penetration}>
                      <circle cx={xAt(p.penetration)} cy={yAt(p[panel.key], d, top, bottom)} r={5} className="sim-pen__dot">
                        <title>{`Penetrare ${fmtNum(p.penetration * 100, 0)}%: ${signed(p[panel.key])} ${panel.unit}`}</title>
                      </circle>
                      <text x={xAt(p.penetration)} y={yAt(p[panel.key], d, top, bottom) - 10} textAnchor="middle" className="sim-pen__val">
                        {signed(p[panel.key])}
                      </text>
                    </g>
                  ))}
                </g>
              )
            })}
            <text x={W / 2} y={PANEL_H * PANELS.length + 10} textAnchor="middle" className="sim-pen__tick">Penetrarea aplicației (%)</text>
          </svg>

          <div className="ad-table-wrap">
            <table className="ad-table sim-pen__table">
              <caption className="sr-only">Valorile din diagrama efect vs penetrare</caption>
              <thead>
                <tr>
                  <th scope="col">Penetrare</th>
                  <th scope="col">Minute critice fără</th>
                  <th scope="col">Minute critice cu</th>
                  <th scope="col">Efect (min critice)</th>
                  <th scope="col">Efect (pers·min peste prag)</th>
                </tr>
              </thead>
              <tbody>
                {pts.map((p) => (
                  <tr key={p.penetration}>
                    <th scope="row">{`${fmtNum(p.penetration * 100, 0)}%`}</th>
                    <td>{fmtNum(p.minutes_critical_without, 1)}</td>
                    <td>{fmtNum(p.minutes_critical_with, 1)}</td>
                    <td>{signed(p.effect_minutes_critical)}</td>
                    <td>{signed(p.effect_person_minutes_over_critical)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="sim-pen__note">
        <p>
          <strong>Ce măsoară axele:</strong> pe verticală, diferența (cu PulseStage − fără) în minute critice sau în persoane-minute peste pragul critic, pe fiecare rulare; pe orizontală, penetrarea aplicației. Valorile negative înseamnă mai puține minute critice.
        </p>
        <p>
          <strong>De ce e aproape plată:</strong> penetrarea afectează doar redirecționările, care mută câteva puncte procentuale. Playbook-ul, ghișeul și poarta rămân active și la penetrare 0. Curba nu a fost îndreptată; e ce calculează modelul.
        </p>
        <p>
          <strong>Date simulate:</strong> toate valorile sunt SIMULATE de model, nu măsurate.
        </p>
        {params && (
          <p className="sim-pen__params">
            {`Parametri: respectare ${params.compliance === null ? 'din seed (ascunsă)' : `${fmtNum(params.compliance * 100, 0)}%`} · stimul Explorer +${fmtNum(params.explorer_compliance_uplift * 100, 0)} p.p. (ipoteză)`}
          </p>
        )}
        {assumptions.length > 0 && (
          <>
            <p><strong>Presupuneri ale modelului:</strong></p>
            <ul className="sim-pen__assumptions">
              {assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}
