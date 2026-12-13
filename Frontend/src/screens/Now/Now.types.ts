import type { ExplorerBadgeView, OccupancyLevel, ZoneSnapshot } from '../common.types'
import type { QueueCardProps } from '../Queue/Queue.types'

/** Acțiunile rapide de alocare pe capacitate (`/api/allocate`). */
export type QuickKind = 'food' | 'drinks' | 'toilets' | 'quiet'

/** Următorul concert din planul utilizatorului. */
export interface NextSlotView {
  id: string
  artist: string
  stageId: string
  stageName: string
  /** Ora contractată, „22:00”. */
  startTime: string
  /** Întârzierea (min); ora efectivă = `startTime` + `delayMinutes`. */
  delayMinutes: number
  /** Momentul efectiv de start (epoch ms, întârzierea inclusă); view-ul numără invers. */
  startsAtMs: number
  cancelled?: boolean
  /** Vechimea informației despre întârziere, în secunde. */
  updatedAgoSec?: number
}

export interface AllocationAlternative {
  zoneId: string
  name: string
  waitMin: number
  level: OccupancyLevel
}

/** Rezultatul alocării pe capacitate pentru o acțiune rapidă. */
export interface AllocationView {
  kind: QuickKind
  /** Zona alocată (cu ocupare, interval și vechime). */
  zone: ZoneSnapshot
  waitMin: number
  /** Intervalul așteptării; lipsa lui se afișează ca „–”. */
  waitLow?: number
  waitHigh?: number
  walkMin: number
  /** Motivul alocării, în română („are cea mai mică coadă; 2 min pe jos”). */
  reason?: string
  alternatives: AllocationAlternative[]
}

export interface NowScreenProps {
  /** Prima încărcare: se afișează skeleton-uri. */
  loading: boolean
  /** Fără conexiune și fără date: stare goală „offline”. */
  offline?: boolean
  nextSlot: NextSlotView | null
  /** Primele 3 zone cele mai libere acum. */
  freeZones: ReadonlyArray<ZoneSnapshot>
  /** Câte alerte active există (lista e în AppShell). */
  alertCount: number
  /** Acțiunea rapidă în curs de calcul (butonul respectiv arată spinner). */
  quickPending: QuickKind | null
  allocation: AllocationView | null
  allocationError?: string | null
  onQuick: (kind: QuickKind) => void
  onDismissAllocation: () => void
  /** „Arată ruta” → Hartă cu ruta către zona alocată. */
  onShowRoute: (zoneId: string) => void
  onOpenZone: (zoneId: string) => void
  /** „Adaugă concerte” când nu există plan. */
  onOpenLineup: () => void
  onRetry?: () => void
  /** Insigna Explorer (progres local). */
  badge?: ExplorerBadgeView
  /** Cardul „Coadă la mâncare”; lipsă dacă nu există zone de mâncare. */
  queue?: QueueCardProps | null
  /** „Grupul meu” → sheet-ul grupului. */
  onOpenGroup?: () => void
}
