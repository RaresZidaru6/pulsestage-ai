import { useState } from 'react'
import { Mic, MicOff } from 'lucide-react'
import { Button } from '../../ui/Button'
import { Chip } from '../../ui/Chip'
import { useSpeech } from '../../hooks/useSpeech'
import { errorText } from '../controls'
import { STAFF_TEMPLATES, zoneName } from '../zones'
import type { OfflineQueue } from '../useOfflineQueue'
import type { ReportReply, StaffSession, StaffTemplate } from '../types'

export interface ReportScreenProps {
  session: StaffSession
  queue: OfflineQueue
}

const MAX_LEN = 500

interface Note {
  tone: 'ok' | 'warn' | 'err'
  text: string
}

export function ReportScreen({ session, queue }: ReportScreenProps) {
  const speech = useSpeech()
  const [template, setTemplate] = useState<StaffTemplate>('alta')
  const [text, setText] = useState('')
  const [appended, setAppended] = useState('')
  const [note, setNote] = useState<Note | null>(null)
  const [busy, setBusy] = useState(false)
  const zone = zoneName(session.zoneId)

  const canAppend = !speech.listening && speech.transcript.trim() !== '' && speech.transcript !== appended

  const appendTranscript = () => {
    const t = speech.transcript.trim()
    setText((prev) => (prev ? `${prev} ${t}` : t).slice(0, MAX_LEN))
    setAppended(speech.transcript)
  }

  const send = async () => {
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    setNote(null)
    try {
      const r = await queue.submit<ReportReply>('report', '/api/staff/report', { text: body, zone_id: session.zoneId, template }, `Raport · ${zone}`)
      if (r.queued) setNote({ tone: 'warn', text: 'Salvat pe dispozitiv. Se trimite când revine rețeaua.' })
      else if (r.reply?.duplicate) setNote({ tone: 'ok', text: 'Raportul era deja primit.' })
      else if (r.reply?.merged) setNote({ tone: 'ok', text: 'Raport adăugat la un incident existent.' })
      else setNote({ tone: 'ok', text: 'Raport trimis. Mulțumesc!' })
      setText('')
      setAppended('')
    } catch (err) {
      setNote({ tone: 'err', text: errorText(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="st-screen" aria-labelledby="st-report-title">
      <h2 id="st-report-title" className="st-h2">Raport rapid</h2>
      <p className="st-muted">Privat, ajunge doar la triajul staff-ului. Zona: {zone}.</p>

      <div className="st-field">
        <span className="st-label" id="st-template-label">Tip</span>
        <div className="st-chips" role="group" aria-labelledby="st-template-label">
          {STAFF_TEMPLATES.map((t) => (
            <Chip key={t.id} selected={template === t.id} onClick={() => setTemplate(t.id)}>
              {t.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="st-field">
        <label htmlFor="st-report-text" className="st-label">Ce se întâmplă</label>
        <textarea
          id="st-report-text"
          className="st-textarea"
          rows={4}
          maxLength={MAX_LEN}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Scrie scurt: ce, unde, cât de urgent"
        />
        <span className="st-muted st-count-chars">{`${text.length}/${MAX_LEN}`}</span>
      </div>

      {speech.isSupported ? (
        <div className="st-voice">
          <Button
            variant={speech.listening ? 'live' : 'secondary'}
            size="lg"
            onClick={() => (speech.listening ? speech.stop() : speech.start())}
            icon={speech.listening ? <MicOff size={24} aria-hidden="true" /> : <Mic size={24} aria-hidden="true" />}
          >
            {speech.listening ? 'Oprește dictarea' : 'Dictează'}
          </Button>
          {speech.listening ? <p className="st-muted" role="status">Te ascult…</p> : null}
          {speech.transcript && !speech.listening ? <p className="st-transcript">{`„${speech.transcript}”`}</p> : null}
          {canAppend ? (
            <Button variant="ghost" size="lg" onClick={appendTranscript}>Adaugă în text</Button>
          ) : null}
          {speech.error ? <p className="st-error" role="alert">{speech.error}</p> : null}
        </div>
      ) : (
        <p className="st-muted">Dictarea nu e disponibilă pe acest dispozitiv. Scrie textul.</p>
      )}

      <Button variant="live" size="lg" block loading={busy} disabled={!text.trim() || busy} onClick={() => void send()}>
        Trimite raportul
      </Button>

      {note ? <p className={`st-note st-note--${note.tone}`} role="status">{note.text}</p> : null}
    </section>
  )
}
