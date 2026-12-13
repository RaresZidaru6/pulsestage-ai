import type { SimulationTimeline, SimulationZoneMetrics, TimelineStep, ZoneMeta } from '../types'
import type { ZoneType } from '../../screens/common.types'

/**
 * Logica replay-ului (pură, fără React). Constantele sunt oglinda celor din `backend/services/ops/config.py`;
 * reconcilierea cu totalul serverului (`reconcile`) arată dacă ele au derivat.
 */

/** Pasul simulării în minute (`STEP_MIN`). */
export const STEP_MIN = 5
/** Pragurile de densitate, pers/m² (`WARN_DENSITY`, `CRIT_DENSITY`). */
export const WARN_DENSITY = 2.5
export const CRIT_DENSITY = 3.0
/** Ariile din `ZONE_GEO` (rezervă când zona nu are `area_m2`). */
export const AREA_FALLBACK: Readonly<Record<string, number>> = {
  main_stage: 4700,
  techno_tent: 1450,
  chill_garden: 1200,
  food_court_nord: 800,
  food_court_sud: 800,
  bar_central: 380,
  medical_point: 200,
  gate_main: 600,
}
/** Arie = capacitate / 2,8 când lipsește totul (`DEFAULT_AREA_DIVISOR`). */
const DEFAULT_AREA_DIVISOR = 2.8
/** Un marcaj pe timeline apare când diferența de ocupare depășește acest prag (puncte procentuale). */
export const DIFF_MARK_PP = 10
/** Replay-ul întreg (toți pașii) durează atât, la viteza 1×. */
export const REPLAY_TOTAL_MS = 20_000

export type DensityLevel = 'free' | 'warn' | 'crit'

export interface ZoneGeo {
  id: string
  name: string
  type: ZoneType
  maxPeople: number
  area: number
}

/** Construiește geometria zonelor din `GET /api/zones`. Zonele necunoscute primesc aria implicită. */
export function buildZoneGeo(zones: ReadonlyArray<ZoneMeta>): Record<string, ZoneGeo> {
  const out: Record<string, ZoneGeo> = {}
  for (const z of zones) {
    const area = z.area_m2 ?? AREA_FALLBACK[z.id] ?? Math.max(1, z.max_capacity_people / DEFAULT_AREA_DIVISOR)
    out[z.id] = { id: z.id, name: z.name, type: z.type, maxPeople: z.max_capacity_people, area }
  }
  return out
}

/** Densitatea (pers/m²) pentru o ocupare în procente, ca în `people_at / zone_area`. */
export const densityAt = (geo: ZoneGeo, pct: number): number => (geo.maxPeople * pct) / 100 / geo.area

export function levelAt(geo: ZoneGeo, pct: number): DensityLevel {
  const d = densityAt(geo, pct)
  if (d >= CRIT_DENSITY) return 'crit'
  if (d >= WARN_DENSITY) return 'warn'
  return 'free'
}

/**
 * Minutele cumulate, per zonă, până la fiecare pas (inclusiv). Pasul 0 (start) contează, ca în backend.
 * `kind` alege pragul: critic sau avertisment.
 */
export function cumulativeMinutes(steps: ReadonlyArray<TimelineStep>, geo: Record<string, ZoneGeo>, kind: 'crit' | 'warn'): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  for (const id of Object.keys(geo)) {
    let acc = 0
    out[id] = steps.map((s) => {
      const pct = s.zones[id]
      if (pct !== undefined && geo[id]) {
        const lvl = levelAt(geo[id], pct)
        if (lvl === 'crit' || (kind === 'warn' && lvl === 'warn')) acc += STEP_MIN
      }
      return acc
    })
  }
  return out
}

/** Pașii în care diferența de ocupare, pe cel puțin o zonă, trece pragul de marcaj. */
export function diffMarkIndexes(timeline: SimulationTimeline): number[] {
  const n = Math.min(timeline.without.length, timeline.with.length)
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    const a = timeline.without[i].zones
    const b = timeline.with[i].zones
    const worst = Object.keys(a).reduce((m, id) => Math.max(m, Math.abs((a[id] ?? 0) - (b[id] ?? 0))), 0)
    if (worst >= DIFF_MARK_PP) out.push(i)
  }
  return out
}

/** Nivelul pentru harta VectorMap (free/mid/high) din pragul de densitate. */
export const mapLevel = (lvl: DensityLevel): 'free' | 'mid' | 'high' => (lvl === 'crit' ? 'high' : lvl === 'warn' ? 'mid' : 'free')

/**
 * Compară minutele calculate în client cu totalul serverului (`zones[id].minutes_critical`).
 * `ok` = identice; altfel constantele sau aria au derivat față de backend.
 */
export function reconcile(
  clientFinal: Record<string, number[]>,
  serverZones: Record<string, SimulationZoneMetrics> | undefined,
): { ok: boolean; mismatches: string[] } {
  const mismatches: string[] = []
  if (!serverZones) return { ok: false, mismatches: ['lipsesc datele serverului'] }
  for (const [id, series] of Object.entries(clientFinal)) {
    const server = serverZones[id]
    if (!server) continue
    const last = series.length ? series[series.length - 1] : 0
    if (last !== server.minutes_critical) mismatches.push(id)
  }
  return { ok: mismatches.length === 0, mismatches }
}

/** Citește `zones` din metricile unei rulări, fără `any`. */
export function serverZones(side: Record<string, unknown>): Record<string, SimulationZoneMetrics> | undefined {
  const z = side.zones
  if (typeof z !== 'object' || z === null) return undefined
  return z as Record<string, SimulationZoneMetrics>
}

/** Pasul de replay pentru un index dat, cu viteza și lungimea seriei. */
export const stepMs = (steps: number, speed: number): number => REPLAY_TOTAL_MS / Math.max(1, steps - 1) / speed

/** Metricile din backend, cu cheile traduse în română (cheile brute nu apar în UI). */
export const METRIC_LABEL: Readonly<Record<string, string>> = {
  minutes_critical_total: 'Minute peste pragul critic (total)',
  minutes_warning_total: 'Minute peste avertisment (total)',
  person_minutes_over_critical: 'Persoane-minut peste prag',
  peak_density: 'Densitate maximă (pers/m²)',
  decisions_applied: 'Decizii aplicate',
}

export const ZONE_METRIC_LABEL: Readonly<Record<string, string>> = {
  minutes_critical: 'minute critice',
  minutes_warning: 'minute de avertisment',
  peak_density: 'densitate maximă',
  person_minutes_over_critical: 'persoane-minut peste prag',
  first_critical_clock: 'primul prag critic la',
}
