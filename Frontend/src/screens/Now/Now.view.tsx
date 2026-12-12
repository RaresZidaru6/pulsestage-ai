import { AnimatePresence, m } from 'motion/react'
import { ArrowRight, Leaf, Music2, Toilet, Timer, Utensils, Wine, X, type LucideIcon } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, PressableCard, Skeleton, Sparkline, AnimatedNumber, ProgressBar, LivePulse } from '../../ui'
import { useTransitions } from '../../ui/motion'
import { LEVEL_LABEL, LEVEL_TONE, formatAgo, formatCountdown, formatInterval, formatMinutes, progressTone } from '../format'
import { useNowMs } from '../useNow'
import type { ZoneSnapshot } from '../common.types'
import type { AllocationView, NextSlotView, NowScreenProps, QuickKind } from './Now.types'
import '../screens.css'

const QUICK: ReadonlyArray<{ kind: QuickKind; label: string; icon: LucideIcon }> = [
  { kind: 'food', label: 'Mâncare', icon: Utensils },
  { kind: 'drinks', label: 'Băuturi', icon: Wine },
  { kind: 'toilets', label: 'Toalete', icon: Toilet },
  { kind: 'quiet', label: 'Liniște', icon: Leaf },
]

const QUICK_TITLE: Record<QuickKind, string> = { food: 'Mâncare', drinks: 'Băuturi', toilets: 'Toalete', quiet: 'Liniște' }

/** Ecranul „Acum”: următorul concert, zonele cele mai libere, acțiuni rapide, alocarea pe capacitate. */
export function NowView(props: NowScreenProps) {
  const { loading, offline, nextSlot, freeZones, alertCount, quickPending, allocation, allocationError, onQuick, onDismissAllocation, onShowRoute, onOpenZone, onOpenLineup, onRetry } = props

  if (loading) return <NowSkeleton />
  if (offline && !nextSlot && freeZones.length === 0) {
    return (
      <div className="ps-screen">
        <EmptyState
          illustration="offline"
          title="Ești offline"
          description="Nu avem date noi. Revenim când ai din nou semnal."
          action={onRetry && <Button variant="secondary" onClick={onRetry}>Reîncearcă</Button>}
        />
      </div>
    )
  }

  return (
    <div className="ps-screen">
      <h2 className="ps-sr-only">Acum</h2>

      <section aria-labelledby="now-next" className="ps-section">
        <h3 id="now-next" className="ps-section__title">Urmează în programul tău</h3>
        {nextSlot ? <NextCard slot={nextSlot} /> : (
          <Card>
            <EmptyState
              illustration="scene"
              title="Niciun concert salvat"
              description="Alege concertele dorite și ți le amintim la timp."
              action={<Button onClick={onOpenLineup} icon={<Music2 size={18} aria-hidden="true" />}>Vezi programul</Button>}
            />
          </Card>
        )}
      </section>

      <section aria-labelledby="now-quick" className="ps-section">
        <h3 id="now-quick" className="ps-section__title">Găsește loc fără coadă</h3>
        <div className="ps-quick" role="group" aria-label="Acțiuni rapide">
          {QUICK.map(({ kind, label, icon: Icon }) => (
            <Button
              key={kind}
              variant={allocation?.kind === kind ? 'primary' : 'secondary'}
              className="ps-quick__btn"
              loading={quickPending === kind}
              disabled={quickPending !== null && quickPending !== kind}
              icon={<Icon size={20} aria-hidden="true" />}
              onClick={() => onQuick(kind)}
            >
              {label}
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

      <section aria-labelledby="now-free" className="ps-section">
        <div className="ps-section__head">
          <h3 id="now-free" className="ps-section__title">Cel mai liber acum</h3>
          <LivePulse />
        </div>
        {freeZones.length === 0 ? (
          <Card><EmptyState illustration="crowd" title="Nu avem încă date de ocupare" description="Revino în câteva secunde." /></Card>
        ) : (
          <ul className="ps-list">
            {freeZones.map((zone, i) => (
              <ZoneRow key={zone.id} zone={zone} index={i} onOpen={onOpenZone} />
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Alerte" className="ps-section">
        {alertCount === 0 ? (
          <Card flat className="ps-note"><p>Nicio alertă activă. Te anunțăm imediat ce apare ceva important.</p></Card>
        ) : (
          <Card flat className="ps-note"><p>{alertCount === 1 ? '1 alertă activă (sus).' : `${alertCount} alerte active (sus).`}</p></Card>
        )}
      </section>
    </div>
  )
}

function Countdown({ startsAtMs }: { startsAtMs: number }) {
  const now = useNowMs(1000)
  const remaining = Math.max(0, Math.floor((startsAtMs - now) / 1000))
  const spoken = remaining === 0 ? 'Începe acum' : `Începe în ${formatMinutes(Math.ceil(remaining / 60))}`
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
  return (
    <Card live padding="lg">
      <div className="ps-between">
        <Badge tone={slot.cancelled ? 'closed' : slot.delayMinutes > 0 ? 'mid' : 'live'} dot>
          {slot.cancelled ? 'Anulat' : slot.delayMinutes > 0 ? `Întârziat ${slot.delayMinutes} min` : 'La timp'}
        </Badge>
        <span className="ps-meta ps-num">{slot.startTime}{slot.delayMinutes > 0 && !slot.cancelled ? ` +${slot.delayMinutes} min` : ''}</span>
      </div>
      <h4 className="ps-next__artist">{slot.artist}</h4>
      <p className="ps-meta">{slot.stageName}</p>
      {slot.cancelled ? <p className="ps-meta">Concertul a fost anulat. Verifică programul pentru alternative.</p> : <Countdown startsAtMs={slot.startsAtMs} />}
      {slot.delayMinutes > 0 && slot.updatedAgoSec !== undefined && <p className="ps-meta">Întârziere confirmată {formatAgo(slot.updatedAgoSec)}</p>}
    </Card>
  )
}

function ZoneRow({ zone, index, onOpen }: { zone: ZoneSnapshot; index: number; onOpen: (id: string) => void }) {
  const t = useTransitions()
  return (
    <m.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={t.reduced ? t.base : { ...t.soft, delay: index * 0.05 }}>
      <PressableCard onClick={() => onOpen(zone.id)} aria-label={`${zone.name}, ${LEVEL_LABEL[zone.level]}, ${Math.round(zone.nowPct)}%, interval ${formatInterval(zone.low, zone.high)}, actualizat ${formatAgo(zone.updatedAgoSec)}`}>
        <div className="ps-between">
          <h4 className="ps-zone__name">{zone.name}</h4>
          <Badge tone={LEVEL_TONE[zone.level]} dot>{LEVEL_LABEL[zone.level]}</Badge>
        </div>
        <div className="ps-zone__stats">
          <p className="ps-zone__pct">
            <AnimatedNumber value={zone.nowPct} format={(v) => `${Math.round(v)}%`} />
            <span className="ps-meta"> interval {formatInterval(zone.low, zone.high)}</span>
          </p>
          {zone.trend && zone.trend.length > 1 && <Sparkline label={`Ocupare ${zone.name}: tendință recentă`} values={zone.trend} tone={zone.level === 'high' ? 'high' : zone.level === 'mid' ? 'mid' : 'free'} width={96} />}
        </div>
        <p className="ps-meta">Coadă ~{zone.waitMin} min{zone.walkMin !== undefined ? ` · ${zone.walkMin} min pe jos` : ''} · actualizat {formatAgo(zone.updatedAgoSec)}</p>
      </PressableCard>
    </m.li>
  )
}

function AllocationCard({ allocation, onDismiss, onShowRoute }: { allocation: AllocationView; onDismiss: () => void; onShowRoute: (id: string) => void }) {
  const t = useTransitions()
  const { zone } = allocation
  return (
    <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={t.soft}>
      <Card live padding="lg">
        <div className="ps-between">
          <p className="ps-eyebrow">Mergi la ({QUICK_TITLE[allocation.kind].toLowerCase()})</p>
          <IconButton label="Ascunde recomandarea" icon={<X size={18} />} onClick={onDismiss} />
        </div>
        <h4 className="ps-next__artist">{zone.name}</h4>
        <p className="ps-meta">
          Coadă ~{allocation.waitMin} min (interval {allocation.waitLow}–{allocation.waitHigh} min) · {allocation.walkMin} min pe jos
        </p>
        <ProgressBar label="Ocupare" value={zone.nowPct} tone={progressTone(zone.level)} />
        <p className="ps-meta">Interval {formatInterval(zone.low, zone.high)} · actualizat {formatAgo(zone.updatedAgoSec)}</p>
        {allocation.reason && <p>{allocation.reason}</p>}
        <Button block variant="live" icon={<ArrowRight size={18} aria-hidden="true" />} onClick={() => onShowRoute(zone.id)}>
          Arată ruta pe hartă
        </Button>
        {allocation.alternatives.length > 0 && (
          <div className="ps-alts">
            <p className="ps-eyebrow">Alternative</p>
            <ul className="ps-alts__list">
              {allocation.alternatives.map((alt) => (
                <li key={alt.zoneId}>
                  <span>{alt.name}</span>
                  <Badge tone={LEVEL_TONE[alt.level]} dot>{LEVEL_LABEL[alt.level]} · ~{alt.waitMin} min</Badge>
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
  return (
    <div className="ps-screen" aria-busy="true" aria-label="Se încarcă">
      <Card padding="lg"><div className="ps-stack"><Skeleton width="40%" height={16} /><Skeleton width="70%" height={28} /><Skeleton width="50%" height={16} /></div></Card>
      <div className="ps-quick">{QUICK.map((q) => <Skeleton key={q.kind} height={44} style={{ borderRadius: 999 }} />)}</div>
      {[0, 1, 2].map((i) => <Card key={i}><div className="ps-stack"><Skeleton width="50%" height={18} /><Skeleton height={14} /></div></Card>)}
    </div>
  )
}
