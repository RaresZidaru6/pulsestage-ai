import { useEffect, useRef, useState, type FormEvent } from 'react'
import { errorMessage, fetchAdminState, postTriage } from './api'
import { useLoad, type TabCommon } from './useLoad'
import { DASH, fmtAge } from './format'
import { INCIDENT_TYPE_TEXT, SEVERITY_TEXT } from './scenarios'
import { finalTranscript, getSpeechCtor, type SpeechCtor, type SpeechRecognitionLike, type SpeechResultLike } from './speech'
import type { AdminState, Incident } from './types'

const MAX_TRIAGE = 500

const clockOf = (iso: string): string => {
  const t = Date.parse(iso)
  return Number.isNaN(t) ? DASH : new Date(t).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })
}

/** Incidentele (inclusiv cele private) și formularul de triaj din text liber, cu dictare vocală dacă browserul o suportă. */
export function IncidentsTab({ token, now, trigger, onAuthLost }: TabCommon) {
  const { data, error, loadedAt, reload } = useLoad<AdminState>(() => fetchAdminState(token), trigger, onAuthLost)
  const [text, setText] = useState('')
  const [zoneId, setZoneId] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [triageError, setTriageError] = useState<string | null>(null)
  const [listening, setListening] = useState(false)
  const [speech] = useState<SpeechCtor | null>(() => getSpeechCtor())
  const recognition = useRef<SpeechRecognitionLike | null>(null)

  useEffect(() => () => recognition.current?.stop(), [])

  const zoneName = (id: string | null) => data?.zones.find((z) => z.id === id)?.name ?? (id ?? DASH)
  const incidents: Incident[] = data ? [...data.incidents].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)) : []

  const toggleVoice = () => {
    if (!speech) return
    if (listening) {
      recognition.current?.stop()
      setListening(false)
      return
    }
    const rec = new speech()
    rec.lang = 'ro-RO'
    rec.continuous = false
    rec.interimResults = false
    rec.onresult = (event: SpeechResultLike) => {
      const said = finalTranscript(event)
      if (said) setText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${said}`.slice(0, MAX_TRIAGE))
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    recognition.current = rec
    rec.start()
    setListening(true)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || sending) return
    setSending(true)
    setTriageError(null)
    setResult(null)
    try {
      const res = await postTriage(token, { text: text.trim(), reporter: 'organizator', zone_id: zoneId || null })
      setResult(res.merged ? 'S-a unit cu un incident deja semnalat (deduplicare 10 min).' : 'Incident nou creat din triaj (privat).')
      setText('')
      reload()
    } catch (err) {
      setTriageError(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="ad-view ad-view--split">
      <section className="ad-panel" aria-labelledby="ad-incidents-title">
        <header className="ad-panel__head">
          <h2 id="ad-incidents-title">Incidente</h2>
          <span className="ad-panel__age">{data ? `${incidents.length} · ${fmtAge(loadedAt, now)}` : 'Se încarcă…'}</span>
        </header>
        {error && <p className="ad-queue__error" role="alert">{error}</p>}
        {data && incidents.length === 0 && <p className="ad-empty">Niciun incident.</p>}
        <ul className="ad-incidents" aria-label="Incidente, cel mai recent primul">
          {incidents.map((inc) => (
            <li key={inc.id} className={`ad-inc ad-inc--${inc.severity}${inc.resolved ? ' is-resolved' : ''}`}>
              <div className="ad-timeline__head">
                <span className={`ad-prio ad-prio--${inc.severity === 'critical' ? 'critical' : inc.severity === 'warning' ? 'high' : 'low'}`}>
                  {SEVERITY_TEXT[inc.severity]}
                </span>
                <span className="ad-rec__type">{INCIDENT_TYPE_TEXT[inc.type]}</span>
                {inc.private && <span className="ad-rec__type">privat</span>}
                {inc.resolved && <span className="ad-rec__type">rezolvat</span>}
                <time className="ad-rec__clock">{clockOf(inc.timestamp)}</time>
              </div>
              <p className="ad-rec__title">{inc.title}</p>
              {inc.description && <p className="ad-empty">{inc.description}</p>}
              <p className="ad-empty">{`${zoneName(inc.affected_zone_id)} · ${fmtAge(Date.parse(inc.timestamp), now)}`}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="ad-panel" aria-labelledby="ad-triage-title">
        <header className="ad-panel__head">
          <h2 id="ad-triage-title">Triaj din text liber</h2>
          <span className="ad-panel__age">Intern, nu apare public</span>
        </header>
        <form className="ad-form" onSubmit={(e) => void submit(e)}>
          <label className="ad-rec__label" htmlFor="ad-triage-text">Descrie situația</label>
          <textarea
            id="ad-triage-text"
            className="ad-rec__announce"
            rows={4}
            maxLength={MAX_TRIAGE}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ex.: cineva a leșinat lângă Techno Tent"
          />
          <p className="ad-empty">{`${text.length}/${MAX_TRIAGE} caractere`}</p>
          <label className="ad-rec__label" htmlFor="ad-triage-zone">Zonă (opțional)</label>
          <select id="ad-triage-zone" className="ad-select" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
            <option value="">Fără zonă</option>
            {(data?.zones ?? []).map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
          <div className="ad-form__actions">
            <button type="submit" className="ad-btn ad-btn--primary" disabled={sending || !text.trim()}>
              {sending ? 'Se trimite…' : 'Trimite la triaj'}
            </button>
            {speech && (
              <button type="button" className={`ad-btn${listening ? ' is-on' : ''}`} aria-pressed={listening} onClick={toggleVoice}>
                {listening ? 'Oprește dictarea' : 'Dictează (ro-RO)'}
              </button>
            )}
          </div>
          {result && <p role="status" className="ad-form__ok">{result}</p>}
          {triageError && <p role="alert" className="ad-queue__error">{triageError}</p>}
        </form>
      </section>
    </div>
  )
}
