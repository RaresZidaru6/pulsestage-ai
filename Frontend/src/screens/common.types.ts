/**
 * Tipuri comune ale view-urilor (oglinda partiala a `openspec/specs/data-contracts/spec.md`).
 * View-urile primesc DOAR aceste date prin props; frontend-engineer le mapeaza din API.
 */

/** Starea conexiunii la date (indicator in antet). */
export type ConnectionState = 'live' | 'reconnecting' | 'polling' | 'offline'

export interface ConnectionInfo {
  state: ConnectionState
  /** Vechimea ultimelor date primite, in secunde (principiul §3.3). */
  ageSec: number
}

/** Nivel de ocupare afisat (culoarea e mereu insotita de text). */
export type OccupancyLevel = 'free' | 'mid' | 'high' | 'closed'

export type ZoneType = 'stage' | 'food' | 'bar' | 'service' | 'gate'

/** Punct de prognoza (ZoneForecast.forecast[]): orizont fix 15/30/60 min, cu interval. */
export interface ForecastItem {
  horizonMin: 15 | 30 | 60
  /** Ora estimata, ex. „21:30”. */
  at: string
  pct: number
  low: number
  high: number
}

/** O zona cu cifrele ei: fiecare procent are interval si vechime. */
export interface ZoneSnapshot {
  /** `zone.id` din `data/zones.json` (ex. `main_stage`). */
  id: string
  name: string
  type: ZoneType
  /** Nivel calculat de container (reguli deterministe); view-ul doar il afiseaza. */
  level: OccupancyLevel
  nowPct: number
  /** Interval de incredere pentru `nowPct`; lipsa lui se afiseaza ca „–”. */
  low?: number
  high?: number
  /** Pragul critic al zonei, in procente. */
  criticalPct?: number
  waitMin: number
  /** Interval pentru `waitMin`; lipsa lui se afiseaza ca „–”. */
  waitLow?: number
  waitHigh?: number
  /** Timp de mers din zona curenta (din graful zonelor), daca e cunoscut. */
  walkMin?: number
  /** Ultimele valori de ocupare (pentru sparkline). */
  trend?: number[]
  /** Vechimea cifrelor, in secunde. */
  updatedAgoSec: number
  forecast?: ForecastItem[]
}

export type AlertSeverity = 'info' | 'warning' | 'critical'

/** Alerta publica (incident neprivat). */
export interface AlertItem {
  id: string
  severity: AlertSeverity
  title: string
  description?: string
  /** `zone.id` afectat, daca exista (activeaza „Pe hartă”). */
  zoneId?: string
  /** Vechimea alertei, in secunde. */
  ageSec: number
}

/** Insigna Explorer, gata de afișat (nivel, progres, nume din dicționar). */
export interface ExplorerBadgeView {
  choices: number
  /** 0 = fără insignă, 1–3 = nivelurile. */
  level: 0 | 1 | 2 | 3
  levelName: string | null
  /** Alegerile necesare pentru nivelul următor; null la nivelul maxim. */
  nextAt: number | null
  nextName: string | null
}

export interface ZoneOption {
  id: string
  name: string
}
