import { VECTOR_ZONES, VECTOR_MAP_SIZE, type VectorZoneShape } from '../../data/vectorMap'
import type { AlertSeverity, OccupancyLevel, ZoneType } from '../../screens/common.types'

/** O zonă pe hartă: doar ce se desenează (datele vin din props). */
export interface VectorMapZone {
  /** `zone.id` din seed. */
  id: string
  name: string
  type: ZoneType
  level: OccupancyLevel
  /** Ocuparea curentă, afișată în eticheta pin-ului (opțional). */
  pct?: number
  /** Alertă activă în zonă: doar ea pulsează. */
  alert?: AlertSeverity | null
  /** Coordonate din API (unități hartă), folosite doar dacă zona nu are formă în `vectorMap.ts`. */
  x?: number
  y?: number
}

/** Forma zonei; pentru zone necunoscute (fără geometrie) se desenează un cerc în coordonatele din API. */
export function shapeFor(zone: VectorMapZone): VectorZoneShape | null {
  const known = VECTOR_ZONES[zone.id]
  if (known) return known
  if (zone.x === undefined || zone.y === undefined) return null
  const { x, y } = zone
  const r = 46
  return { id: zone.id, center: { x, y }, path: `M${x - r} ${y} A${r} ${r} 0 1 0 ${x + r} ${y} A${r} ${r} 0 1 0 ${x - r} ${y} Z` }
}

export const VIEWBOX = `0 0 ${VECTOR_MAP_SIZE.width} ${VECTOR_MAP_SIZE.height}`
