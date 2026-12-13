import { useEffect, useMemo, useState } from 'react'
import { AdminAuthError, fetchDecisions } from '../admin/api'
import { fmtAge, fmtPct } from '../admin/format'
import { readToken } from '../admin/session'
import type { DecisionLog } from '../admin/types'
import { useLiveState, type ConnectionState } from '../hooks/useLiveState'
import { QrCode } from './QrCode'
import './present.css'

const CONNECTION_TEXT: Record<ConnectionState, string> = {
  live: 'Live',
  reconnecting: 'Reconectare…',
  polling: 'Sondare',
  offline: 'Offline',
}

const CROWD_TEXT: Record<string, string> = { high: 'Aglomerat', moderate: 'Mediu', low: 'Liber' }

const DECISION_TEXT: Record<DecisionLog['decision'], string> = { approved: 'Aprobată', rejected: 'Respinsă' }

/** Reîmprospătarea deciziilor (ele nu sunt în stare publică). */
const DECISION_POLL_MS = 10_000

/** Ultima decizie: cea mai recentă după momentul `at` (ISO). */
const latestDecision = (items: DecisionLog[]): DecisionLog | null =>
  items.reduce<DecisionLog | null>((best, d) => (best === null || d.at > best.at ? d : best), null)

/**
 * Ecranul de prezentare (proiector): QR către aplicația participantului, starea live și ultima decizie.
 * Nu afișează nimic inventat: fiecare cifră are vechimea ei.
 */
export function PresentApp() {
  const live = useLiveState({ audience: 'public' })
  const [decisions, setDecisions] = useState<DecisionLog[] | null>(null)
  const [decisionsAt, setDecisionsAt] = useState<number | null>(null)
  const [decisionNote, setDecisionNote] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const target = useMemo(() => `${window.location.origin}/`, [])

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(tick)
  }, [])

  useEffect(() => {
    let alive = true
    const load = () => {
      fetchDecisions(readToken() ?? '')
        .then((items) => {
          if (!alive) return
          setDecisions(items)
          setDecisionsAt(Date.now())
          setDecisionNote(null)
        })
        .catch((err: unknown) => {
          if (!alive) return
          setDecisionNote(
            err instanceof AdminAuthError
              ? 'Ultima decizie apare după autentificarea organizatorului în această filă.'
              : 'Ultima decizie nu poate fi încărcată acum.',
          )
        })
    }
    load()
    const poll = window.setInterval(load, DECISION_POLL_MS)
    return () => {
      alive = false
      window.clearInterval(poll)
    }
  }, [])

  const last = decisions ? latestDecision(decisions) : null
  const zones = live.state?.zones ?? []

  return (
    <main className="present">
      <header className="present__head">
        <div className="present__brand">
          <span className="present__name">PulseStage</span>
          <span className="present__role">Ecran de prezentare</span>
        </div>
        <span className="present__conn" role="status">
          {`${CONNECTION_TEXT[live.connection]} · date ${fmtAge(live.lastUpdated, now)}`}
        </span>
      </header>

      <div className="present__grid">
        <section className="present__join" aria-labelledby="present-join-title">
          <h2 id="present-join-title">Deschide aplicația festivalului</h2>
          <QrCode value={target} size={340} />
          <p className="present__url">{target}</p>
          <p className="present__hint">Scanează codul cu telefonul. Locația rămâne zona aleasă manual.</p>
        </section>

        <section className="present__zones" aria-labelledby="present-zones-title">
          <h2 id="present-zones-title">Aglomerație acum</h2>
          <p className="present__age">{`Actualizat ${fmtAge(live.lastUpdated, now)}`}</p>
          {zones.length === 0 ? (
            <p className="present__empty">Se încarcă zonele…</p>
          ) : (
            <ul className="present__zonelist">
              {zones.map((z) => (
                <li key={z.id} className={`present__zone present__zone--${z.crowd}`}>
                  <span className="present__zone-name">{z.name}</span>
                  <span className="present__zone-pct">{fmtPct(z.occupancy)}</span>
                  <span className="present__zone-level">{CROWD_TEXT[z.crowd] ?? z.crowd}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="present__decision" aria-labelledby="present-decision-title">
          <h2 id="present-decision-title">Ultima decizie</h2>
          {decisionNote && <p className="present__empty">{decisionNote}</p>}
          {!decisionNote && decisions === null && <p className="present__empty">Se încarcă…</p>}
          {!decisionNote && decisions !== null && last === null && <p className="present__empty">Nicio decizie încă.</p>}
          {last && (
            <>
              <p className="present__decision-title">{last.title}</p>
              <p className="present__decision-meta">
                {`${DECISION_TEXT[last.decision]} · ora ${last.clock ?? '–'} · ${fmtAge(decisionsAt, now)}`}
              </p>
              {last.applied.length > 0 && <p className="present__decision-applied">{last.applied.join(' · ')}</p>}
            </>
          )}
        </section>
      </div>
    </main>
  )
}
