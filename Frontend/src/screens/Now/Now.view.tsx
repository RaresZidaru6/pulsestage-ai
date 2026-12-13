import { AnimatePresence, m } from 'motion/react'
import { ArrowRight, Leaf, Music2, Toilet, Timer, Utensils, Wine, X, type LucideIcon } from 'lucide-react'
import { useT } from '../../i18n'
import { ExplorerBadgeCard } from '../Explorer/ExplorerBadge.view'
import { Badge, Button, Card, EmptyState, IconButton, PressableCard, Skeleton, Sparkline, AnimatedNumber, ProgressBar, LivePulse } from '../../ui'
import { useTransitions } from '../../ui/motion'
import { LEVEL_TONE, formatAgo, formatCountdown, formatInterval, formatMinutes, levelLabel, progressTone, updatedAgoLower } from '../format'
import { useNowMs } from '../useNow'
import type { ZoneSnapshot } from '../common.types'
import type { AllocationView, NextSlotView, NowScreenProps, QuickKind } from './Now.types'
import { QueueCard } from '../Queue/Queue.view'
import '../screens.css'

const QUICK: ReadonlyArray<{ kind: QuickKind; labelKey: 'now.quickFood' | 'now.quickDrinks' | 'now.quickToilets' | 'now.quickQuiet'; icon: LucideIcon }> = [
  { kind: 'food', labelKey: 'now.quickFood', icon: Utensils },
  { kind: 'drinks', labelKey: 'now.quickDrinks', icon: Wine },
  { kind: 'toilets', labelKey: 'now.quickToilets', icon: Toilet },
  { kind: 'quiet', labelKey: 'now.quickQuiet', icon: Leaf },
]

/** Ecranul „Acum”: următorul concert, zonele cele mai libere, acțiuni rapide, alocarea pe capacitate. */
export function NowView(props: NowScreenProps) {
  const { loading, offline, nextSlot, freeZones, alertCount, quickPending, allocation, allocationError, onQuick, onDismissAllocation, onShowRoute, onOpenZone, onOpenLineup, onRetry, badge, queue, onOpenGroup } = props
  const { t: tr } = useT()

  if (loading) return <NowSkeleton />
  if (offline && !nextSlot && freeZones.length === 0) {
    return (
      <div className="ps-screen">
        <EmptyState
          illustration="offline"
          title={tr('now.offlineTitle')}
          description={tr('now.offlineText')}
          action={onRetry && <Button variant="secondary" onClick={onRetry}>{tr('common.retry')}</Button>}
        />
      </div>
    )
  }

  return (
    <div className="ps-screen">
      <h2 className="ps-sr-only">{tr('now.title')}</h2>

      <section aria-labelledby="now-next" className="ps-section">
        <h3 id="now-next" className="ps-section__title">{tr('now.nextTitle')}</h3>
        {nextSlot ? <NextCard slot={nextSlot} /> : (
          <Card>
            <EmptyState
              illustration="scene"
              title={tr('now.noSlotTitle')}
              description={tr('now.noSlotText')}
              action={<Button onClick={onOpenLineup} icon={<Music2 size={18} aria-hidden="true" />}>{tr('now.seeLineup')}</Button>}
            />
          </Card>
        )}
      </section>

      <section aria-labelledby="now-quick" className="ps-section">
        <h3 id="now-quick" className="ps-section__title">{tr('now.quickTitle')}</h3>
        <div className="ps-quick" role="group" aria-label={tr('now.quickAria')}>
          {QUICK.map(({ kind, labelKey, icon: Icon }) => (
            <Button
              key={kind}
              variant={allocation?.kind === kind ? 'primary' : 'secondary'}
              className="ps-quick__btn"
              loading={quickPending === kind}
              disabled={quickPending !== null && quickPending !== kind}
              icon={<Icon size={20} aria-hidden="true" />}
              onClick={() => onQuick(kind)}
            >
              {tr(labelKey)}
            </Button>
          ))}
        </div>
        <div aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {quickPending && !allocation && (
              <m.div key="pending" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Card><div className="ps-stack"><Skeleton width="60%" height={20} /><Skeleton height={14} /></div></Card>
              </m.div>
            )}
            {allocationError && !quickPending && (
              <m.div key="error" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <Card flat className="ps-note ps-note--warn"><p>{allocationError}</p></Card>
              </m.div>
            )}
            {allocation && !quickPending && (
              <AllocationCard key={`alloc-${allocation.kind}`} allocation={allocation} onDismiss={onDismissAllocation} onShowRoute={onShowRoute} />
            )}
          </AnimatePresence>
        </div>
      </section>

      {queue && (
        <section aria-labelledby="now-queue" className="ps-section">
          <h3 id="now-queue" className="ps-section__title">{tr('now.queueTitle')}</h3>
          <QueueCard {...queue} />
        </section>
      )}

      <section aria-labelledby="now-group" className="ps-section">
        <h3 id="now-group" className="ps-section__title">{tr('now.groupTitle')}</h3>
        <PressableCard onClick={onOpenGroup}>
          <p className="ps-meta">{tr('now.groupText')}</p>
        </PressableCard>
      </section>

      <section aria-labelledby="now-free" className="ps-section">
        <div className="ps-section__head">
          <h3 id="now-free" className="ps-section__title">{tr('now.freeTitle')}</h3>
          <LivePulse />
        </div>
        {freeZones.length === 0 ? (
          <Card><EmptyState illustration="crowd" title={tr('now.noDataTitle')} description={tr('now.noDataText')} /></Card>
        ) : (
          <ul className="ps-list">
            {freeZones.map((zone, i) => (
              <ZoneRow key={zone.id} zone={zone} index={i} onOpen={onOpenZone} />
            ))}
          </ul>
        )}
      </section>

      {badge && (
        <section aria-label={tr('badge.title')} className="ps-section">
          <ExplorerBadgeCard badge={badge} />
        </section>
      )}

      <section aria-label={tr('now.alertsAria')} className="ps-section">
        {alertCount === 0 ? (
          <Card flat className="ps-note"><p>{tr('now.noAlerts')}</p></Card>
        ) : (
          <Card flat className="ps-note"><p>{alertCount === 1 ? tr('now.alertsOne') : tr('now.alertsMany', { n: alertCount })}</p></Card>
        )}
      </section>
    </div>
  )
}

function Countdown({ startsAtMs }: { startsAtMs: number }) {
  const { t: tr } = useT()
  const now = useNowMs(1000)
  const remaining = Math.max(0, Math.floor((startsAtMs - now) / 1000))
  const spoken = remaining === 0 ? tr('now.startsNow') : tr('now.startsIn', { time: formatMinutes(Math.ceil(remaining / 60)) })
  return (
    <p className="ps-countdown">
      <Timer size={18} aria-hidden="true" />
      <span aria-hidden="true" className="ps-countdown__value ps-num">
        {remaining >= 3600 || remaining === 0 ? (
          formatCountdown(remaining)
        ) : (
          <>
            <AnimatedNumber value={Math.floor(remaining / 60)} format={(v) => String(Math.round(v)).padStart(2, '0')} duration={0.3} />
            :{String(remaining % 60).padStart(2, '0')}
          </>
        )}
      </span>
      <span className="ps-sr-only" role="timer">{spoken}</span>
    </p>
  )
}

function NextCard({ slot }: { slot: NextSlotView }) {
  const { t: tr } = useT()
  return (
    <Card live padding="lg">
      <div className="ps-between">
        <Badge tone={slot.cancelled ? 'closed' : slot.delayMinutes > 0 ? 'mid' : 'live'} dot>
          {slot.cancelled ? tr('now.cancelled') : slot.delayMinutes > 0 ? tr('now.delayed', { min: slot.delayMinutes }) : tr('now.onTime')}
        </Badge>
        <span className="ps-meta ps-num">{slot.startTime}{slot.delayMinutes > 0 && !slot.cancelled ? ` +${slot.delayMinutes} min` : ''}</span>
      </div>
      <h4 className="ps-next__artist">{slot.artist}</h4>
      <p className="ps-meta">{slot.stageName}</p>
      {slot.cancelled ? <p className="ps-meta">{tr('now.cancelledText')}</p> : <Countdown startsAtMs={slot.startsAtMs} />}
      {slot.delayMinutes > 0 && slot.updatedAgoSec !== undefined && <p className="ps-meta">{tr('now.delayConfirmed', { ago: formatAgo(slot.updatedAgoSec) })}</p>}
    </Card>
  )
}

function ZoneRow({ zone, index, onOpen }: { zone: ZoneSnapshot; index: number; onOpen: (id: string) => void }) {
  const t = useTransitions()
  const { t: tr } = useT()
  const range = formatInterval(zone.low, zone.high)
  return (
    <m.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={t.reduced ? t.base : { ...t.soft, delay: index * 0.05 }}>
      <PressableCard
        onClick={() => onOpen(zone.id)}
        aria-label={tr('now.zoneAria', { name: zone.name, level: levelLabel(zone.level), pct: Math.round(zone.nowPct), range, updated: updatedAgoLower(zone.updatedAgoSec) })}
      >
        <div className="ps-between">
          <h4 className="ps-zone__name">{zone.name}</h4>
          <Badge tone={LEVEL_TONE[zone.level]} dot>{levelLabel(zone.level)}</Badge>
        </div>
        <div className="ps-zone__stats">
          <p className="ps-zone__pct">
            <AnimatedNumber value={zone.nowPct} format={(v) => `${Math.round(v)}%`} />
            <span className="ps-meta"> {tr('fmt.interval')} {range}</span>
          </p>
          {zone.trend && zone.trend.length > 1 && <Sparkline label={tr('now.trendAria', { name: zone.name })} values={zone.trend} tone={zone.level === 'high' ? 'high' : zone.level === 'mid' ? 'mid' : 'free'} width={96} />}
        </div>
        <p className="ps-meta">
          {tr('now.queue', { min: zone.waitMin })}
          {zone.walkMin !== undefined ? ` · ${tr('now.walk', { min: zone.walkMin })}` : ''} · {updatedAgoLower(zone.updatedAgoSec)}
        </p>
      </PressableCard>
    </m.li>
  )
}

function AllocationCard({ allocation, onDismiss, onShowRoute }: { allocation: AllocationView; onDismiss: () => void; onShowRoute: (id: string) => void }) {
  const t = useTransitions()
  const { t: tr } = useT()
  const { zone } = allocation
  const kindLabel = tr(QUICK.find((q) => q.kind === allocation.kind)?.labelKey ?? 'now.quickFood').toLowerCase()
  return (
    <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={t.soft}>
      <Card live padding="lg">
        <div className="ps-between">
          <p className="ps-eyebrow">{tr('now.goTo', { what: kindLabel })}</p>
          <IconButton label={tr('now.hideRec')} icon={<X size={18} />} onClick={onDismiss} />
        </div>
        <h4 className="ps-next__artist">{zone.name}</h4>
        <p className="ps-meta">
          {tr('now.queueWalk', { min: allocation.waitMin, range: formatInterval(allocation.waitLow, allocation.waitHigh, ' min'), walk: allocation.walkMin })}
        </p>
        <ProgressBar label={tr('now.occupancy')} value={zone.nowPct} tone={progressTone(zone.level)} />
        <p className="ps-meta">{tr('now.intervalUpdated', { range: formatInterval(zone.low, zone.high), updated: updatedAgoLower(zone.updatedAgoSec) })}</p>
        {allocation.reason && <p>{allocation.reason}</p>}
        <Button block variant="live" icon={<ArrowRight size={18} aria-hidden="true" />} onClick={() => onShowRoute(zone.id)}>
          {tr('now.showRoute')}
        </Button>
        {allocation.alternatives.length > 0 && (
          <div className="ps-alts">
            <p className="ps-eyebrow">{tr('now.alternatives')}</p>
            <ul className="ps-alts__list">
              {allocation.alternatives.map((alt) => (
                <li key={alt.zoneId}>
                  <span>{alt.name}</span>
                  <Badge tone={LEVEL_TONE[alt.level]} dot>{levelLabel(alt.level)} · ~{alt.waitMin} min</Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </m.div>
  )
}

function NowSkeleton() {
  const { t: tr } = useT()
  return (
    <div className="ps-screen" aria-busy="true" aria-label={tr('common.loading')}>
      <Card padding="lg"><div className="ps-stack"><Skeleton width="40%" height={16} /><Skeleton width="70%" height={28} /><Skeleton width="50%" height={16} /></div></Card>
      <div className="ps-quick">{QUICK.map((q) => <Skeleton key={q.kind} height={44} style={{ borderRadius: 999 }} />)}</div>
      {[0, 1, 2].map((i) => <Card key={i}><div className="ps-stack"><Skeleton width="50%" height={18} /><Skeleton height={14} /></div></Card>)}
    </div>
  )
}
