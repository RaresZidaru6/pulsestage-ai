import type { ClockOut, OpsOut } from './types'
import type { ConnectionState } from '../hooks/useLiveState'
import { COMPLIANCE_LABEL, DASH, fmtAge, fmtNum, fmtPct } from './format'

const CONNECTION_TEXT: Record<ConnectionState, string> = {
  live: 'Live',
  reconnecting: 'Reconectare…',
  polling: 'Sondare',
  offline: 'Offline',
}

export interface TopBarProps {
  ops: OpsOut | null
  clock: ClockOut | null
  connection: ConnectionState
  fetchedAt: number | null
  now: number
  busy: boolean
  onAdvance: (minutes: number) => void
  onToggleAuto: () => void
  onLogout?: () => void
}

/** Bara de sus: ceas și controale de timp, surse de date (real/simulat), calibrare, respectare, conexiune. */
export function TopBar({ ops, clock, connection, fetchedAt, now, busy, onAdvance, onToggleAuto, onLogout }: TopBarProps) {
  const cal = ops?.calibration
  const comp = ops?.compliance as { rate?: number; n?: number } | undefined
  const autoOn = clock?.auto ?? false

  return (
    <header className="ad-top" aria-label="Situația festivalului">
      <div className="ad-top__brand">
        <span className="ad-top__name">PulseStage</span>
        <span className="ad-top__role">Organizator</span>
      </div>

      <div className="ad-clock" aria-label="Ceasul festivalului">
        <span className="ad-clock__time" aria-live="polite">{ops?.clock ?? DASH}</span>
        <div className="ad-clock__ctrl" role="group" aria-label="Avansează ceasul">
          <button type="button" className="ad-btn" onClick={() => onAdvance(5)} disabled={busy}>+5</button>
          <button type="button" className="ad-btn" onClick={() => onAdvance(15)} disabled={busy}>+15</button>
          <button
            type="button"
            className={`ad-btn${autoOn ? ' is-on' : ''}`}
            onClick={onToggleAuto}
            disabled={busy || !clock}
            aria-pressed={autoOn}
          >
            Auto
          </button>
        </div>
      </div>

      <ul className="ad-sources" aria-label="Surse de date">
        {(ops?.data_sources ?? []).map((s) => (
          <li key={s.id} className={`ad-chip ad-chip--${s.kind}`} title={s.status}>
            <span className="ad-chip__kind">{s.kind === 'real' ? 'Real' : 'Simulat'}</span>
            <span className="ad-chip__label">{s.label}</span>
          </li>
        ))}
      </ul>

      <dl className="ad-metrics">
        <div>
          <dt>MAE</dt>
          <dd>
            {cal?.mae !== null && cal?.mae !== undefined ? `${fmtNum(cal.mae, 1)} pp` : DASH}
            <small>{cal ? `n=${fmtNum(cal.n)}` : ''}</small>
          </dd>
        </div>
        <div>
          <dt>{COMPLIANCE_LABEL}</dt>
          <dd>
            {fmtPct(comp?.rate !== undefined ? comp.rate * 100 : null)}
            <small>{comp?.n !== undefined ? `n=${fmtNum(comp.n)}` : ''}</small>
          </dd>
        </div>
      </dl>

      <div className="ad-conn" role="status">
        <span className={`ad-conn__dot ad-conn__dot--${connection}`} aria-hidden="true" />
        <span>{CONNECTION_TEXT[connection]}</span>
        <small>{`date ${fmtAge(fetchedAt, now)}`}</small>
      </div>

      {onLogout && (
        <button type="button" className="ad-btn ad-btn--ghost" onClick={onLogout}>
          Ieși
        </button>
      )}
    </header>
  )
}
