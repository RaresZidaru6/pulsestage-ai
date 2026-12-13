import { AnimatePresence, m } from 'motion/react'
import { DoorOpen, HeartPulse, Music2, Users, Utensils, Wine } from 'lucide-react'
import type { ReactNode } from 'react'
import { VECTOR_GROUNDS, VECTOR_LINKS, VECTOR_MAP_SIZE, linkPath, routeEnds, routePath } from '../../data/vectorMap'
import { cx } from '../../ui/cx'
import { useTransitions } from '../../ui/motion'
import { useT } from '../../i18n'
import type { ZoneType } from '../../screens/common.types'
import { LEVEL_LABEL } from '../../screens/format'
import { VIEWBOX, shapeFor, type VectorMapZone } from './shared'
import './VectorMap.css'

export type { VectorMapZone } from './shared'

export interface VectorMapProps {
  zones: ReadonlyArray<VectorMapZone>
  selectedId?: string | null
  /** Zona în care se află utilizatorul (marcaj „Ești aici”). */
  userZoneId?: string | null
  /** Punctul de întâlnire al grupului: pin separat, deasupra zonei. */
  meetingZoneId?: string | null
  /** Stratul „Aglomerație”: colorează zonele după nivel (tranziție prin opacity). */
  showCrowd?: boolean
  /** Rută: lista de `zone.id` în ordinea parcurgerii; se desenează animat. */
  routeIds?: ReadonlyArray<string>
  onSelect?: (id: string | null) => void
  /** Descriere accesibilă a hărții. */
  ariaLabel?: string
  className?: string
}

const ICONS: Record<ZoneType, ReactNode> = {
  stage: <Music2 size={20} aria-hidden="true" />,
  food: <Utensils size={20} aria-hidden="true" />,
  bar: <Wine size={20} aria-hidden="true" />,
  service: <HeartPulse size={20} aria-hidden="true" />,
  gate: <DoorOpen size={20} aria-hidden="true" />,
}

/**
 * Harta vectorială (SVG pur + pin-uri HTML de 44 px). Animă doar `transform`/`opacity` și `pathLength`:
 * pin-urile intră cu scale, stratul de aglomerație face crossfade, ruta se desenează de la start la sosire.
 */
export function VectorMap({ zones, selectedId = null, userZoneId = null, meetingZoneId = null, showCrowd = true, routeIds = [], onSelect, ariaLabel, className }: VectorMapProps) {
  const t = useTransitions()
  const { t: tr } = useT()
  const route = routePath(routeIds)
  const ends = routeEnds(routeIds)
  const drawn = zones.map((zone) => ({ zone, shape: shapeFor(zone) })).filter((z) => z.shape !== null)
  const routeDraw = t.reduced ? { duration: 0 } : { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] as [number, number, number, number] }
  const routeKey = routeIds.join('>')

  return (
    <div className={cx('ps-vmap', className)}>
      <svg viewBox={VIEWBOX} className="ps-vmap__svg" role="group" aria-label={ariaLabel ?? tr("map.mapAria")} onClick={() => onSelect?.(null)}>
        <path d={VECTOR_GROUNDS.outline} className="ps-vmap__ground" />
        <g className="ps-vmap__links" aria-hidden="true">
          {VECTOR_LINKS.map(([a, b]) => (
            <path key={`${a}-${b}`} d={linkPath(a, b)} className="ps-vmap__link" />
          ))}
        </g>
        <g aria-hidden="true">
          <path d={`M${VECTOR_GROUNDS.entrance.x - 26} ${VECTOR_GROUNDS.entrance.y} h52`} className="ps-vmap__gate" />
        </g>
        {drawn.map(({ zone, shape }) => {
          if (!shape) return null
          const selected = zone.id === selectedId
          return (
            <g key={zone.id} aria-hidden="true">
              <path
                d={shape.path}
                className={cx('ps-vmap__zone', selected && 'is-selected')}
                onClick={(event) => {
                  event.stopPropagation()
                  onSelect?.(zone.id)
                }}
              />
              <AnimatePresence initial={false}>
                {showCrowd && zone.level && (
                  <m.path
                    key={zone.level}
                    d={shape.path}
                    className={cx('ps-vmap__heat', `ps-vmap__heat--${zone.level}`)}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.62 }}
                    exit={{ opacity: 0 }}
                    transition={t.base}
                    pointerEvents="none"
                  />
                )}
              </AnimatePresence>
              {shape.detail?.map((d) => <path key={d} d={d} className="ps-vmap__detail" />)}
            </g>
          )
        })}
        {route && (
          <g aria-hidden="true" key={routeKey}>
            <path d={route} className="ps-vmap__route-bed" />
            <m.path d={route} className="ps-vmap__route" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={routeDraw} />
            {ends && (
              <>
                <circle cx={ends.start.x} cy={ends.start.y} r={9} className="ps-vmap__route-start" />
                <m.g
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={t.reduced ? { duration: 0 } : { delay: 0.5, duration: 0.2 }}
                >
                  <path
                    d="M-16 -13 L10 0 L-16 13 Z"
                    className="ps-vmap__arrow"
                    transform={`translate(${ends.end.x} ${ends.end.y}) rotate(${ends.angle})`}
                  />
                </m.g>
              </>
            )}
          </g>
        )}
      </svg>

      <div className="ps-vmap__pins">
        {drawn.map(({ zone, shape }, index) => {
          if (!shape) return null
          const selected = zone.id === selectedId
          const here = zone.id === userZoneId
          const meeting = zone.id === meetingZoneId
          const label = `${zone.name}, ${LEVEL_LABEL[zone.level]}${zone.pct !== undefined ? `, ${Math.round(zone.pct)}%` : ''}${here ? tr('vmap.hereAria') : ''}${meeting ? tr('vmap.meetingAria') : ''}${zone.alert ? tr(zone.alert === 'critical' ? 'vmap.alertCritical' : 'vmap.alertActive') : ''}`
          return (
            <div
              key={zone.id}
              className="ps-vmap__pinwrap"
              style={{ left: `${(shape.center.x / VECTOR_MAP_SIZE.width) * 100}%`, top: `${(shape.center.y / VECTOR_MAP_SIZE.height) * 100}%` }}
            >
              <m.button
                type="button"
                className={cx('ps-vmap__pin', `ps-vmap__pin--${zone.level}`, selected && 'is-selected', zone.alert && `has-alert has-alert--${zone.alert}`)}
                aria-label={label}
                aria-pressed={selected}
                onClick={() => onSelect?.(zone.id)}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={t.reduced ? t.base : { ...t.snappy, delay: 0.04 * index }}
                whileTap={{ scale: 0.94 }}
              >
                {zone.alert && <span className="ps-vmap__pulse" aria-hidden="true" />}
                <span className="ps-vmap__pin-icon">{ICONS[zone.type]}</span>
                <span className={cx('ps-vmap__tags', shape.labelAt === 'top' && 'is-top')} aria-hidden="true">
                  <span className="ps-vmap__pin-label">
                    {zone.name}
                    {zone.pct !== undefined && <span className="ps-num"> {Math.round(zone.pct)}%</span>}
                  </span>
                  {here && <span className="ps-vmap__here">{tr('vmap.hereTag')}</span>}
                </span>
              </m.button>
              {meeting && (
                <span className="ps-vmap__meet" aria-hidden="true">
                  <Users size={14} aria-hidden="true" />
                  {tr('group.meetingPin')}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

