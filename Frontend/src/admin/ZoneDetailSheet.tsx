import { ForecastBand, type ForecastPoint } from '../ui/ForecastBand'
import { Sparkline } from '../ui/Sparkline'
import { Sheet } from '../ui/Sheet'
import type { Calibration, Recommendation, ZoneForecast } from './types'
import { DASH, LEVEL_TEXT, PRIORITY_TEXT, ZONE_TYPE_TEXT, fmtAge, fmtNum, fmtPct } from './format'

export interface ZoneDetailSheetProps {
  zone: ZoneForecast | null
  open: boolean
  onClose: () => void
  calibration: Calibration | undefined
  recs: Recommendation[]
  fetchedAt: number | null
  now: number
}

const fmtRange = (lo: number, hi: number): string => `${fmtNum(lo)}–${fmtNum(hi)}%`

/** Momentul datelor zonei: `updated_at` din backend, altfel momentul sincronizării. */
const dataTime = (zone: ZoneForecast, fetchedAt: number | null): number | null => {
  const parsed = Date.parse(zone.updated_at)
  return Number.isNaN(parsed) ? fetchedAt : parsed
}

/**
 * Detaliile unei zone: valorile curente (cu vechime), prognoza cu intervale, istoricul (trend-ul din ops),
 * calibrarea zonei și recomandările legate. Nicio cifră fără vechime sau fără „–” când lipsește.
 */
export function ZoneDetailSheet({ zone, open, onClose, calibration, recs, fetchedAt, now }: ZoneDetailSheetProps) {
  if (!zone) return <Sheet open={false} onClose={onClose} title="Zonă" />

  const at = dataTime(zone, fetchedAt)
  const age = fmtAge(at, now)
  const cal = calibration?.zones[zone.zone_id]
  const linked = recs.filter((r) => r.zone_id === zone.zone_id)
  const points: ForecastPoint[] = [
    { label: 'acum', mean: zone.now_pct, lo: zone.now_pct, hi: zone.now_pct },
    ...zone.forecast.map((p) => ({ label: p.at, mean: p.pct, lo: p.low, hi: p.high })),
  ]

  return (
    <Sheet open={open} onClose={onClose} title={zone.name} description={`${ZONE_TYPE_TEXT[zone.type]} · ${LEVEL_TEXT[zone.level]} · ${age}`}>
      <div className="ad-zd">
        <dl className="ad-zd__values">
          <div>
            <dt>Ocupare acum</dt>
            <dd>{fmtPct(zone.now_pct)}</dd>
            <small>{`${age} · valoare curentă, fără interval`}</small>
          </div>
          <div>
            <dt>Persoane estimate</dt>
            <dd>{fmtNum(zone.people)}</dd>
            <small>{`densitate ${fmtNum(zone.density, 2)}`}</small>
          </div>
          <div>
            <dt>Până la critic</dt>
            <dd>{zone.time_to_critical_min === null ? DASH : `${fmtNum(zone.time_to_critical_min)} min`}</dd>
            <small>{age}</small>
          </div>
          <div>
            <dt>Timp de așteptare</dt>
            <dd>{zone.wait_time_minutes === null || zone.wait_time_minutes === undefined ? DASH : `${fmtNum(zone.wait_time_minutes)} min`}</dd>
            <small>{age}</small>
          </div>
          <div>
            <dt>Eroare prognoză (MAE)</dt>
            <dd>{cal?.mae !== null && cal?.mae !== undefined ? `${fmtNum(cal.mae, 1)} pp` : DASH}</dd>
            <small>{cal ? `n=${fmtNum(cal.n)} măsurători` : 'fără calibrare'}</small>
          </div>
        </dl>

        <section className="ad-zd__section" aria-labelledby="ad-zd-forecast">
          <h3 id="ad-zd-forecast">Prognoză</h3>
          {zone.forecast.length > 0 ? (
            <ForecastBand
              points={points}
              label={`Prognoza pentru ${zone.name}: ${points.map((p) => `${p.label} ${fmtNum(p.mean)}%`).join(', ')}`}
              caption={`${age} · interval de încredere afișat ca bandă`}
            />
          ) : (
            <p className="ad-empty">–</p>
          )}
          <ul className="ad-zd__horizons">
            {zone.forecast.map((p) => (
              <li key={p.horizon_min}>
                <span>{`+${p.horizon_min} min (${p.at})`}</span>
                <strong>{fmtPct(p.pct)}</strong>
                <small>{`interval ${fmtRange(p.low, p.high)}`}</small>
              </li>
            ))}
          </ul>
        </section>

        <section className="ad-zd__section" aria-labelledby="ad-zd-history">
          <h3 id="ad-zd-history">Istoric</h3>
          {zone.trend.length >= 2 ? (
            <Sparkline values={zone.trend} label={`Istoric ocupare ${zone.name}`} animated={false} width={360} height={56} />
          ) : (
            <p className="ad-empty">–</p>
          )}
          <p className="ad-empty">{`${zone.trend.length} puncte din ultimele măsurători · ${age}`}</p>
        </section>

        <section className="ad-zd__section" aria-labelledby="ad-zd-recs">
          <h3 id="ad-zd-recs">Recomandări legate</h3>
          {linked.length === 0 ? (
            <p className="ad-empty">Nicio recomandare pentru această zonă.</p>
          ) : (
            <ul className="ad-zd__recs">
              {linked.map((r) => (
                <li key={r.id}>
                  <span className={`ad-prio ad-prio--${r.priority}`}>{PRIORITY_TEXT[r.priority]}</span>
                  <span>{r.title}</span>
                  <small>{r.status === 'pending' ? 'în așteptare' : r.status === 'approved' ? 'aprobată' : 'respinsă'}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Sheet>
  )
}
