import { VECTOR_GROUNDS, VECTOR_LINKS, linkPath } from '../../data/vectorMap'
import { cx } from '../../ui/cx'
import { LEVEL_LABEL } from '../../screens/format'
import { VIEWBOX, shapeFor, type VectorMapZone } from './shared'
import './VectorMap.css'

export interface VectorMapHeatProps {
  zones: ReadonlyArray<VectorMapZone>
  selectedId?: string | null
  /** Etichete cu numele zonei și procentul pe hartă (implicit da). */
  showLabels?: boolean
  /** Dacă e dat, zonele devin butoane accesibile (Enter/Spațiu). */
  onSelect?: (id: string) => void
  ariaLabel?: string
  className?: string
}

/**
 * Varianta compactă pentru heatmap-ul din dashboard: aceeași geometrie, fără pin-uri HTML și fără animații de intrare
 * (se reîmprospătează des). Doar zonele cu alertă pulsează (CSS, oprit la reduced motion).
 */
export function VectorMapHeat({ zones, selectedId = null, showLabels = true, onSelect, ariaLabel = 'Aglomerație pe zone', className }: VectorMapHeatProps) {
  return (
    <div className={cx('ps-vheat', className)}>
      <svg viewBox={VIEWBOX} role="group" aria-label={ariaLabel}>
        <path d={VECTOR_GROUNDS.outline} className="ps-vmap__ground" />
        <g aria-hidden="true">
          {VECTOR_LINKS.map(([a, b]) => (
            <path key={`${a}-${b}`} d={linkPath(a, b)} className="ps-vmap__link" />
          ))}
        </g>
        {zones.map((zone) => {
          const shape = shapeFor(zone)
          if (!shape) return null
          const label = `${zone.name}, ${LEVEL_LABEL[zone.level]}${zone.pct !== undefined ? `, ${Math.round(zone.pct)}%` : ''}`
          const interactive = onSelect !== undefined
          return (
            <g
              key={zone.id}
              className={interactive ? 'ps-vheat__hit' : undefined}
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={interactive ? label : undefined}
              aria-pressed={interactive ? zone.id === selectedId : undefined}
              onClick={interactive ? () => onSelect(zone.id) : undefined}
              onKeyDown={
                interactive
                  ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onSelect(zone.id)
                      }
                    }
                  : undefined
              }
            >
              <path d={shape.path} className={cx('ps-vheat__zone', `ps-vheat__zone--${zone.level}`, zone.id === selectedId && 'is-selected')} />
              {zone.alert && <path d={shape.path} className={cx('ps-vheat__alert', zone.alert === 'warning' && 'ps-vheat__alert--warning')} />}
              {showLabels && (
                <text x={shape.center.x} y={shape.center.y + 12} className="ps-vheat__text" aria-hidden="true">
                  {zone.pct !== undefined ? `${Math.round(zone.pct)}%` : zone.name}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
