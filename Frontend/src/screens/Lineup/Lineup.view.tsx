import { AnimatePresence, m } from 'motion/react'
import { Check, MapPin, Plus, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, EmptyState, Skeleton, Tabs } from '../../ui'
import { cx } from '../../ui/cx'
import { useTransitions } from '../../ui/motion'
import { formatAgo, formatInterval, formatMinutes } from '../format'
import type { LineupScreenProps, LineupSlotView } from './Lineup.types'
import { buildTimeline, shiftTime } from './timeline'
import '../screens.css'

/** Peste acest număr de elemente, listele nu mai folosesc layout animations (doar fade). */
const MAX_ANIMATED = 30

type LineupTab = 'program' | 'route'

/** Ecranul Program: listă cu layout animations, conflicte evidențiate (shake discret), timeline „Traseul tău”. */
export function LineupView({ loading, slots, conflicts, onToggleSlot, onShowOnMap, initialTab = 'program' }: LineupScreenProps) {
  const [tab, setTab] = useState<LineupTab>(initialTab)
  const savedCount = slots.filter((s) => s.saved && s.status !== 'cancelled').length

  if (loading) {
    return (
      <div className="ps-screen" aria-busy="true" aria-label="Se încarcă">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i}><div className="ps-stack"><Skeleton width="45%" height={18} /><Skeleton width="30%" height={14} /></div></Card>
        ))}
      </div>
    )
  }

  return (
    <div className="ps-screen">
      <h2 className="ps-sr-only">Program</h2>
      {conflicts.length > 0 && (
        <Card flat className="ps-note ps-note--warn" role="alert">
          <p className="ps-note__title"><TriangleAlert size={18} aria-hidden="true" /> Ai suprapuneri în program</p>
          {conflicts.map((c) => (
            <p key={c.id}>
              {c.aArtist} ({c.aRange}) se suprapune cu {c.bArtist} ({c.bRange}). Alege unul dintre ele.
            </p>
          ))}
        </Card>
      )}
      <Tabs
        ariaLabel="Program"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'program', label: 'Program' },
          { id: 'route', label: savedCount > 0 ? `Traseul tău (${savedCount})` : 'Traseul tău' },
        ]}
      >
        {tab === 'program' ? (
          <SlotList slots={slots} onToggleSlot={onToggleSlot} onShowOnMap={onShowOnMap} />
        ) : (
          <Timeline slots={slots} onShowOnMap={onShowOnMap} />
        )}
      </Tabs>
    </div>
  )
}

function SlotList({ slots, onToggleSlot, onShowOnMap }: Pick<LineupScreenProps, 'slots' | 'onToggleSlot' | 'onShowOnMap'>) {
  const animated = slots.length <= MAX_ANIMATED
  const saved = slots.filter((s) => s.saved && s.status !== 'cancelled').length
  return (
    <div className="ps-stack">
      <ul className="ps-slots">
        <AnimatePresence initial={false}>
          {slots.map((slot) => (
            <SlotRow key={slot.id} slot={slot} animated={animated} onToggle={onToggleSlot} onShowOnMap={onShowOnMap} />
          ))}
        </AnimatePresence>
      </ul>
      <p className="ps-meta" role="status">{saved === 0 ? 'Nu ai adăugat niciun concert încă.' : saved === 1 ? '1 concert în programul tău.' : `${saved} concerte în programul tău.`}</p>
    </div>
  )
}

function SlotRow({ slot, animated, onToggle, onShowOnMap }: { slot: LineupSlotView; animated: boolean; onToggle: (id: string) => void; onShowOnMap: (stageId: string) => void }) {
  const t = useTransitions()
  const cancelled = slot.status === 'cancelled'
  const delayed = slot.delayMinutes > 0 && !cancelled
  const shake = slot.conflict && !t.reduced
  return (
    <m.li
      layout={animated ? 'position' : false}
      className={cx('ps-slot', slot.saved && 'is-saved', slot.conflict && 'is-clash', cancelled && 'is-cancelled')}
      initial={{ opacity: 0, y: 8 }}
      animate={shake ? { opacity: 1, y: 0, x: [0, -4, 4, -3, 3, 0] } : { opacity: 1, y: 0, x: 0 }}
      exit={{ opacity: 0 }}
      transition={shake ? { duration: 0.4 } : t.soft}
    >
      <div className="ps-slot__time ps-num">
        <b>{delayed ? shiftTime(slot.startTime, slot.delayMinutes) : slot.startTime}</b>
        <span>{delayed ? shiftTime(slot.endTime, slot.delayMinutes) : slot.endTime}</span>
      </div>
      <div className="ps-slot__info">
        <strong className="ps-slot__artist">{slot.artist}{slot.isHeadliner && <Badge tone="live">Headliner</Badge>}</strong>
        <span className="ps-meta">{slot.genre}</span>
        {cancelled && <Badge tone="closed" dot>Anulat</Badge>}
        {delayed && <Badge tone="mid" dot>Întârziat {slot.delayMinutes} min (ora contractată {slot.startTime})</Badge>}
        {slot.conflict && <Badge tone="high" dot>Se suprapune</Badge>}
        {slot.crowd && (
          <span className="ps-meta">Aglomerație estimată {Math.round(slot.crowd.pct)}% (interval {formatInterval(slot.crowd.low, slot.crowd.high)}) · {formatAgo(slot.crowd.updatedAgoSec)}</span>
        )}
        <Button variant="ghost" className="ps-slot__map" icon={<MapPin size={16} aria-hidden="true" />} onClick={() => onShowOnMap(slot.stageId)}>
          {slot.stageName} · vezi pe hartă
        </Button>
      </div>
      <Button
        variant={slot.saved ? 'secondary' : 'primary'}
        className="ps-slot__toggle"
        aria-pressed={slot.saved}
        aria-label={`${slot.saved ? 'Scoate din program' : 'Adaugă în program'}: ${slot.artist}`}
        disabled={cancelled && !slot.saved}
        icon={slot.saved ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
        onClick={() => onToggle(slot.id)}
      >
        {slot.saved ? 'Scoate' : 'Adaugă'}
      </Button>
    </m.li>
  )
}

function Timeline({ slots, onShowOnMap }: Pick<LineupScreenProps, 'slots' | 'onShowOnMap'>) {
  const t = useTransitions()
  const entries = buildTimeline(slots)
  if (entries.length === 0) {
    return <EmptyState illustration="quiet" title="Traseul tău e gol" description="Adaugă concerte în program și îți arătăm ordinea și pauzele dintre ele." />
  }
  return (
    <ol className="ps-timeline" aria-label="Traseul tău">
      {entries.map((entry, i) =>
        entry.kind === 'break' ? (
          <m.li key={`b-${i}`} className="ps-tl ps-tl--break" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={t.base}>
            <span className="ps-tl__dot" aria-hidden="true" />
            <p className="ps-meta">Pauză {formatMinutes(entry.minutes)} ({entry.from}–{entry.to}): mănâncă, bea ceva sau schimbă scena.</p>
          </m.li>
        ) : (
          <m.li key={entry.slot.id} className="ps-tl" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={t.reduced ? t.base : { ...t.soft, delay: i * 0.04 }}>
            <span className="ps-tl__dot" aria-hidden="true" />
            <div>
              <p className="ps-tl__time ps-num">{entry.start}–{entry.end}</p>
              <strong>{entry.slot.artist}</strong>
              {entry.slot.delayMinutes > 0 && <Badge tone="mid" dot>Întârziat {entry.slot.delayMinutes} min</Badge>}
              <Button variant="ghost" className="ps-slot__map" icon={<MapPin size={16} aria-hidden="true" />} onClick={() => onShowOnMap(entry.slot.stageId)}>
                {entry.slot.stageName}
              </Button>
            </div>
          </m.li>
        ),
      )}
    </ol>
  )
}
