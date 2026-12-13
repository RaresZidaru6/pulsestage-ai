/**
 * Mapări pure: contractele API → props-urile view-urilor. Fără React, ușor de testat.
 *
 * Regula de onestitate: când API-ul nu dă un câmp, valoarea derivată e marcată în comentariu
 * și raportată (nu inventăm intervale). Intervalul „acum” lipsește din /api/forecast.
 */
import { ID_TO_NAME } from '../lib/api'
import type { FestivalZone, ZoneName } from '../data/mockFestival'
import type {
  Artist,
  ForecastPoint as ApiForecastPoint,
  Incident,
  RouteOut,
  Zone,
  ZoneForecast,
} from '../lib/api/types'
import type { AlertItem, AlertSeverity, ForecastItem, OccupancyLevel, ZoneOption, ZoneSnapshot, ZoneType } from '../screens/common.types'
import type { ChatMessageView } from '../screens/Chat/Chat.types'
import type { LineupConflictView, LineupSlotView } from '../screens/Lineup/Lineup.types'
import type { NextSlotView } from '../screens/Now/Now.types'
import type { MapAlertView, MapRouteView, OfficialMapProps } from '../screens/Map/Map.types'
import type { ChatEntry } from '../hooks/useChat'
import type { TFn } from '../i18n'
import { BADGE_LEVELS, levelOf, nextLevel, type ExplorerState } from '../lib/badges'
import type { ExplorerBadgeView } from '../screens/common.types'

const MIN_PER_DAY = 1440

export const toMinutes = (hm: string): number => {
  const m = /(\d{1,2}):(\d{2})/.exec(hm)
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0
}

/** Minute din zi → „22:30”. */
export const clockLabel = (minutes: number): string => {
  const t = ((Math.round(minutes) % MIN_PER_DAY) + MIN_PER_DAY) % MIN_PER_DAY
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** Nivelul din statusul prognozei (regulile sunt pe server); „ok” cu zonă aglomerată → mediu. */
export function levelFromWire(level: string, status?: string): OccupancyLevel {
  if (status === 'closed' || level === 'closed') return 'closed'
  if (level === 'critical') return 'high'
  if (level === 'warning') return 'mid'
  if (level === 'ok') return status === 'crowded' ? 'mid' : 'free'
  return 'mid'
}

/** Nivel din procent, doar pentru fallback când nu există prognoză. */
export function levelFromPct(pct: number, status?: string): OccupancyLevel {
  if (status === 'closed') return 'closed'
  if (pct >= 80) return 'high'
  if (pct >= 50) return 'mid'
  return 'free'
}

const ZONE_TYPES: ReadonlyArray<ZoneType> = ['stage', 'food', 'bar', 'service', 'gate']
const zoneTypeOf = (t?: string): ZoneType => (ZONE_TYPES as ReadonlyArray<string>).includes(t ?? '') ? (t as ZoneType) : 'service'

const clampPct = (v: number): number => Math.min(100, Math.max(0, v))

function mapForecastItem(p: ApiForecastPoint): ForecastItem {
  return { horizonMin: p.horizon_min, at: p.at, pct: p.pct, low: p.low, high: p.high }
}

/**
 * Zonă din prognoză. Intervalele vin din contract (`now_low/now_high`, `wait_low/wait_high`);
 * când lipsesc rămân `undefined` și view-urile afișează „–” (nu inventăm marje).
 * `waitMin` lipsă → 0 (marcat).
 */
export function toZoneFromForecast(zf: ZoneForecast, updatedAgoSec: number): ZoneSnapshot {
  const pct = clampPct(zf.now_pct)
  return {
    id: zf.zone_id,
    name: zf.name,
    type: zoneTypeOf(zf.type),
    level: levelFromWire(zf.level, zf.status),
    nowPct: pct,
    low: zf.now_low ?? undefined,
    high: zf.now_high ?? undefined,
    criticalPct: zf.critical_pct ?? undefined,
    waitMin: zf.wait_time_minutes ?? 0,
    waitLow: zf.wait_low ?? undefined,
    waitHigh: zf.wait_high ?? undefined,
    trend: zf.trend && zf.trend.length > 0 ? zf.trend : undefined,
    updatedAgoSec,
    forecast: (zf.forecast ?? []).map(mapForecastItem),
  }
}

/** Fallback când prognoza lipsește, dar starea zonelor e disponibilă (fără prognoză și fără interval). */
export function toZoneFromState(z: Zone, updatedAgoSec: number): ZoneSnapshot {
  const pct = clampPct(z.capacity_percent ?? 0)
  return {
    id: z.id,
    name: z.name,
    type: zoneTypeOf(z.type),
    level: levelFromPct(pct, z.status),
    nowPct: pct,
    waitMin: z.wait_time_minutes ?? 0,
    updatedAgoSec,
    forecast: [],
  }
}

export const toZoneOptions = (zones: ReadonlyArray<{ id: string; name: string }>): ZoneOption[] =>
  zones.map((z) => ({ id: z.id, name: z.name }))

/* ---------- Program ---------- */

/** Interval orar efectiv (minute), cu întârziere și trecere peste miezul nopții. */
export function effectiveSpan(a: Artist): [number, number] {
  const delay = a.status === 'cancelled' ? 0 : a.delay_minutes ?? 0
  const start = toMinutes(a.start_time)
  let end = toMinutes(a.end_time)
  if (end <= start) end += MIN_PER_DAY
  return [start + delay, end + delay]
}

const overlap = (x: [number, number], y: [number, number]): boolean => x[0] < y[1] && y[0] < x[1]

export interface LineupModel {
  slots: LineupSlotView[]
  conflicts: LineupConflictView[]
}

/** Programul cu „salvat”, „conflict” și suprapuneri (doar concertele salvate și nean ulate). */
export function toLineup(artists: ReadonlyArray<Artist>, savedIds: ReadonlyArray<string>, stageNames: ReadonlyMap<string, string>): LineupModel {
  const saved = new Set(savedIds)
  const active = artists.filter((a) => saved.has(String(a.id)) && a.status !== 'cancelled')
  const spans = new Map(artists.map((a) => [String(a.id), effectiveSpan(a)]))

  const clashing = new Set<string>()
  const conflicts: LineupConflictView[] = []
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i]
      const b = active[j]
      const sa = spans.get(String(a.id)) ?? [0, 0]
      const sb = spans.get(String(b.id)) ?? [0, 0]
      if (!overlap(sa, sb)) continue
      clashing.add(String(a.id))
      clashing.add(String(b.id))
      conflicts.push({
        id: `${a.id}-${b.id}`,
        aArtist: a.name,
        aRange: `${clockLabel(sa[0])}–${clockLabel(sa[1])}`,
        bArtist: b.name,
        bRange: `${clockLabel(sb[0])}–${clockLabel(sb[1])}`,
      })
    }
  }

  const slots: LineupSlotView[] = artists.map((a) => {
    const id = String(a.id)
    return {
      id,
      artist: a.name,
      genre: a.genre,
      stageId: a.stage_id,
      stageName: a.stage_name ?? stageNames.get(a.stage_id) ?? a.stage_id,
      startTime: a.start_time,
      endTime: a.end_time,
      status: a.status ?? 'on_time',
      delayMinutes: a.status === 'cancelled' ? 0 : a.delay_minutes ?? 0,
      isHeadliner: a.is_headliner === true,
      saved: saved.has(id),
      conflict: clashing.has(id),
    }
  })
  return { slots, conflicts }
}

/**
 * Următorul concert salvat, față de ceasul festivalului (simulat) citit la `baseMs`.
 * Ceasul festivalului nu e ora reală, deci numărătoarea pornește din ora prognozei.
 */
export function toNextSlot(
  artists: ReadonlyArray<Artist>,
  savedIds: ReadonlyArray<string>,
  clockMin: number | null,
  baseMs: number | null,
  stageNames: ReadonlyMap<string, string>,
): NextSlotView | null {
  if (clockMin === null || baseMs === null) return null
  const saved = new Set(savedIds)
  let best: { artist: Artist; diff: number } | null = null
  for (const a of artists) {
    if (!saved.has(String(a.id)) || a.status === 'cancelled') continue
    const diff = (((effectiveSpan(a)[0] - clockMin) % MIN_PER_DAY) + MIN_PER_DAY) % MIN_PER_DAY
    if (!best || diff < best.diff) best = { artist: a, diff }
  }
  if (!best) return null
  const a = best.artist
  return {
    id: String(a.id),
    artist: a.name,
    stageId: a.stage_id,
    stageName: a.stage_name ?? stageNames.get(a.stage_id) ?? a.stage_id,
    startTime: a.start_time,
    delayMinutes: a.status === 'cancelled' ? 0 : a.delay_minutes ?? 0,
    startsAtMs: baseMs + best.diff * 60_000,
  }
}

/* ---------- Alerte, rută, chat ---------- */

const SEVERITY: Record<string, AlertSeverity> = { info: 'info', warning: 'warning', critical: 'critical' }

/** Alerte publice active. `ageSec` = cât timp e vizibilă pe ecran (timestamp-urile serverului nu sunt ora reală). */
export function toAlerts(incidents: ReadonlyArray<Incident>, seenAtMs: Readonly<Record<string, number>>, nowMs: number): AlertItem[] {
  return incidents
    .filter((i) => !i.resolved && i.private !== true)
    .map((i) => {
      const id = String(i.id)
      const seen = seenAtMs[id] ?? nowMs
      return {
        id,
        severity: SEVERITY[i.severity ?? 'info'] ?? 'info',
        title: i.title,
        description: i.description || undefined,
        zoneId: i.affected_zone_id ?? undefined,
        ageSec: Math.max(0, (nowMs - seen) / 1000),
      }
    })
}

export const toMapAlerts = (alerts: ReadonlyArray<AlertItem>): MapAlertView[] =>
  alerts.flatMap((a) => (a.zoneId ? [{ zoneId: a.zoneId, severity: a.severity }] : []))

export function toMapRoute(data: RouteOut | null, ageSec: number): MapRouteView | null {
  if (!data || data.path.length < 2) return null
  return {
    zoneIds: data.path,
    toName: data.names[data.names.length - 1] ?? data.to_zone,
    walkMin: Math.max(1, Math.round(data.minutes)),
    updatedAgoSec: ageSec,
  }
}

export function toChatMessages(entries: ReadonlyArray<ChatEntry>): ChatMessageView[] {
  return entries.map((e) => ({
    id: e.id,
    sender: e.sender,
    text: e.text,
    time: e.time,
    alertLevel: e.alertLevel,
    cards: e.cards.map((c) => ({
      title: c.title,
      subtitle: c.subtitle,
      badge: c.badge ?? undefined,
      zoneId: c.zone ?? undefined,
    })),
    highlightZoneId: e.highlightZone,
  }))
}

/* ---------- Harta oficială (imaginea existentă) ---------- */

export interface OfficialInput {
  zones: ReadonlyArray<FestivalZone>
  incidents: ReadonlyArray<{ zone: ZoneName | null; level: 'normal' | 'warning' | 'critical' }>
  userZoneId: string | null
  selectedZoneId: string | null
  onSelectZone: (zoneId: string | null) => void
  onSetLocation: (zoneId: string) => void
}

const nameOf = (zoneId: string | null): ZoneName | null => (zoneId ? ID_TO_NAME[zoneId] ?? null : null)
const idOf = (name: ZoneName): string | null => Object.keys(ID_TO_NAME).find((id) => ID_TO_NAME[id] === name) ?? null

/** Props pentru `FestivalMap`, pasate neschimbate din containerul hărții. */
export function toOfficialMapProps(input: OfficialInput): OfficialMapProps {
  const userName = nameOf(input.userZoneId) ?? (input.zones[0]?.name as ZoneName)
  return {
    zones: [...input.zones],
    alerts: input.incidents.flatMap((i) => (i.zone && i.level !== 'normal' ? [{ zone: i.zone, level: i.level }] : [])),
    userLocation: userName,
    selected: nameOf(input.selectedZoneId),
    onSelect: (zone) => input.onSelectZone(zone ? idOf(zone) : null),
    onSetLocation: (zone) => {
      const id = idOf(zone)
      if (id) input.onSetLocation(id)
    },
  }
}

/* ---------- Insigna Explorer ---------- */

/** Starea locală a insignei, gata de afișat în limba curentă. */
export function toBadgeView(state: ExplorerState, t: TFn): ExplorerBadgeView {
  const level = levelOf(state.choices)
  const current = BADGE_LEVELS.find((entry) => entry.level === level)
  const next = nextLevel(state.choices)
  return {
    choices: state.choices,
    level,
    levelName: current ? t(current.nameKey) : null,
    nextAt: next ? next.min : null,
    nextName: next ? t(next.nameKey) : null,
  }
}
