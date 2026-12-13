import { useCallback, useEffect, useMemo } from 'react'
import { useAllocation, type AllocationResult } from '../hooks/useAllocation'
import { noteChoice, noteRecommendation, useExplorerState } from '../hooks/useExplorerBadge'
import { useT, type TFn } from '../i18n'
import { NowView } from '../screens/Now/Now.view'
import type { AllocationView, NextSlotView } from '../screens/Now/Now.types'
import type { QueueCardProps, QueueTicketCardView } from '../screens/Queue/Queue.types'
import type { ZoneSnapshot } from '../screens/common.types'
import type { QueueState } from '../hooks/useQueueTicket'
import { levelFromWire, toBadgeView } from './mappers'

export interface NowContainerProps {
  loading: boolean
  offline: boolean
  zones: ReadonlyArray<ZoneSnapshot>
  locationId: string | null
  clientId: string
  nextSlot: NextSlotView | null
  alertCount: number
  /** Momentul curent (ms), pentru vechimea citirii bonului. */
  nowMs: number
  queue: QueueState
  onShowRoute: (zoneId: string) => void
  onOpenZone: (zoneId: string) => void
  onOpenLineup: () => void
  onOpenGroup: () => void
  onRetry: () => void
}

/** Bonul local, cu numele zonei și vechimea citirii; `null` fără bon. */
function toTicketCard(queue: QueueState, zones: ReadonlyArray<ZoneSnapshot>, nowMs: number): QueueTicketCardView | null {
  const ticket = queue.ticket
  if (!ticket) return null
  return {
    number: ticket.number,
    zoneName: zones.find((z) => z.id === ticket.zoneId)?.name ?? ticket.zoneId,
    status: ticket.status,
    position: ticket.position,
    etaLow: ticket.eta.low_min,
    etaHigh: ticket.eta.high_min,
    updatedAgoSec: ticket.updatedAt === null ? null : Math.max(0, (nowMs - ticket.updatedAt) / 1000),
  }
}

/** Cardul de coadă: doar zonele de mâncare; fără zone, lipsește cardul. */
function toQueueCard(queue: QueueState, zones: ReadonlyArray<ZoneSnapshot>, nowMs: number): QueueCardProps | null {
  const foodZones = zones.filter((z) => z.type === 'food').map((z) => ({ id: z.id, name: z.name }))
  if (foodZones.length === 0) return null
  return {
    foodZones,
    ticket: toTicketCard(queue, zones, nowMs),
    pending: queue.pending,
    error: queue.error,
    onTake: (zoneId: string) => void queue.take(zoneId),
    onForget: queue.forget,
  }
}

/** Din răspunsul alocării și zonele cunoscute, props-ul pentru „Alocarea ta”. */
function toAllocationView(res: AllocationResult, zones: ReadonlyArray<ZoneSnapshot>, t: TFn): AllocationView | null {
  const d = res.data
  const zone = zones.find((z) => z.id === d.zone_id)
  if (!zone) return null
  const wait = d.wait_time_minutes ?? zone.waitMin
  return {
    kind: res.kind,
    zone,
    waitMin: wait,
    // Intervalul de așteptare vine din prognoza zonei (`wait_low/wait_high`); lipsă → „–”.
    waitLow: zone.waitLow,
    waitHigh: zone.waitHigh,
    walkMin: d.walk_minutes,
    reason: t('now.reasonEst', { pct: Math.round(d.est_pct_15), walk: Math.round(d.walk_minutes) }),
    alternatives: (d.alternatives ?? []).map((a) => ({
      zoneId: a.zone_id,
      name: a.name ?? a.zone_id,
      waitMin: zones.find((z) => z.id === a.zone_id)?.waitMin ?? 0,
      level: levelFromWire(a.level),
    })),
  }
}

export function NowContainer(props: NowContainerProps) {
  const { zones, locationId, clientId } = props
  const { t } = useT()
  const alloc = useAllocation(locationId, clientId)
  const badge = toBadgeView(useExplorerState(), t)

  // Alocarea recomandă o zonă; alegerea ei (ruta) în 15 min aduce progres la insignă.
  useEffect(() => {
    if (alloc.result) noteRecommendation(alloc.result.data.zone_id)
  }, [alloc.result])
  const { onShowRoute: showRoute } = props
  const onShowRoute = useCallback(
    (zoneId: string) => {
      noteChoice(zoneId)
      showRoute(zoneId)
    },
    [showRoute],
  )

  const freeZones = useMemo(
    () =>
      zones
        .filter((z) => z.level !== 'closed')
        .slice()
        .sort((a, b) => a.nowPct - b.nowPct)
        .slice(0, 3),
    [zones],
  )

  const allocation = useMemo(
    () => (alloc.result ? toAllocationView(alloc.result, zones, t) : null),
    [alloc.result, zones, t],
  )
  const allocationError = alloc.error ?? (alloc.result && !allocation ? t('error.allocMissing') : null)

  return (
    <NowView
      loading={props.loading}
      offline={props.offline}
      nextSlot={props.nextSlot}
      freeZones={freeZones}
      alertCount={props.alertCount}
      quickPending={alloc.pending}
      allocation={allocation}
      allocationError={allocationError}
      onQuick={(kind) => void alloc.allocate(kind)}
      onDismissAllocation={alloc.dismiss}
      onShowRoute={onShowRoute}
      onOpenZone={props.onOpenZone}
      onOpenLineup={props.onOpenLineup}
      onRetry={props.onRetry}
      badge={badge}
      queue={toQueueCard(props.queue, props.zones, props.nowMs)}
      onOpenGroup={props.onOpenGroup}
    />
  )
}
