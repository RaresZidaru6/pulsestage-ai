import { fetchDecisions } from './api'
import { useLoad, type TabCommon } from './useLoad'
import { DASH, fmtAge, fmtNum } from './format'

/** Decision Log: fiecare decizie (append-only) cu motivul, cifrele folosite și timpul de reacție. */
export function DecisionLogTab({ token, now, trigger, onAuthLost }: TabCommon) {
  const { data, error, loadedAt } = useLoad(() => fetchDecisions(token), trigger, onAuthLost)

  return (
    <section className="ad-panel ad-view" aria-labelledby="ad-decisions-title">
      <header className="ad-panel__head">
        <h2 id="ad-decisions-title">Decision Log</h2>
        <span className="ad-panel__age">{data ? `${data.length} decizii · ${fmtAge(loadedAt, now)}` : 'Se încarcă…'}</span>
      </header>
      {error && <p className="ad-queue__error" role="alert">{error}</p>}
      {data && data.length === 0 && <p className="ad-empty">Nicio decizie încă. Deciziile apar aici după Aprobă sau Respinge.</p>}
      {data && data.length > 0 && (
        <ol className="ad-timeline" aria-label="Decizii în ordine cronologică inversă">
          {[...data].reverse().map((d) => (
            <li key={d.id} className={`ad-timeline__item ad-timeline__item--${d.decision}`}>
              <div className="ad-timeline__head">
                <time>{d.clock ?? DASH}</time>
                <span className={`ad-state ${d.decision === 'approved' ? 'ad-state--ok' : 'ad-state--closed'}`}>
                  {d.decision === 'approved' ? 'Aprobată' : 'Respinsă'}
                </span>
                <span className="ad-timeline__react">{`reacție ${d.reaction_seconds === null ? DASH : `${fmtNum(d.reaction_seconds, 0)} s`}`}</span>
              </div>
              <p className="ad-timeline__title">{d.title}</p>
              <p className="ad-empty">{`${d.reason} · decis de ${d.by}`}</p>
              {d.note && <p className="ad-empty">{`Notă: ${d.note}`}</p>}
              {d.applied.length > 0 && <p className="ad-empty">{`Aplicat: ${d.applied.join(', ')}`}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
