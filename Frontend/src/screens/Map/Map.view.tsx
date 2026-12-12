import { Layers, Navigation, X } from 'lucide-react'
import { Suspense, lazy, useState } from 'react'
import { VectorMap, type VectorMapZone } from '../../components/VectorMap'
import { AnimatedNumber, Badge, Button, Card, Chip, EmptyState, ForecastBand, IconButton, ProgressBar, Segmented, Sheet, Skeleton, type ForecastPoint } from '../../ui'
import { LEVEL_LABEL, LEVEL_TONE, formatAgo, formatCaption, formatInterval, progressTone } from '../format'
import type { ZoneSnapshot } from '../common.types'
import type { MapScreenProps } from './Map.types'
import '../screens.css'

// Harta oficială (imaginea existentă) se încarcă leneș, doar când e aleasă.
const FestivalMapLazy = lazy(() => import('../../components/FestivalMap'))

/** Ecranul Hartă: vectorială implicit, comutator către „Hartă oficială”, strat Aglomerație, rută animată, fișa zonei ca bottom sheet. */
export function MapView(props: MapScreenProps) {
  const { loading, zones, alerts, selectedZoneId, userZoneId, route, variant, onVariantChange, showCrowd, onShowCrowdChange, onSelectZone, onSetLocation, onRouteTo, onClearRoute, updatedAgoSec, official } = props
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
      <h2 className="ps-sr-only">Hartă</h2>
      <div className="ps-map-tools">
        <Segmented
          ariaLabel="Tip hartă"
          value={variant}
          onChange={onVariantChange}
          options={[
            { value: 'vector', label: 'Hartă vectorială' },
            { value: 'official', label: 'Hartă oficială' },
          ]}
        />
        {variant === 'vector' && (
          <Chip selected={showCrowd} onClick={() => onShowCrowdChange(!showCrowd)} icon={<Layers size={16} aria-hidden="true" />}>
            Aglomerație
          </Chip>
        )}
      </div>

      {route && variant === 'vector' && (
        <Card live className="ps-route">
          <div className="ps-between">
            <p className="ps-route__text">
              <Navigation size={18} aria-hidden="true" /> Către <strong>{route.toName}</strong>
            </p>
            <IconButton label="Șterge ruta" icon={<X size={18} />} onClick={onClearRoute} />
          </div>
          <p className="ps-meta">
            ~{route.walkMin} min pe jos{route.walkLow !== undefined && route.walkHigh !== undefined ? ` (interval ${route.walkLow}–${route.walkHigh} min)` : ''} · actualizat {formatAgo(route.updatedAgoSec)}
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
          <EmptyState illustration="offline" title="Harta oficială nu e disponibilă" description="Folosește harta vectorială până revine." />
        )
      ) : loading ? (
        <Skeleton height={300} style={{ borderRadius: 20 }} />
      ) : (
        <>
          <VectorMap
            zones={mapZones}
            selectedId={selectedZoneId}
            userZoneId={userZoneId}
            showCrowd={showCrowd}
            routeIds={route?.zoneIds ?? []}
            onSelect={onSelectZone}
            ariaLabel="Harta festivalului cu scene, mâncare și puncte de ajutor"
          />
          <p className="ps-meta ps-map-caption">Ocupare actualizată {formatAgo(updatedAgoSec)}. Atinge o zonă pentru detalii și prognoză.</p>
          <ul className="ps-legend" aria-label="Legenda ocupării">
            {(['free', 'mid', 'high', 'closed'] as const).map((level) => (
              <li key={level}><Badge tone={LEVEL_TONE[level]} dot>{LEVEL_LABEL[level]}</Badge></li>
            ))}
          </ul>
        </>
      )}

      <Sheet
        open={variant === 'vector' && selected !== null}
        onClose={() => onSelectZone(null)}
        title={sheetZone?.name ?? 'Zonă'}
        description={sheetZone ? formatCaption(sheetZone.updatedAgoSec, sheetZone.low, sheetZone.high) : undefined}
      >
        {sheetZone && (
          <ZoneDetails zone={sheetZone} isHere={sheetZone.id === userZoneId} onRouteTo={onRouteTo} onSetLocation={onSetLocation} />
        )}
      </Sheet>
    </div>
  )
}

function ZoneDetails({ zone, isHere, onRouteTo, onSetLocation }: { zone: ZoneSnapshot; isHere: boolean; onRouteTo: (id: string) => void; onSetLocation: (id: string) => void }) {
  const forecast = zone.forecast ?? []
  const points: ForecastPoint[] = forecast.length
    ? [{ label: 'acum', mean: zone.nowPct, lo: zone.low, hi: zone.high }, ...forecast.map((f) => ({ label: f.at, mean: f.pct, lo: f.low, hi: f.high }))]
    : []
  return (
    <div className="ps-stack">
      <div className="ps-between">
        <Badge tone={LEVEL_TONE[zone.level]} dot>{LEVEL_LABEL[zone.level]}</Badge>
        <p className="ps-zone__pct ps-zone__pct--lg">
          <AnimatedNumber value={zone.nowPct} format={(v) => `${Math.round(v)}%`} />
          <span className="ps-meta"> interval {formatInterval(zone.low, zone.high)}</span>
        </p>
      </div>
      <ProgressBar label="Ocupare acum" value={zone.nowPct} showValue={false} tone={progressTone(zone.level)} />
      <p className="ps-meta">
        Coadă ~{zone.waitMin} min{zone.walkMin !== undefined ? ` · ${zone.walkMin} min pe jos` : ''} · actualizat {formatAgo(zone.updatedAgoSec)}
      </p>

      {forecast.length > 0 && (
        <section aria-label="Prognoză" className="ps-stack">
          <h3 className="ps-section__title">Prognoză</h3>
          <ul className="ps-fc">
            {forecast.map((f) => (
              <li key={f.horizonMin} className="ps-fc__box">
                <span className="ps-meta">+{f.horizonMin} min · {f.at}</span>
                <span className="ps-fc__pct ps-num">{Math.round(f.pct)}%</span>
                <span className="ps-meta">interval {formatInterval(f.low, f.high)}</span>
              </li>
            ))}
          </ul>
          <ForecastBand
            points={points}
            nowIndex={0}
            label={`Prognoză ocupare ${zone.name}: ${forecast.map((f) => `la ${f.at} ${Math.round(f.pct)}%, interval ${formatInterval(f.low, f.high)}`).join('; ')}`}
            caption={formatCaption(zone.updatedAgoSec) + ' · bandă = interval de încredere'}
          />
        </section>
      )}

      <div className="ps-actions">
        {!isHere && <Button block variant="live" icon={<Navigation size={18} aria-hidden="true" />} onClick={() => onRouteTo(zone.id)}>Arată ruta</Button>}
        {!isHere && <Button block variant="secondary" onClick={() => onSetLocation(zone.id)}>Sunt aici</Button>}
        {isHere && <p className="ps-meta">Aici ești tu acum.</p>}
      </div>
    </div>
  )
}
