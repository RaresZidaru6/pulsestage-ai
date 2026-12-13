import { VectorMapHeat } from '../components/VectorMap/VectorMapHeat'
import type { VectorMapZone } from '../components/VectorMap/shared'
import type { ZoneForecast } from './types'
import { LEVEL_TEXT, occupancyOf, fmtPct, fmtAge } from './format'
import type { ZoneType } from '../screens/common.types'

export interface ZoneMapPanelProps {
  zones: ZoneForecast[]
  selectedId: string | null
  onSelect: (id: string) => void
  fetchedAt: number | null
  now: number
}

/** Harta aglomerației (SVG). Clic pe zonă = selectează zona pentru prognoză. */
export function ZoneMapPanel({ zones, selectedId, onSelect, fetchedAt, now }: ZoneMapPanelProps) {
  const mapZones: VectorMapZone[] = zones.map((z) => ({
    id: z.zone_id,
    name: z.name,
    type: z.type as ZoneType,
    level: z.status === 'closed' ? 'closed' : occupancyOf(z.level),
    pct: z.now_pct,
    alert: z.level === 'critical' ? 'critical' : z.level === 'warning' ? 'warning' : null,
  }))
  const selected = zones.find((z) => z.zone_id === selectedId)

  return (
    <section className="ad-panel ad-map" aria-labelledby="ad-map-title">
      <header className="ad-panel__head">
        <h2 id="ad-map-title">Aglomerație pe zone</h2>
        <span className="ad-panel__age">{fmtAge(fetchedAt, now)}</span>
      </header>
      {zones.length === 0 ? (
        <p className="ad-empty">–</p>
      ) : (
        <VectorMapHeat zones={mapZones} selectedId={selectedId} onSelect={onSelect} ariaLabel="Aglomerație pe zone, apasă pentru prognoză" className="ad-map__svg" />
      )}
      <p className="ad-map__selected" aria-live="polite">
        {selected
          ? `${selected.name}: ${fmtPct(selected.now_pct)} · ${LEVEL_TEXT[selected.level]}`
          : 'Apasă o zonă pentru detalii.'}
      </p>
    </section>
  )
}
