import { useEffect, useRef, useState, type FormEvent } from 'react'
import { errorMessage, fetchAdminState, postAdmin, updateZone } from './api'
import { useLoad, type TabCommon } from './useLoad'
import { DASH, LEVEL_TEXT, fmtAge, fmtNum } from './format'
import { INCIDENT_TYPE_TEXT, SCENARIOS, SEVERITY_TEXT, type Scenario } from './scenarios'
import type { AdminState, AdminZone, Artist, IncidentType, Severity, ZoneStatus } from './types'

/** Intervalul simulatorului de ocupare (ms), ca în panoul legacy. */
const SIM_INTERVAL_MS = 10_000

export interface ControlsTabProps extends TabCommon {
  onScenario: (s: Scenario) => void
  /** Reîmprospătează datele dashboard-ului după o acțiune. */
  onChanged: () => Promise<void>
  busy: boolean
}

const STATUS_TEXT: Record<ZoneStatus, string> = { open: 'deschisă', crowded: 'aglomerată', closed: 'închisă' }

/** Ocupare simulată deterministă (±4 pp în jurul valorii curente), pentru simulatorul de ocupare. */
const jitter = (base: number, index: number, tick: number): number => Math.min(100, Math.max(0, Math.round(base + 4 * Math.sin(tick * 0.7 + index * 1.3))))

function ZoneRow({ zone, disabled, onCapacity, onToggle }: { zone: AdminZone; disabled: boolean; onCapacity: (v: number) => void; onToggle: () => void }) {
  const [draft, setDraft] = useState<number | null>(null)
  const value = draft ?? zone.capacity_percent
  const closed = zone.status === 'closed'

  const commit = () => {
    if (draft !== null && draft !== zone.capacity_percent) onCapacity(draft)
    setDraft(null)
  }

  return (
    <li className="ad-ctl__zone">
      <div className="ad-ctl__zone-head">
        <span className="ad-ctl__name">{zone.name}</span>
        <span className={`ad-state ad-state--${closed ? 'closed' : zone.status === 'crowded' ? 'critical' : 'ok'}`}>{STATUS_TEXT[zone.status]}</span>
        <button type="button" className="ad-btn" disabled={disabled} onClick={onToggle}>
          {closed ? 'Deschide zona' : 'Închide zona'}
        </button>
      </div>
      <label className="ad-ctl__slider">
        <span className="sr-only">{`Ocupare ${zone.name}`}</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={value}
          aria-valuetext={`${value}%`}
          disabled={disabled}
          onChange={(e) => setDraft(Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
        />
        <output>{`${fmtNum(value)}%`}</output>
      </label>
      <small className="ad-empty">{`Așteptare ${fmtNum(zone.wait_time_minutes)} min · ${LEVEL_TEXT[closed ? 'closed' : value >= 80 ? 'critical' : value >= 60 ? 'warning' : 'ok']}`}</small>
    </li>
  )
}

/** Controalele legacy (paritate cu admin_panel.html): ocupare, închidere, program, incidente, scenarii, reset. */
export function ControlsTab({ token, now, trigger, onAuthLost, onScenario, onChanged, busy }: ControlsTabProps) {
  const { data, error, loadedAt, reload } = useLoad<AdminState>(() => fetchAdminState(token), trigger, onAuthLost)
  const [actionError, setActionError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const [resetArmed, setResetArmed] = useState(false)
  const [simOn, setSimOn] = useState(false)
  const [incType, setIncType] = useState<IncidentType>('lost_and_found')
  const [incSeverity, setIncSeverity] = useState<Severity>('info')
  const [incZone, setIncZone] = useState('bar_central')
  const [incTitle, setIncTitle] = useState('')
  const [incDesc, setIncDesc] = useState('')
  const [incOk, setIncOk] = useState<string | null>(null)
  const zonesRef = useRef<AdminZone[]>([])
  const tickRef = useRef(0)

  useEffect(() => {
    zonesRef.current = data?.zones ?? []
  }, [data])

  /** Rulează o acțiune: afișează eroarea, apoi reîncarcă tab-ul și dashboard-ul. */
  const run = async (fn: () => Promise<unknown>) => {
    setWorking(true)
    setActionError(null)
    try {
      await fn()
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setWorking(false)
      reload()
      await onChanged()
    }
  }

  // Simulatorul de ocupare (paritate cu legacy): date simulate, marcate ca atare în interfață.
  useEffect(() => {
    if (!simOn) return
    const id = window.setInterval(() => {
      tickRef.current += 1
      const payload = zonesRef.current
        .filter((z) => z.status !== 'closed')
        .map((z, i) => ({ id: z.id, capacity_percent: jitter(z.capacity_percent, i, tickRef.current) }))
      if (payload.length === 0) return
      postAdmin(token, '/api/admin/simulator/tick', { zones: payload })
        .then(() => reload())
        .catch((err: unknown) => {
          setSimOn(false)
          setActionError(errorMessage(err))
        })
    }, SIM_INTERVAL_MS)
    return () => window.clearInterval(id)
    // reload e stabil; zonele se citesc din ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simOn, token])

  const artists: Artist[] = data?.lineup ?? []
  const headliner = artists.find((a) => a.is_headliner)

  const submitIncident = async (e: FormEvent) => {
    e.preventDefault()
    setIncOk(null)
    await run(async () => {
      await postAdmin(token, '/api/admin/incidents', {
        type: incType,
        severity: incSeverity,
        title: incTitle.trim(),
        description: incDesc.trim(),
        affected_zone_id: incZone,
      })
      setIncTitle('')
      setIncDesc('')
      setIncOk('Incident publicat.')
    })
  }

  const zoneOptions = data?.zones ?? []

  return (
    <div className="ad-view ad-ctl">
      <section className="ad-panel" aria-labelledby="ad-ctl-zones">
        <header className="ad-panel__head">
          <h2 id="ad-ctl-zones">Ocupare pe zone</h2>
          <span className="ad-panel__age">{data ? fmtAge(loadedAt, now) : 'Se încarcă…'}</span>
        </header>
        {error && <p className="ad-queue__error" role="alert">{error}</p>}
        <label className="ad-ctl__sim">
          <input type="checkbox" checked={simOn} onChange={(e) => setSimOn(e.target.checked)} />
          <span>Simulator de ocupare (date simulate, la 10 s)</span>
        </label>
        <ul className="ad-ctl__zones" aria-label="Zone">
          {zoneOptions.map((z) => (
            <ZoneRow
              key={z.id}
              zone={z}
              disabled={working || busy}
              onCapacity={(v) =>
                void run(() => updateZone(token, z.id, z.status === 'closed' ? { capacity_percent: v, status: 'open' } : { capacity_percent: v }))
              }
              onToggle={() => void run(() => updateZone(token, z.id, { status: (z.status === 'closed' ? 'open' : 'closed') as ZoneStatus }))}
            />
          ))}
        </ul>
        {data && zoneOptions.length === 0 && <p className="ad-empty">{DASH}</p>}
      </section>

      <section className="ad-panel" aria-labelledby="ad-ctl-scen">
        <header className="ad-panel__head">
          <h2 id="ad-ctl-scen">Scenarii și program</h2>
          <span className="ad-panel__age">Programul artiștilor: ultima instanță</span>
        </header>
        <div className="ad-form__actions ad-form__actions--col">
          {SCENARIOS.map((s) => (
            <button key={s.id} type="button" className="ad-btn" disabled={working || busy} onClick={() => onScenario(s)}>
              {s.label}
            </button>
          ))}
        </div>
        <h3 className="ad-sim__sub">Program</h3>
        <ul className="ad-ctl__lineup" aria-label="Program artiști">
          {artists.map((a) => (
            <li key={a.id}>
              <span>{a.name}</span>
              <small>{`${a.stage_name} · ${a.start_time}–${a.end_time}${a.delay_minutes ? ` · +${a.delay_minutes} min` : ''}`}</small>
            </li>
          ))}
        </ul>
        {headliner && (
          <p className="ad-empty">Întârzierea headlinerului ({headliner.name}) rulează prin scenariul de mai sus.</p>
        )}
      </section>

      <section className="ad-panel" aria-labelledby="ad-ctl-inc">
        <header className="ad-panel__head">
          <h2 id="ad-ctl-inc">Incident manual</h2>
          <span className="ad-panel__age">Public</span>
        </header>
        <form className="ad-form" onSubmit={(e) => void submitIncident(e)}>
          <label className="ad-rec__label" htmlFor="ad-inc-type">Tip</label>
          <select id="ad-inc-type" className="ad-select" value={incType} onChange={(e) => setIncType(e.target.value as IncidentType)}>
            {(Object.keys(INCIDENT_TYPE_TEXT) as IncidentType[]).map((t) => (
              <option key={t} value={t}>{INCIDENT_TYPE_TEXT[t]}</option>
            ))}
          </select>
          <label className="ad-rec__label" htmlFor="ad-inc-sev">Severitate</label>
          <select id="ad-inc-sev" className="ad-select" value={incSeverity} onChange={(e) => setIncSeverity(e.target.value as Severity)}>
            {(Object.keys(SEVERITY_TEXT) as Severity[]).map((s) => (
              <option key={s} value={s}>{SEVERITY_TEXT[s]}</option>
            ))}
          </select>
          <label className="ad-rec__label" htmlFor="ad-inc-zone">Zonă</label>
          <select id="ad-inc-zone" className="ad-select" value={incZone} onChange={(e) => setIncZone(e.target.value)}>
            {zoneOptions.map((z) => (
              <option key={z.id} value={z.id}>{z.name}</option>
            ))}
          </select>
          <label className="ad-rec__label" htmlFor="ad-inc-title">Titlu</label>
          <input id="ad-inc-title" className="ad-select" type="text" required maxLength={120} value={incTitle} onChange={(e) => setIncTitle(e.target.value)} />
          <label className="ad-rec__label" htmlFor="ad-inc-desc">Descriere</label>
          <textarea id="ad-inc-desc" className="ad-rec__announce" rows={2} maxLength={300} value={incDesc} onChange={(e) => setIncDesc(e.target.value)} />
          <div className="ad-form__actions">
            <button type="submit" className="ad-btn ad-btn--primary" disabled={working || busy || !incTitle.trim()}>Publică incidentul</button>
          </div>
          {incOk && <p role="status" className="ad-form__ok">{incOk}</p>}
        </form>
      </section>

      <section className="ad-panel" aria-labelledby="ad-ctl-reset">
        <header className="ad-panel__head">
          <h2 id="ad-ctl-reset">Resetare</h2>
          <span className="ad-panel__age">Revine la datele seed</span>
        </header>
        <div className="ad-form__actions">
          {!resetArmed ? (
            <button type="button" className="ad-btn" disabled={working || busy} onClick={() => setResetArmed(true)}>Resetează datele demo</button>
          ) : (
            <>
              <button
                type="button"
                className="ad-btn ad-btn--primary"
                disabled={working || busy}
                onClick={() => {
                  setResetArmed(false)
                  setSimOn(false)
                  void run(() => postAdmin(token, '/api/admin/reset'))
                }}
              >
                Confirmă resetarea
              </button>
              <button type="button" className="ad-btn" onClick={() => setResetArmed(false)}>Anulează</button>
            </>
          )}
        </div>
      </section>

      {actionError && <p className="ad-banner ad-ctl__error" role="alert">{actionError}</p>}
    </div>
  )
}
