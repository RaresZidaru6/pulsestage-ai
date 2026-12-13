import { useMemo, useRef, useState } from 'react'
import { VectorMapHeat } from '../../components/VectorMap/VectorMapHeat'
import type { VectorMapZone } from '../../components/VectorMap/shared'
import { AnimatedNumber } from '../../ui/AnimatedNumber'
import { DASH, fmtNum } from '../format'
import type { SimulateResult, SimulationTimeline, TimelineStep } from '../types'
import { downloadReplayPng } from './capture'
import { DIFF_MARK_PP, cumulativeMinutes, diffMarkIndexes, levelAt, mapLevel, reconcile, serverZones, type DensityLevel, type ZoneGeo } from './replay'
import { usePlayback, type PlaybackSpeed } from './usePlayback'
import './simulation.css'

export interface ReplayViewProps {
  result: SimulateResult & { timeline: SimulationTimeline }
  /** Geometria zonelor (null cât timp se încarcă sau dacă a eșuat). */
  geo: Record<string, ZoneGeo> | null
  geoError: string | null
  autoplay: boolean
}

const LEVEL_TEXT: Record<DensityLevel, string> = { free: 'Liber', warn: 'Atenție', crit: 'Critic' }
const SPEEDS: ReadonlyArray<PlaybackSpeed> = [1, 2, 4]

/** Suma cumulativă a deciziilor aprobate până la fiecare pas. */
function decisionTotals(steps: ReadonlyArray<TimelineStep>): number[] {
  let acc = 0
  return steps.map((s) => {
    acc += s.decisions.length
    return acc
  })
}

/** Replay-ul celor două rulări (fără vs cu PulseStage): hărți sincronizate, timeline, contoare, captură. */
export function ReplayView({ result, geo, geoError, autoplay }: ReplayViewProps) {
  const { timeline } = result
  const steps = Math.min(timeline.without.length, timeline.with.length)
  const last = Math.max(0, steps - 1)
  const pb = usePlayback(steps, autoplay)
  const mapRefs = useRef<Array<HTMLElement | null>>([])
  const [captureError, setCaptureError] = useState<string | null>(null)
  const [capturing, setCapturing] = useState(false)

  const idx = Math.min(pb.index, last)
  const stepWithout = timeline.without[idx]
  const stepWith = timeline.with[idx]

  const zoneIds = useMemo(() => Object.keys(stepWithout?.zones ?? {}), [stepWithout])

  const crit = useMemo(
    () => (geo ? { without: cumulativeMinutes(timeline.without, geo, 'crit'), with: cumulativeMinutes(timeline.with, geo, 'crit') } : null),
    [geo, timeline],
  )
  const warn = useMemo(
    () => (geo ? { without: cumulativeMinutes(timeline.without, geo, 'warn'), with: cumulativeMinutes(timeline.with, geo, 'warn') } : null),
    [geo, timeline],
  )
  const marks = useMemo(() => diffMarkIndexes(timeline), [timeline])
  const decTotals = useMemo(() => decisionTotals(timeline.with), [timeline])

  const sumAt = (series: Record<string, number[]> | undefined): number =>
    series ? Object.values(series).reduce((acc, arr) => acc + (arr[idx] ?? 0), 0) : 0
  const critWithout = sumAt(crit?.without)
  const critWith = sumAt(crit?.with)
  const warnWithout = sumAt(warn?.without)
  const warnWith = sumAt(warn?.with)

  /** Verificare: minutele calculate în browser trebuie să coincidă cu totalul serverului (pe întreaga rulare). */
  const check = useMemo(() => {
    if (!crit) return null
    const a = reconcile(crit.without, serverZones(result.without))
    const b = reconcile(crit.with, serverZones(result.with))
    return a.ok && b.ok ? 'ok' : 'diff'
  }, [crit, result])

  const mapZonesFor = (step: TimelineStep): VectorMapZone[] =>
    zoneIds.map((id) => {
      const g = geo?.[id]
      const pct = step.zones[id] ?? 0
      const lvl: DensityLevel = g ? levelAt(g, pct) : 'free'
      return {
        id,
        name: g?.name ?? id,
        type: g?.type ?? 'service',
        level: mapLevel(lvl),
        pct,
        alert: lvl === 'crit' ? 'critical' : lvl === 'warn' ? 'warning' : null,
      }
    })

  const caption = `Simulare · pornire ${result.start_clock} · ${result.duration_min} min · seed ${result.seed} · nu sunt date reale`
  const diffText = (a: number, b: number) => {
    const d = b - a
    if (d === 0) return 'fără diferență'
    return `${d > 0 ? '+' : '−'}${fmtNum(Math.abs(d))} min`
  }

  const onCapture = async () => {
    const maps = mapRefs.current.map((el) => el?.querySelector('svg')).filter((s): s is SVGSVGElement => s instanceof SVGSVGElement)
    if (maps.length !== 2) {
      setCaptureError('Hărțile nu sunt pregătite pentru captură.')
      return
    }
    setCapturing(true)
    setCaptureError(null)
    try {
      await downloadReplayPng({
        maps,
        titles: ['Fără PulseStage', 'Cu PulseStage'],
        caption: [
          caption,
          `Minute peste pragul critic până la ${stepWith?.clock ?? DASH}: fără ${fmtNum(critWithout)} · cu ${fmtNum(critWith)} (${diffText(critWithout, critWith)})`,
        ],
        filename: `pulsestage-simulare-seed${result.seed}-${result.duration_min}min.png`,
      })
    } catch (err) {
      setCaptureError(err instanceof Error ? err.message : 'Captura nu a reușit.')
    } finally {
      setCapturing(false)
    }
  }

  return (
    <section className="ad-panel sim-replay" aria-labelledby="ad-replay-title">
      <header className="ad-panel__head">
        <h2 id="ad-replay-title">Replay</h2>
        <span className="sim-replay__badge" title="Rezultatele sunt calculate de model, nu măsurate">SIMULARE</span>
        <button type="button" className="ad-btn" onClick={() => void onCapture()} disabled={capturing || !geo}>
          {capturing ? 'Se generează…' : 'Captură PNG'}
        </button>
      </header>

      {geoError && <p className="ad-queue__error" role="alert">{`Pragurile zonelor nu s-au încărcat (${geoError}). Contoarele sunt indisponibile.`}</p>}
      {captureError && <p className="ad-queue__error" role="alert">{captureError}</p>}

      <div className="sim-replay__maps">
        {(['without', 'with'] as const).map((side, i) => {
          const step = side === 'without' ? stepWithout : stepWith
          return (
            <figure key={side} className="sim-replay__map" ref={(el) => { mapRefs.current[i] = el }}>
              <figcaption className="sim-replay__maptitle">
                {side === 'without' ? 'Fără PulseStage' : 'Cu PulseStage'}
                <span className="sim-replay__clock">{step?.clock ?? DASH}</span>
              </figcaption>
              {step && (
                <VectorMapHeat
                  zones={mapZonesFor(step)}
                  ariaLabel={`${side === 'without' ? 'Fără' : 'Cu'} PulseStage, ora ${step.clock}`}
                />
              )}
            </figure>
          )
        })}
      </div>

      <div className="sim-replay__counters" aria-label="Minute peste prag, până la momentul curent">
        <Counter label="Minute critice (total)" without={critWithout} withPs={critWith} ready={!!crit} diffText={diffText} />
        <Counter label="Minute de avertisment (total)" without={warnWithout} withPs={warnWith} ready={!!warn} diffText={diffText} />
        <p className="sim-replay__check">
          {check === null && DASH}
          {check === 'ok' && 'Verificat: minutele din browser coincid cu totalul serverului.'}
          {check === 'diff' && 'Atenție: minutele din browser nu coincid cu serverul; pragurile zonelor au derivat.'}
        </p>
      </div>

      <div className="sim-replay__controls">
        <button
          type="button"
          className="ad-btn ad-btn--primary sim-replay__play"
          onClick={pb.toggle}
          disabled={steps < 2}
        >
          {pb.playing ? 'Pauză' : idx >= last ? 'Reia' : 'Redă'}
        </button>
        <div className="sim-replay__speed" role="group" aria-label="Viteza replay-ului">
          {SPEEDS.map((s) => (
            <button key={s} type="button" className="ad-btn" aria-pressed={pb.speed === s} onClick={() => pb.setSpeed(s)}>
              {`${s}×`}
            </button>
          ))}
        </div>
        <p className="sim-replay__now" aria-live="off">
          {`ora ${stepWith?.clock ?? DASH} · pas ${idx + 1}/${steps}`}
        </p>
      </div>

      <div className="sim-replay__track">
        <input
          type="range"
          className="sim-replay__range"
          min={0}
          max={last}
          step={1}
          value={idx}
          aria-label="Moment din simulare"
          aria-valuetext={`ora ${stepWith?.clock ?? DASH}`}
          onChange={(e) => pb.seek(Number(e.target.value))}
        />
        <div className="sim-replay__marks" aria-label={`Marcaje: diferență de cel puțin ${DIFF_MARK_PP} p.p.`}>
          {marks.map((i) => (
            <button
              key={i}
              type="button"
              className="sim-replay__mark"
              style={{ left: `${last ? (i / last) * 100 : 0}%` }}
              onClick={() => pb.seek(i)}
              aria-label={`Diferență mare la ${timeline.with[i]?.clock ?? DASH}`}
              title={`Diferență mare la ${timeline.with[i]?.clock ?? DASH}`}
            />
          ))}
        </div>
      </div>

      <div className="sim-replay__detail">
        <p className="sim-replay__decisions">
          {`Decizii aprobate până acum: ${decTotals[idx] ?? 0}`}
          {stepWith?.decisions.length ? ` · în acest pas: ${stepWith.decisions.join('; ')}` : ''}
        </p>
        <table className="ad-table sim-replay__table">
          <caption className="sr-only">Ocuparea și minutele critice pe zonă, la momentul curent</caption>
          <thead>
            <tr>
              <th scope="col">Zonă</th>
              <th scope="col">Fără</th>
              <th scope="col">Cu PulseStage</th>
              <th scope="col">Minute critice fără / cu</th>
            </tr>
          </thead>
          <tbody>
            {zoneIds.map((id) => {
              const g = geo?.[id]
              const a = stepWithout?.zones[id] ?? 0
              const b = stepWith?.zones[id] ?? 0
              return (
                <tr key={id}>
                  <th scope="row">{g?.name ?? id}</th>
                  <td>{g ? `${fmtNum(a)}% · ${LEVEL_TEXT[levelAt(g, a)]}` : `${fmtNum(a)}%`}</td>
                  <td>{g ? `${fmtNum(b)}% · ${LEVEL_TEXT[levelAt(g, b)]}` : `${fmtNum(b)}%`}</td>
                  <td>{crit ? `${fmtNum(crit.without[id]?.[idx] ?? 0)} / ${fmtNum(crit.with[id]?.[idx] ?? 0)}` : DASH}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

interface CounterProps {
  label: string
  without: number
  withPs: number
  ready: boolean
  diffText: (a: number, b: number) => string
}

/** Contor animat: minutele acumulate fără și cu PulseStage, plus diferența (negativ = mai puțin aglomerat). */
function Counter({ label, without, withPs, ready, diffText }: CounterProps) {
  const fmt = (n: number) => fmtNum(n)
  return (
    <div className="sim-replay__counter">
      <span className="sim-replay__counter-label">{label}</span>
      <div className="sim-replay__counter-row">
        <span>
          <small>Fără</small>
          <strong>{ready ? <AnimatedNumber value={without} format={fmt} /> : DASH}</strong>
        </span>
        <span>
          <small>Cu PulseStage</small>
          <strong>{ready ? <AnimatedNumber value={withPs} format={fmt} /> : DASH}</strong>
        </span>
        <span className="sim-replay__delta">
          <small>Diferență</small>
          <strong>{ready ? diffText(without, withPs) : DASH}</strong>
        </span>
      </div>
    </div>
  )
}
