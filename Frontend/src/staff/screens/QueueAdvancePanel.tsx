import { useState } from 'react'
import { advanceQueue } from '../api'
import { Button } from '../../ui/Button'
import { haptic, useReduced } from '../../ui/motion'
import { errorText } from '../controls'
import { zoneName } from '../zones'
import type { QueueAdvanceReply, StaffSession } from '../types'

/** „Următorul”: cheamă bonul următor din coada zonei de mâncare. Apelul e online (nu intră în coada offline). */
export function QueueAdvancePanel({ session }: { session: StaffSession }) {
  const reduced = useReduced()
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState<QueueAdvanceReply | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const zone = zoneName(session.zoneId)

  const advance = async () => {
    setBusy(true)
    setNote(null)
    haptic(reduced)
    try {
      const next = await advanceQueue(session.token, session.zoneId)
      setReply(next)
      setNote(null)
    } catch (err) {
      setNote(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="st-field" aria-labelledby="st-queue-title">
      <span id="st-queue-title" className="st-label">Coadă virtuală</span>
      <Button variant="live" size="lg" block loading={busy} disabled={busy} onClick={() => void advance()}>
        Următorul
      </Button>
      <p className="st-muted" aria-live="polite">
        {reply && reply.called_number !== null
          ? `Chemat: bonul nr. ${reply.called_number} la ${zone}. Mai așteaptă: ${reply.waiting}.`
          : reply
            ? `La ${zone} nu e nimeni la coadă.`
            : `Cheamă următorul bon de la ${zone}.`}
      </p>
      {note ? <p className="st-note" role="status">{note}</p> : null}
    </section>
  )
}
