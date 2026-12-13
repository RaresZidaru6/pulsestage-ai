import { Layers, Navigation, X } from 'lucide-react'
import { Suspense, lazy, useState } from 'react'
import { VectorMap, type VectorMapZone } from '../../components/VectorMap'
import { useT, type TFn } from '../../i18n'
import { AnimatedNumber, Badge, Button, Card, Chip, EmptyState, ForecastBand, IconButton, ProgressBar, Segmented, Sheet, Skeleton, type ForecastPoint } from '../../ui'
import { LEVEL_TONE, formatCaption, formatInterval, levelLabel, progressTone, updatedAgoLower } from '../format'
import type { ZoneSnapshot } from '../common.types'
import type { MapScreenProps } from './Map.types'
import '../screens.css'

// Harta oficială (imaginea existentă) se încarcă leneș, doar când e aleasă.
const FestivalMapLazy = lazy(() => import('../../components/FestivalMap'))

const LEVELS = ['free', 'mid', 'high', 'closed'] as const

/** Ecranul Hartă: vectorială implicit, comutator către „Hartă oficială”, strat Aglomerație, rută animată, fișa zonei ca bottom sheet. */
export function MapView(props: MapScreenProps) {
  const { loading, zones, alerts, selectedZoneId, userZoneId, meetingZoneId = null, route, variant, onVariantChange, showCrowd, onShowCrowdChange, onSelectZone, onSetLocation, onRouteTo, onClearRoute, updatedAgoSec, official } = props
  const { t: tr } = useT()
  const [lastSelected, setLastSelected] = useState<ZoneSnapshot | null>(null)
  const selected = zones.find((z) => z.id === selectedZoneId) ?? null
  if (selected && selected !== lastSelected) setLastSelected(selected) // pastreaza continutul in timpul animatiei de iesire
  const sheetZone = selected ?? lastSelected

  const mapZones: VectorMapZone[] = zones.map((z) => ({
    id: z.id,
    name: z.name,
    type: z.type,
    level: z.level,
    pct: z.nowPct,
    alert: alerts.find((a) => a.zoneId === z.id)?.severity ?? null,
  }))

  return (
    <div className="ps-screen">
      <h2 className="ps-sr-only">{tr('map.title')}</h2>
      <div className="ps-map-tools">
        <Segmented
          ariaLabel={tr('map.typeAria')}
          value={variant}
          onChange={onVariantChange}
          options={[
            { value: 'vector', label: tr('map.vector') },
            { value: 'official', label: tr('map.official') },
          ]}
        />
        {variant === 'vector' && (
          <Chip selected={showCrowd} onClick={() => onShowCrowdChange(!showCrowd)} icon={<Layers size={16} aria-hidden="true" />}>
            {tr('map.crowd')}
          </Chip>
        )}
      </div>

      {route && variant === 'vector' && (
        <Card live className="ps-route">
          <div className="ps-between">
            <p className="ps-route__text">
              <Navigation size={18} aria-hidden="true" /> {tr('map.routeTo')} <strong>{route.toName}</strong>
            </p>
            <IconButton label={tr('map.clearRoute')} icon={<X size={18} />} onClick={onClearRoute} />
          </div>
          <p className="ps-meta">
            {tr('map.walkMin', { min: route.walkMin })}
            {route.walkLow !== undefined && route.walkHigh !== undefined ? ` ${tr('map.walkInterval', { range: `${route.walkLow}–${route.walkHigh}` })}` : ''}
            {' · '}{updatedAgoLower(route.updatedAgoSec)}
          </p>
        </Card>
      )}

      {variant === 'official' ? (
        official ? (
          <Suspense fallback={<Skeleton height={320} />}>
            <div className="ps-official">
              <FestivalMapLazy {...official} />
            </div>
          </Suspense>
        ) : (
          <EmptyState illustration="offline" title={tr('map.officialUnavailable')} description={tr('map.officialUnavailableText')} />
        )
      ) : loading ? (
        <Skeleton height={300} style={{ borderRadius: 20 }} />
      ) : (
        <>
          <VectorMap
            zones={mapZones}
            selectedId={selectedZoneId}
            userZoneId={userZoneId}
            meetingZoneId={meetingZoneId}
            showCrowd={showCrowd}
            routeIds={route?.zoneIds ?? []}
            onSelect={onSelectZone}
            ariaLabel={tr('map.mapAria')}
          />
          <p className="ps-meta ps-map-caption">{tr('map.caption', { ago: updatedAgoLower(updatedAgoSec).replace(/^actualizat /, '') })}</p>
          <ul className="ps-legend" aria-label={tr('map.crowdLegend')}>
            {LEVELS.map((level) => (
              <li key={level}><Badge tone={LEVEL_TONE[level]} dot>{levelLabel(level)}</Badge></li>
            ))}
          </ul>
        </>
      )}

      <Sheet
        open={variant === 'vector' && selected !== null}
        onClose={() => onSelectZone(null)}
        title={sheetZone?.name ?? tr('map.zoneFallback')}
        description={sheetZone ? formatCaption(sheetZone.updatedAgoSec, sheetZone.low, sheetZone.high) : undefined}
      >
        {sheetZone && (
          <ZoneDetails zone={sheetZone} isHere={sheetZone.id === userZoneId} onRouteTo={onRouteTo} onSetLocation={onSetLocation} tr={tr} />
        )}
      </Sheet>
    </div>
  )
}

function ZoneDetails({ zone, isHere, onRouteTo, onSetLocation, tr }: { zone: ZoneSnapshot; isHere: boolean; onRouteTo: (id: string) => void; onSetLocation: (id: string) => void; tr: TFn }) {
  const forecast = zone.forecast ?? []
  // Banda pornește din „acum” doar dacă intervalul „acum” e cunoscut (nu inventăm marje).
  const nowPoint: ForecastPoint[] = zone.low !== undefined && zone.high !== undefined ? [{ label: tr('time.now'), mean: zone.nowPct, lo: zone.low, hi: zone.high }] : []
  const points: ForecastPoint[] = forecast.length ? [...nowPoint, ...forecast.map((f) => ({ label: f.at, mean: f.pct, lo: f.low, hi: f.high }))] : []
  return (
    <div className="ps-stack">
      <div className="ps-between">
        <Badge tone={LEVEL_TONE[zone.level]} dot>{levelLabel(zone.level)}</Badge>
        <p className="ps-zone__pct ps-zone__pct--lg">
          <AnimatedNumber value={zone.nowPct} format={(v) => `${Math.round(v)}%`} />
          <span className="ps-meta"> {tr('fmt.interval')} {formatInterval(zone.low, zone.high)}</span>
        </p>
      </div>
      <ProgressBar label={tr('map.occupancyNow')} value={zone.nowPct} showValue={false} tone={progressTone(zone.level)} />
      <p className="ps-meta">
        {tr('map.queue', { min: zone.waitMin })}
        {zone.walkMin !== undefined ? ` · ${tr('map.walkMin', { min: zone.walkMin })}` : ''}
        {zone.criticalPct !== undefined ? ` · ${tr('map.criticalAt', { pct: zone.criticalPct })}` : ''}
        {' · '}{updatedAgoLower(zone.updatedAgoSec)}
      </p>

      {forecast.length > 0 && (
        <section aria-label={tr('map.forecast')} className="ps-stack">
          <h3 className="ps-section__title">{tr('map.forecast')}</h3>
          <ul className="ps-fc">
            {forecast.map((f) => (
              <li key={f.horizonMin} className="ps-fc__box">
                <span className="ps-meta">{tr('map.horizon', { h: f.horizonMin, at: f.at })}</span>
                <span className="ps-fc__pct ps-num">{Math.round(f.pct)}%</span>
                <span className="ps-meta">{tr('fmt.interval')} {formatInterval(f.low, f.high)}</span>
              </li>
            ))}
          </ul>
          <ForecastBand
            points={points}
            nowIndex={0}
            label={tr('map.bandAria', {
              name: zone.name,
              items: forecast.map((f) => tr('map.bandItem', { at: f.at, pct: Math.round(f.pct), range: formatInterval(f.low, f.high) })).join('; '),
            })}
            caption={`${formatCaption(zone.updatedAgoSec, zone.low, zone.high)} · ${tr('map.band')}`}
          />
        </section>
      )}

      <div className="ps-actions">
        {!isHere && <Button block variant="live" icon={<Navigation size={18} aria-hidden="true" />} onClick={() => onRouteTo(zone.id)}>{tr('map.showRoute')}</Button>}
        {!isHere && <Button block variant="secondary" onClick={() => onSetLocation(zone.id)}>{tr('map.here')}</Button>}
        {isHere && <p className="ps-meta">{tr('map.youAreHere')}</p>}
      </div>
    </div>
  )
}
