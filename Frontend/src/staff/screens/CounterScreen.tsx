import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Button } from '../../ui/Button'
import { Badge } from '../../ui/Badge'
import { Card } from '../../ui/Card'
import { ProgressBar } from '../../ui/ProgressBar'
import { Segmented } from '../../ui/Segmented'
import { haptic, useReduced } from '../../ui/motion'
import { AgeLabel, errorText } from '../controls'
import { PCT_PRESETS, isFoodZone, zoneName } from '../zones'
import { QueueAdvancePanel } from './QueueAdvancePanel'
import type { OfflineQueue } from '../useOfflineQueue'
import type { CountReply, StaffSession } from '../types'

export interface CounterScreenProps {
  session: StaffSession
  occupancy: number | null
  updatedAt: number | null
  queue: OfflineQueue
}

const STEPS = ['1', '5', '10'] as const

export function CounterScreen({ session, occupancy, updatedAt, queue }: CounterScreenProps) {
  const reduced = useReduced()
  const [step, setStep] = useState<(typeof STEPS)[number]>('1')
  const [reply, setReply] = useState<CountReply | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [bump, setBump] = useState(0)
  const zone = zoneName(session.zoneId)

  const pendingCounts = queue.items.filter((i) => i.kind === 'count' && !i.rejected && i.body.zone_id === session.zoneId)
  const pendingDelta = pendingCounts.reduce((sum, i) => sum + (typeof i.body.delta === 'number' ? i.body.delta : 0), 0)
  const pendingEstimates = pendingCounts.filter((i) => typeof i.body.pct === 'number').length

  const send = async (body: { delta: number } | { pct: number }, label: string) => {
    setNote(null)
    haptic(reduced)
    setBump((b) => b + 1)
    try {
      const r = await queue.submit<CountReply>('count', '/api/staff/counts', { zone_id: session.zoneId, ...body }, label)
      if (r.reply) {
        setReply(r.reply)
        setNote(r.reply.duplicate ? 'Înregistrarea era deja primită.' : null)
      } else {
        setNote('Salvat pe dispozitiv. Se trimite când revine rețeaua.')
      }
    } catch (err) {
      setNote(errorText(err))
    }
  }

  const adjust = (sign: 1 | -1) => {
    const n = Number(step) * sign
    void send({ delta: n }, `${n > 0 ? '+' : ''}${n} în ${zone}`)
  }

  return (
    <section className="st-screen" aria-labelledby="st-count-title">
      <h2 id="st-count-title" className="st-sr-only">Contor</h2>

      <Card className="st-card">
        <div className="st-card__head">
          <span className="st-label">Ocupare live</span>
          <AgeLabel at={updatedAt} />
        </div>
        {occupancy === null ? (
          <p className="st-muted">Fără date live pentru această zonă.</p>
        ) : (
          <ProgressBar value={occupancy} label={`Ocupare ${zone}`} showValue />
        )}
      </Card>

      <div className="st-counter" aria-live="polite">
        <span className="st-label">Ultima confirmare de la server</span>
        <span key={bump} className={bump ? 'st-count-value st-bump' : 'st-count-value'}>
          {reply ? reply.people : '—'}
        </span>
        <span className="st-muted">
          {reply ? `persoane (${reply.pct}%), la ${reply.clock}` : 'Apasă + sau − pentru a număra'}
        </span>
        {pendingDelta !== 0 || pendingEstimates > 0 ? (
          <Badge>{`În așteptare: ${pendingDelta > 0 ? '+' : ''}${pendingDelta}${pendingEstimates ? `, ${pendingEstimates} estimări` : ''}`}</Badge>
        ) : null}
      </div>

      <div className="st-steppers">
        <Button variant="secondary" size="lg" className="st-step st-step--minus" aria-label={`Scade ${step} persoane`} onClick={() => adjust(-1)} icon={<Minus size={32} aria-hidden="true" />} />
        <Button variant="live" size="lg" className="st-step st-step--plus" aria-label={`Adaugă ${step} persoane`} onClick={() => adjust(1)} icon={<Plus size={32} aria-hidden="true" />} />
      </div>

      <div className="st-field">
        <span className="st-label">Pas</span>
        <Segmented<(typeof STEPS)[number]>
          ariaLabel="Pasul contorului"
          value={step}
          onChange={setStep}
          options={STEPS.map((s) => ({ value: s, label: `±${s}` }))}
        />
      </div>

      <div className="st-field">
        <span className="st-label">Estimare rapidă (% din capacitate)</span>
        <div className="st-presets">
          {PCT_PRESETS.map((p) => (
            <Button key={p.pct} variant="secondary" size="lg" onClick={() => void send({ pct: p.pct }, `Estimare ${p.label} ${p.pct}%`)}>
              {`${p.label} ~${p.pct}%`}
            </Button>
          ))}
        </div>
      </div>

      {isFoodZone(session.zoneId) ? <QueueAdvancePanel session={session} /> : null}

      {note ? <p className="st-note" role="status">{note}</p> : null}
    </section>
  )
}
