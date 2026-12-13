import type { ComponentProps } from 'react'
import type FestivalMap from '../../components/FestivalMap'
import type { AlertSeverity, ZoneSnapshot } from '../common.types'

export type MapVariant = 'vector' | 'official'

/** Props ale hărții oficiale existente (`FestivalMap`), pasate neschimbate de container. */
export type OfficialMapProps = ComponentProps<typeof FestivalMap>

export interface MapRouteView {
  /** `zone.id` în ordinea parcurgerii (cel puțin 2). */
  zoneIds: string[]
  toName: string
  walkMin: number
  /** Interval pentru timpul de mers, dacă e cunoscut. */
  walkLow?: number
  walkHigh?: number
  updatedAgoSec: number
}

export interface MapAlertView {
  zoneId: string
  severity: AlertSeverity
}

export interface MapScreenProps {
  loading: boolean
  zones: ReadonlyArray<ZoneSnapshot>
  alerts: ReadonlyArray<MapAlertView>
  selectedZoneId: string | null
  userZoneId: string | null
  /** Punctul de întâlnire al grupului (zona), afișat ca pin; `null` fără grup. */
  meetingZoneId?: string | null
  route: MapRouteView | null
  /** Hartă vectorială (implicită) sau „Hartă oficială” (imaginea existentă). */
  variant: MapVariant
  onVariantChange: (variant: MapVariant) => void
  /** Stratul „Aglomerație”. */
  showCrowd: boolean
  onShowCrowdChange: (value: boolean) => void
  onSelectZone: (zoneId: string | null) => void
  onSetLocation: (zoneId: string) => void
  onRouteTo: (zoneId: string) => void
  onClearRoute: () => void
  /** Vechimea globală a datelor de pe hartă, în secunde. */
  updatedAgoSec: number
  /** Necesar doar când `variant === 'official'`. */
  official: OfficialMapProps | null
}
