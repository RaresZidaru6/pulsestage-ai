import { useState } from 'react'
import { MapView } from '../screens/Map/Map.view'
import type { MapVariant, OfficialMapProps } from '../screens/Map/Map.types'
import type { AlertItem, ZoneSnapshot } from '../screens/common.types'
import type { RouteHook } from '../hooks/useRoute'
import { toMapAlerts, toMapRoute } from './mappers'

export interface MapContainerProps {
  loading: boolean
  zones: ReadonlyArray<ZoneSnapshot>
  alerts: ReadonlyArray<AlertItem>
  selectedZoneId: string | null
  locationId: string | null
  route: RouteHook
  routeAgeSec: number
  variant: MapVariant
  onVariantChange: (variant: MapVariant) => void
  onSelectZone: (zoneId: string | null) => void
  onSetLocation: (zoneId: string) => void
  updatedAgoSec: number
  official: OfficialMapProps | null
  /** Zona punctului de întâlnire al grupului (pin pe hartă). */
  meetingZoneId?: string | null
}

/** Harta: vectorială implicit, „Hartă oficială” încărcată leneș în view. */
export function MapContainer(props: MapContainerProps) {
  const [showCrowd, setShowCrowd] = useState(true)
  return (
    <MapView
      loading={props.loading}
      zones={props.zones}
      alerts={toMapAlerts(props.alerts)}
      selectedZoneId={props.selectedZoneId}
      userZoneId={props.locationId}
      meetingZoneId={props.meetingZoneId ?? null}
      route={toMapRoute(props.route.data, props.routeAgeSec)}
      variant={props.variant}
      onVariantChange={props.onVariantChange}
      showCrowd={showCrowd}
      onShowCrowdChange={setShowCrowd}
      onSelectZone={props.onSelectZone}
      onSetLocation={props.onSetLocation}
      onRouteTo={props.route.show}
      onClearRoute={props.route.clear}
      updatedAgoSec={props.updatedAgoSec}
      official={props.official}
    />
  )
}

export default MapContainer
