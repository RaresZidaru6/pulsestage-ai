import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useReduced } from '../ui/motion'
import { AdminAuthError, errorMessage, fetchZoneMeta, postSimulate, postSimulateSweep } from './api'
import { DASH, fmtNum } from './format'
import { SimParams } from './simulation/SimParams'
import { DEFAULT_SIM_PARAMS, type SimParamsValue } from './simulation/simParamsState'
import { PenetrationChart } from './simulation/PenetrationChart'
import { ReplayView } from './simulation/ReplayView'
import { METRIC_LABEL, buildZoneGeo, type ZoneGeo } from './simulation/replay'
import { useDebouncedValue } from './simulation/useDebouncedValue'
import type { PenetrationSweepPoint, SimulateBody, SimulateResult, SimulateSweepResult, SimulationParams } from './types'

const DURATIONS = [60, 150, 240, 480] as const
/** Penetrările pentru curba „efect vs penetrare” (max 5 la backend). */
const SWEEP_PENETRATIONS: ReadonlyArray<number> = [0.1, 0.2, 0.3, 0.5, 0.8]
/** Întârzierea după ultimul slider mișcat, înainte de o nouă rulare. */
const SLIDER_DEBOUNCE_MS = 400

const cell = (v: unknown): string => {
  if (typeof v === 'number') return fmtNum(v, Number.isInteger(v) ? 0 : 1)
  if (typeof v === 'boolean') return v ? 'da' : 'nu'
  if (typeof v === 'string') return v
  if (v === null || v === undefined) return DASH
  return JSON.stringify(v)
}

/** Cheile din tabelul comparativ: pe cele fără traducere nu le afișăm brut. */
const rowLabel = (key: string): string => METRIC_LABEL[key] ?? key

/** Parametrii efectivi, în română (respectarea null = ascunsă în seed). */
const paramsText = (p: SimulationParams): string =>
  `penetrare ${fmtNum((p.penetration ?? 1) * 100, 0)}% · respectare ${p.compliance === null ? 'din seed (ascunsă)' : `${fmtNum(p.compliance * 100, 0)}%`} · stimul Explorer +${fmtNum(p.explorer_compliance_uplift * 100, 0)} p.p. (ipoteză)`

export interface SimulationTabProps {
  token: string
  onAuthLost: () => void
  /** Când se schimbă, rulează simularea cu parametrii curenți (folosit de autopilot). */
  autoRunToken?: number
}

/** Simularea deterministă (fără vs cu PulseStage). Afișează doar ce calculează backend-ul. */
export function SimulationTab({ token, onAuthLost, autoRunToken = 0 }: SimulationTabProps) {
  const [seed, setSeed] = useState(42)
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>(150)
  const [start, setStart] = useState<'saturated' | 'current'>('saturated')
  const [params, setParams] = useState<SimParamsValue>(DEFAULT_SIM_PARAMS)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<SimulateResult | null>(null)
  const [ranAt, setRanAt] = useState<string | null>(null)
  /** Schimbă la fiecare rulare: replay-ul se montează din nou (pornire de la pasul 0). */
  const [runId, setRunId] = useState(0)
  const [geo, setGeo] = useState<Record<string, ZoneGeo> | null>(null)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [sweep, setSweep] = useState<SimulateSweepResult | null>(null)
  const [sweepLoading, setSweepLoading] = useState(false)
  const [sweepError, setSweepError] = useState<string | null>(null)
  const reduced = useReduced()

  /** Slidere → valori stabile după o pauză; o singură rulare pentru o mișcare continuă. */
  const debounced = useDebouncedValue(params, SLIDER_DEBOUNCE_MS)
  const baseKey = `${seed}|${duration}|${start}`
  const debouncedBaseKey = useDebouncedValue(baseKey, SLIDER_DEBOUNCE_MS)
  /** Numără cererile: un răspuns vechi nu îl suprascrie pe cel nou. */
  const simSeq = useRef(0)
  const sweepSeq = useRef(0)
  const hasResult = useRef(false)

  useEffect(() => {
    let alive = true
    fetchZoneMeta()
      .then((zones) => {
        if (alive) setGeo(buildZoneGeo(zones))
      })
      .catch((err: unknown) => {
        if (alive) setGeoError(errorMessage(err))
      })
    return () => {
      alive = false
    }
  }, [])

  const bodyFor = (p: SimParamsValue): SimulateBody => ({
    seed,
    duration_min: duration,
    start,
    include_timeline: true,
    penetration: p.penetration,
    compliance: p.compliance,
    explorer_compliance_uplift: p.uplift,
  })

  const execute = async (p: SimParamsValue = params) => {
    const mine = ++simSeq.current
    setRunning(true)
    setError(null)
    try {
      const res = await postSimulate(token, bodyFor(p))
      if (mine !== simSeq.current) return
      hasResult.current = true
      setResult(res)
      setRunId((n) => n + 1)
      setRanAt(new Date().toLocaleTimeString('ro-RO'))
    } catch (err) {
      if (mine !== simSeq.current) return
      if (err instanceof AdminAuthError) onAuthLost()
      setError(errorMessage(err))
    } finally {
      if (mine === simSeq.current) setRunning(false)
    }
  }

  const runSweep = async (p: SimParamsValue) => {
    const mine = ++sweepSeq.current
    setSweepLoading(true)
    setSweepError(null)
    try {
      const res = await postSimulateSweep(token, {
        seed,
        duration_min: duration,
        start,
        penetrations: [...SWEEP_PENETRATIONS],
        compliance: p.compliance,
        explorer_compliance_uplift: p.uplift,
      })
      if (mine !== sweepSeq.current) return
      setSweep(res)
    } catch (err) {
      if (mine !== sweepSeq.current) return
      if (err instanceof AdminAuthError) onAuthLost()
      setSweepError(errorMessage(err))
    } finally {
      if (mine === sweepSeq.current) setSweepLoading(false)
    }
  }

  const run = (e: FormEvent) => {
    e.preventDefault()
    void execute(params)
    void runSweep(params)
  }

  // Autopilotul cere o rulare (la schimbarea jetonului), nu la fiecare re-randare.
  useEffect(() => {
    if (autoRunToken > 0) {
      void execute(params)
      void runSweep(params)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRunToken])

  // Slider mișcat (după debounce): relansează simularea doar dacă există deja un rezultat.
  const firstSlider = useRef(true)
  useEffect(() => {
    if (firstSlider.current) {
      firstSlider.current = false
      return
    }
    if (hasResult.current) void execute(debounced)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  // Curba efect vs penetrare: se calculează la montare și se reface la schimbarea respectării, stimulului sau a seed/durată/pornire.
  // Penetrarea nu intră aici: sweep-ul o variază deja pe cele 5 puncte.
  useEffect(() => {
    void runSweep(debounced)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced.compliance, debounced.uplift, debouncedBaseKey])

  const keys = result
    ? [...new Set([...Object.keys(result.without), ...Object.keys(result.with)])].filter((k) => k !== 'zones')
    : []

  const points: ReadonlyArray<PenetrationSweepPoint> | null = sweep?.penetration_sweep ?? null
  const sweepParams = sweep?.params ?? result?.params ?? null
  const sweepAssumptions = sweep?.assumptions ?? result?.assumptions ?? []

  return (
    <div className="sim-tab">
      <div className="ad-view ad-view--split">
        <section className="ad-panel" aria-labelledby="ad-sim-title">
          <header className="ad-panel__head">
            <h2 id="ad-sim-title">Simulare</h2>
            <span className="ad-panel__age">Date simulate, deterministe</span>
          </header>
          <form className="ad-form" onSubmit={(e) => void run(e)}>
            <label className="ad-rec__label" htmlFor="ad-sim-seed">Seed</label>
            <input id="ad-sim-seed" className="ad-select" type="number" min={0} max={2147483647} value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} />
            <label className="ad-rec__label" htmlFor="ad-sim-duration">Durată</label>
            <select id="ad-sim-duration" className="ad-select" value={duration} onChange={(e) => setDuration(Number(e.target.value) as (typeof DURATIONS)[number])}>
              {DURATIONS.map((d) => (
                <option key={d} value={d}>{`${d} min`}</option>
              ))}
            </select>
            <label className="ad-rec__label" htmlFor="ad-sim-start">Pornire</label>
            <select id="ad-sim-start" className="ad-select" value={start} onChange={(e) => setStart(e.target.value as 'saturated' | 'current')}>
              <option value="saturated">Saturată (scenariul de criză)</option>
              <option value="current">Starea curentă</option>
            </select>
            <SimParams value={params} onChange={setParams} />
            <div className="ad-form__actions">
              <button type="submit" className="ad-btn ad-btn--primary" disabled={running}>{running ? 'Se calculează…' : 'Rulează simularea'}</button>
            </div>
            {error && <p role="alert" className="ad-queue__error">{error}</p>}
          </form>
        </section>

        <section className="ad-panel" aria-labelledby="ad-sim-result-title">
          <header className="ad-panel__head">
            <h2 id="ad-sim-result-title">Rezultat</h2>
            <span className="ad-panel__age">{ranAt ? `calculat la ${ranAt}` : 'nerulată'}</span>
          </header>
          {!result && <p className="ad-empty">Rulează simularea ca să vezi comparația fără și cu PulseStage.</p>}
          {result && (
            <>
              <p className="ad-empty">{`Pornire ${result.start_clock} · ${result.duration_min} min · seed ${result.seed}`}</p>
              {result.params && <p className="ad-empty sim-params__echo">{`Parametri: ${paramsText(result.params)}`}</p>}
              <div className="ad-table-wrap">
                <table className="ad-table">
                  <caption className="sr-only">Comparație fără și cu PulseStage</caption>
                  <thead>
                    <tr>
                      <th scope="col">Indicator</th>
                      <th scope="col">Fără</th>
                      <th scope="col">Cu PulseStage</th>
                      <th scope="col">Diferență</th>
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map((k) => (
                      <tr key={k}>
                        <th scope="row">{rowLabel(k)}</th>
                        <td>{cell(result.without[k])}</td>
                        <td>{cell(result.with[k])}</td>
                        <td>{cell(result.delta[k])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 className="ad-sim__sub">Ipoteze</h3>
              <ul className="ad-empty">
                {result.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {result?.timeline && (
        <ReplayView
          key={runId}
          result={{ ...result, timeline: result.timeline }}
          geo={geo}
          geoError={geoError}
          autoplay={!reduced}
        />
      )}

      <PenetrationChart
        points={points}
        loading={sweepLoading}
        error={sweepError}
        params={sweepParams}
        assumptions={sweepAssumptions}
      />
    </div>
  )
}
