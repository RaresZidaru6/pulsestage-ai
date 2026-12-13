import { AnimatePresence, m } from 'motion/react'
import { Check, MapPin, Plus, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useT } from '../../i18n'
import { Badge, Button, Card, EmptyState, Skeleton, Tabs } from '../../ui'
import { cx } from '../../ui/cx'
import { useTransitions } from '../../ui/motion'
import { formatInterval, formatMinutes, updatedAgoLower } from '../format'
import type { LineupScreenProps, LineupSlotView } from './Lineup.types'
import { buildTimeline, shiftTime } from './timeline'
import '../screens.css'

/** Peste acest număr de elemente, listele nu mai folosesc layout animations (doar fade). */
const MAX_ANIMATED = 30

type LineupTab = 'program' | 'route'

/** Ecranul Program: listă cu layout animations, conflicte evidențiate (shake discret), timeline „Traseul tău”. */
export function LineupView({ loading, slots, conflicts, onToggleSlot, onShowOnMap, initialTab = 'program' }: LineupScreenProps) {
  const [tab, setTab] = useState<LineupTab>(initialTab)
  const { t: tr } = useT()
  const savedCount = slots.filter((s) => s.saved && s.status !== 'cancelled').length

  if (loading) {
    return (
      <div className="ps-screen" aria-busy="true" aria-label={tr('common.loading')}>
        {[0, 1, 2, 3].map((i) => (
          <Card key={i}><div className="ps-stack"><Skeleton width="45%" height={18} /><Skeleton width="30%" height={14} /></div></Card>
        ))}
      </div>
    )
  }

  return (
    <div className="ps-screen">
      <h2 className="ps-sr-only">{tr('lineup.title')}</h2>
      {conflicts.length > 0 && (
        <Card flat className="ps-note ps-note--warn" role="alert">
          <p className="ps-note__title"><TriangleAlert size={18} aria-hidden="true" /> {tr('lineup.clashTitle')}</p>
          {conflicts.map((c) => (
            <p key={c.id}>
              {tr('lineup.clashLine', { a: c.aArtist, aRange: c.aRange, b: c.bArtist, bRange: c.bRange })}
            </p>
          ))}
        </Card>
      )}
      <Tabs
        ariaLabel={tr('lineup.tabsAria')}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'program', label: tr('lineup.tabProgram') },
          { id: 'route', label: savedCount > 0 ? tr('lineup.tabRouteCount', { n: savedCount }) : tr('lineup.tabRoute') },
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
  const { t: tr } = useT()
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
      <p className="ps-meta" role="status">
        {saved === 0 ? tr('lineup.savedNone') : saved === 1 ? tr('lineup.savedOne') : tr('lineup.savedMany', { n: saved })}
      </p>
    </div>
  )
}

function SlotRow({ slot, animated, onToggle, onShowOnMap }: { slot: LineupSlotView; animated: boolean; onToggle: (id: string) => void; onShowOnMap: (stageId: string) => void }) {
  const t = useTransitions()
  const { t: tr } = useT()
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
        <strong className="ps-slot__artist">{slot.artist}{slot.isHeadliner && <Badge tone="live">{tr('lineup.headliner')}</Badge>}</strong>
        <span className="ps-meta">{slot.genre}</span>
        {cancelled && <Badge tone="closed" dot>{tr('lineup.cancelled')}</Badge>}
        {delayed && <Badge tone="mid" dot>{tr('lineup.delayedFull', { min: slot.delayMinutes, start: slot.startTime })}</Badge>}
        {slot.conflict && <Badge tone="high" dot>{tr('lineup.clash')}</Badge>}
        {slot.crowd && (
          <span className="ps-meta">
            {tr('lineup.crowd', { pct: Math.round(slot.crowd.pct), range: formatInterval(slot.crowd.low, slot.crowd.high), updated: updatedAgoLower(slot.crowd.updatedAgoSec) })}
          </span>
        )}
        <Button variant="ghost" className="ps-slot__map" icon={<MapPin size={16} aria-hidden="true" />} onClick={() => onShowOnMap(slot.stageId)}>
          {tr('lineup.stageMap', { stage: slot.stageName })}
        </Button>
      </div>
      <Button
        variant={slot.saved ? 'secondary' : 'primary'}
        className="ps-slot__toggle"
        aria-pressed={slot.saved}
        aria-label={tr('lineup.toggleAria', { action: slot.saved ? tr('lineup.remove') : tr('lineup.add'), artist: slot.artist })}
        disabled={cancelled && !slot.saved}
        icon={slot.saved ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
        onClick={() => onToggle(slot.id)}
      >
        {slot.saved ? tr('lineup.removeBtn') : tr('lineup.addBtn')}
      </Button>
    </m.li>
  )
}

function Timeline({ slots, onShowOnMap }: Pick<LineupScreenProps, 'slots' | 'onShowOnMap'>) {
  const t = useTransitions()
  const { t: tr } = useT()
  const entries = buildTimeline(slots)
  if (entries.length === 0) {
    return <EmptyState illustration="quiet" title={tr('lineup.routeEmptyTitle')} description={tr('lineup.routeEmptyText')} />
  }
  return (
    <ol className="ps-timeline" aria-label={tr('lineup.routeTitle')}>
      {entries.map((entry, i) =>
        entry.kind === 'break' ? (
          <m.li key={`b-${i}`} className="ps-tl ps-tl--break" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={t.base}>
            <span className="ps-tl__dot" aria-hidden="true" />
            <p className="ps-meta">{tr('lineup.break', { dur: formatMinutes(entry.minutes), from: entry.from, to: entry.to })}</p>
          </m.li>
        ) : (
          <m.li key={entry.slot.id} className="ps-tl" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={t.reduced ? t.base : { ...t.soft, delay: i * 0.04 }}>
            <span className="ps-tl__dot" aria-hidden="true" />
            <div>
              <p className="ps-tl__time ps-num">{entry.start}–{entry.end}</p>
              <strong>{entry.slot.artist}</strong>
              {entry.slot.delayMinutes > 0 && <Badge tone="mid" dot>{tr('lineup.delayed', { min: entry.slot.delayMinutes })}</Badge>}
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
