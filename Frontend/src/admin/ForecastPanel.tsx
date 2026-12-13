import { ForecastBand, type ForecastPoint } from '../ui/ForecastBand'
import { Sparkline } from '../ui/Sparkline'
import type { ZoneForecast } from './types'
import { DASH, LEVEL_TEXT, fmtAge, fmtNum, fmtPct } from './format'

export interface ForecastPanelProps {
  zones: ZoneForecast[]
  selectedId: string | null
  onSelect: (id: string) => void
  fetchedAt: number | null
  now: number
}

const fmtRange = (lo: number, hi: number): string => `${fmtNum(lo)}–${fmtNum(hi)}%`

/** Prognoza +15/+30/+60 cu interval (lo–hi). „DEPĂȘIT” dacă un orizont atinge nivelul critic. */
export function ForecastPanel({ zones, selectedId, onSelect, fetchedAt, now }: ForecastPanelProps) {
  const selected = zones.find((z) => z.zone_id === selectedId) ?? zones[0]
  const age = fmtAge(fetchedAt, now)

  const points: ForecastPoint[] = selected
    ? [
        { label: 'acum', mean: selected.now_pct, lo: selected.now_pct, hi: selected.now_pct },
        ...selected.forecast.map((p) => ({ label: p.at, mean: p.pct, lo: p.low, hi: p.high })),
      ]
    : []

  return (
    <section className="ad-panel ad-forecast" aria-labelledby="ad-forecast-title">
      <header className="ad-panel__head">
        <h2 id="ad-forecast-title">Prognoză până la +60 min</h2>
        <span className="ad-panel__age">{age}</span>
      </header>

      {selected && points.length >= 2 ? (
        <ForecastBand
          points={points}
          nowIndex={0}
          label={`Prognoza ocupării pentru ${selected.name}: ${points.map((p) => `${p.label} ${fmtNum(p.mean)}%`).join(', ')}`}
          caption={`${selected.name} · ${age} · interval de încredere afișat ca bandă`}
          className="ad-forecast__chart"
        />
      ) : (
        <p className="ad-empty">–</p>
      )}

      <div className="ad-table-wrap">
        <table className="ad-table">
          <caption className="sr-only">Prognoză pe zone, cu intervale</caption>
          <thead>
            <tr>
              <th scope="col">Zonă</th>
              <th scope="col">Acum</th>
              <th scope="col">+15</th>
              <th scope="col">+30</th>
              <th scope="col">+60</th>
              <th scope="col">Trend</th>
              <th scope="col">Stare</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => {
              const breached = z.forecast.some((p) => p.level === 'critical')
              const at = (h: number) => z.forecast.find((p) => p.horizon_min === h)
              return (
                <tr
                  key={z.zone_id}
                  className={z.zone_id === selected?.zone_id ? 'is-selected' : undefined}
                  onClick={() => onSelect(z.zone_id)}
                >
                  <th scope="row">
                    <button type="button" className="ad-table__zone" aria-pressed={z.zone_id === selected?.zone_id} onClick={() => onSelect(z.zone_id)}>
                      {z.name}
                    </button>
                  </th>
                  <td>{fmtPct(z.now_pct)}</td>
                  {[15, 30, 60].map((h) => {
                    const p = at(h)
                    return (
                      <td key={h} title={p ? `până la ${p.at}` : undefined}>
                        {p ? (
                          <>
                            <span>{fmtPct(p.pct)}</span>
                            <small>{fmtRange(p.low, p.high)}</small>
                          </>
                        ) : (
                          DASH
                        )}
                      </td>
                    )
                  })}
                  <td>
                    {z.trend.length >= 2 ? (
                      <Sparkline values={z.trend} label={`Trend ${z.name}`} animated={false} width={64} height={22} />
                    ) : (
                      DASH
                    )}
                  </td>
                  <td>
                    <span className={`ad-state ad-state--${z.level}`}>{LEVEL_TEXT[z.level]}</span>
                    {breached && <span className="ad-state ad-state--breach">DEPĂȘIT</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
