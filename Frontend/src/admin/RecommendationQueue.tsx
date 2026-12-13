import { useEffect, useRef } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { useTransitions } from '../ui/motion'
import type { Recommendation } from './types'
import { DASH, PRIORITY_TEXT, REC_TYPE_TEXT, fmtAge, fmtNum } from './format'

export interface RecommendationQueueProps {
  recs: Recommendation[]
  focusedId: string | null
  busyId: string | null
  error: string | null
  drafts: Record<string, string>
  onDraft: (id: string, value: string) => void
  now: number
  fetchedAt: number | null
  onFocus: (id: string) => void
  onDecide: (rec: Recommendation, decision: 'approve' | 'reject', announcement: string) => void
}

/** Playbook-ul unei recomandări: pași (dacă există în acțiune). */
const stepsOf = (rec: Recommendation): string[] => {
  const steps = rec.action?.steps
  return Array.isArray(steps) ? steps.filter((s): s is string => typeof s === 'string') : []
}

/** Cifrele din `data_used`: acum și +30 min cu intervalul lor (lipsă → „–”). */
const dataLine = (rec: Recommendation): string => {
  const d = rec.data_used
  const num = (v: unknown) => (typeof v === 'number' ? fmtNum(v) : DASH)
  const interval = Array.isArray(d.interval_30) && d.interval_30.length === 2 ? `${num(d.interval_30[0])}–${num(d.interval_30[1])}%` : DASH
  return `Acum ${num(d.now_pct)}% · +30 min ${num(d.forecast_30)}% (interval ${interval})`
}

/**
 * Coada de recomandări, ordonată critic > ridicat > mediu > scăzut.
 * Anunțul e editabil; Aprobă trimite textul editat. Nimic nu se aplică fără decizie explicită.
 */
export function RecommendationQueue({ recs, focusedId, busyId, error, drafts, onDraft, now, fetchedAt, onFocus, onDecide }: RecommendationQueueProps) {
  const t = useTransitions()

  const itemRefs = useRef<Record<string, HTMLLIElement | null>>({})

  // Mutarea focusului (J/K) aduce cardul în vizor.
  useEffect(() => {
    if (focusedId) itemRefs.current[focusedId]?.scrollIntoView({ block: 'nearest' })
  }, [focusedId])

  const draftOf = (rec: Recommendation) => drafts[rec.id] ?? rec.proposed_announcement ?? ''

  return (
    <section className="ad-panel ad-queue" aria-labelledby="ad-queue-title">
      <header className="ad-panel__head">
        <h2 id="ad-queue-title">Recomandări de aprobat</h2>
        <span className="ad-panel__age">{`${recs.length} în așteptare · ${fmtAge(fetchedAt, now)}`}</span>
      </header>
      {error && (
        <p className="ad-queue__error" role="alert">
          {error}
        </p>
      )}
      {recs.length === 0 ? (
        <p className="ad-empty">Nicio recomandare în așteptare.</p>
      ) : (
        <ol className="ad-queue__list" aria-label="Recomandări în ordinea priorității">
          <AnimatePresence initial={false}>
            {recs.map((rec) => {
              const focused = rec.id === focusedId
              const steps = stepsOf(rec)
              const busy = busyId === rec.id
              return (
                <m.li
                  key={rec.id}
                  ref={(el: HTMLLIElement | null) => {
                    itemRefs.current[rec.id] = el
                  }}
                  layout={t.reduced ? false : 'position'}
                  initial={t.reduced ? false : { opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={t.reduced ? { opacity: 0 } : { opacity: 0, x: 24, height: 0, marginBottom: 0 }}
                  transition={t.reduced ? t.base : { duration: 0.22 }}
                  className={`ad-rec ad-rec--${rec.priority}${focused ? ' is-focused' : ''}`}
                  aria-current={focused ? 'true' : undefined}
                  onFocus={() => onFocus(rec.id)}
                  onClick={() => onFocus(rec.id)}
                >
                  <div className="ad-rec__head">
                    <span className={`ad-prio ad-prio--${rec.priority}`}>{PRIORITY_TEXT[rec.priority]}</span>
                    <span className="ad-rec__type">{REC_TYPE_TEXT[rec.type] ?? rec.type}</span>
                    {rec.last_resort && <span className="ad-rec__type">ultima instanță</span>}
                    <span className="ad-rec__clock">{rec.created_clock ?? DASH}</span>
                  </div>
                  <h3 className="ad-rec__title">{rec.title}</h3>
                  <p className="ad-rec__zone">{rec.zone}</p>
                  <p className="ad-rec__reason">{rec.reason}</p>
                  {steps.length > 0 && (
                    <ol className="ad-rec__steps" aria-label="Pași de playbook">
                      {steps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>
                  )}
                  <label className="ad-rec__label" htmlFor={`ann-${rec.id}`}>Anunț către public</label>
                  <textarea
                    id={`ann-${rec.id}`}
                    className="ad-rec__announce"
                    rows={2}
                    maxLength={600}
                    value={draftOf(rec)}
                    onChange={(e) => onDraft(rec.id, e.target.value)}
                    onFocus={() => onFocus(rec.id)}
                  />
                  <div className="ad-rec__actions">
                    <button type="button" className="ad-btn ad-btn--primary" disabled={busy} onClick={() => onDecide(rec, 'approve', draftOf(rec))}>
                      Aprobă <kbd>A</kbd>
                    </button>
                    <button type="button" className="ad-btn" disabled={busy} onClick={() => onDecide(rec, 'reject', draftOf(rec))}>
                      Respinge <kbd>R</kbd>
                    </button>
                    <span className="ad-rec__hint">{dataLine(rec)}</span>
                  </div>
                </m.li>
              )
            })}
          </AnimatePresence>
        </ol>
      )}
    </section>
  )
}
