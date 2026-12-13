/** Oglinda contractelor de admin din backend (schemas/ops.py, schemas/models.py). Câmpurile se extind doar aditiv. */

export type Level = 'ok' | 'warning' | 'critical' | 'closed'
export type ZoneType = 'stage' | 'food' | 'bar' | 'service' | 'gate'
export type ZoneStatus = 'open' | 'crowded' | 'closed'
export type Priority = 'critical' | 'high' | 'medium' | 'low'

export interface ForecastPoint {
  horizon_min: 15 | 30 | 60
  /** Ora estimată, ex. „21:30”. */
  at: string
  pct: number
  /** Limitele intervalului de încredere (procente). */
  low: number
  high: number
  density: number | null
  level: Level
  sources: string[]
}

export interface ZoneForecast {
  zone_id: string
  name: string
  map_label?: string | null
  type: ZoneType
  status: ZoneStatus
  now_pct: number
  people: number
  density: number | null
  level: Level
  time_to_critical_min: number | null
  wait_time_minutes?: number | null
  staff?: Record<string, number> | null
  trend: number[]
  updated_at: string
  forecast: ForecastPoint[]
}

export interface Recommendation {
  id: string
  zone_id: string
  zone: string
  type: 'redirect' | 'staff' | 'open_gate' | 'open_counter' | 'playbook' | 'schedule'
  priority: Priority
  title: string
  reason: string
  data_used: Record<string, unknown>
  proposed_announcement: string | null
  action: Record<string, unknown> | null
  last_resort: boolean
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  created_clock: string | null
  decided_at: string | null
  decided_by: string | null
  reaction_seconds: number | null
}

export interface DecisionLog {
  id: string
  rec_id: string
  decision: 'approved' | 'rejected'
  by: string
  note: string
  clock: string | null
  at: string
  title: string
  zone_id: string
  reason: string
  data_used: Record<string, unknown>
  applied: string[]
  reaction_seconds: number | null
}

export interface ZoneCalibration {
  n: number
  mae: number | null
  mae_corrected: number | null
  bias: number | null
}

export interface Calibration {
  n: number
  mae: number | null
  mae_corrected: number | null
  window: number
  bias_limit_pp: number
  zones: Record<string, ZoneCalibration>
}

export interface DataSource {
  id: string
  label: string
  kind: 'real' | 'simulated'
  status: string
}

export interface ActiveEffect {
  id?: string
  rec_id?: string
  kind?: string
  zone_id?: string
  delta_pct?: number
  start_min?: number
  duration_min?: number
}

export interface OpsOut {
  clock: string
  clock_min: number
  generated_at: string
  horizons: number[]
  seed: number
  zones: ZoneForecast[]
  recommendations: Recommendation[]
  calibration: Calibration
  compliance: Record<string, unknown>
  active_effects: ActiveEffect[]
  decisions_total: number
  avg_reaction_seconds: number | null
  data_sources: DataSource[]
}

export interface HealthInfo {
  ok: boolean
  llm_configured: boolean
  model: string
  admin_auth: boolean
  storage: string
}

export interface LoginResult {
  token: string
  role: string
  expires_in: number
  auth_required: boolean
}

export interface ClockOut {
  ok: boolean
  clock: string
  clock_min: number
  seed: number
  step_min: number
  new_recommendations: number
  auto: boolean
}

export interface DecisionOut {
  ok: boolean
  decision: DecisionLog
  recommendation: Recommendation | null
}

/** Zonă din `GET /api/admin/state` (controale: ocupare, status, așteptare). */
export interface AdminZone {
  id: string
  name: string
  type: ZoneType
  capacity_percent: number
  max_capacity_people: number
  wait_time_minutes: number
  status: ZoneStatus
  map_label?: string | null
}

export interface Artist {
  id: string
  name: string
  stage_id: string
  stage_name: string
  start_time: string
  end_time: string
  status: 'on_time' | 'delayed_15m' | 'delayed_30m' | 'cancelled'
  delay_minutes: number
  is_headliner: boolean
}

export type IncidentType =
  | 'schedule_change' | 'weather_alert' | 'crowd_advisory' | 'lost_and_found' | 'medical' | 'security'
  | 'fire' | 'crowd' | 'lost_child' | 'facility' | 'help_request' | 'redirect' | 'other'

export type Severity = 'info' | 'warning' | 'critical'

export interface Incident {
  id: string
  type: IncidentType
  severity: Severity
  title: string
  description: string
  affected_zone_id: string | null
  timestamp: string
  resolved: boolean
  private: boolean
  source?: 'admin' | 'decision' | 'triage' | 'help' | 'scenario' | null
}

export interface AdminState {
  zones: AdminZone[]
  lineup: Artist[]
  incidents: Incident[]
}

export interface TriageResult {
  ok: boolean
  merged: boolean
  incident: Incident
}

export interface HelpItem {
  id?: string
  zone_id?: string
  kind?: string
  note?: string | null
  created_at?: string
  status?: string
  [key: string]: unknown
}

export interface SimulationSide {
  [key: string]: unknown
}

/** Un pas al replay-ului (la 5 min): ocuparea (%) pe zonă și deciziile aprobate în pas. */
export interface TimelineStep {
  clock_min: number
  clock: string
  zones: Record<string, number>
  decisions: string[]
}

export interface SimulationTimeline {
  without: TimelineStep[]
  with: TimelineStep[]
}

/** Metricile unei zone în simulare (chei din `services/ops/simulate.py`). */
export interface SimulationZoneMetrics {
  name?: string | null
  minutes_critical: number
  minutes_warning: number
  peak_density: number
  person_minutes_over_critical: number
  first_critical_clock: string | null
}

export interface SimulateResult {
  seed: number
  start_clock: string
  duration_min: number
  without: SimulationSide
  with: SimulationSide
  delta: SimulationSide
  assumptions: string[]
  /** Doar cu include_timeline: true. */
  timeline?: SimulationTimeline
  /** Adăugiri v2: parametrii efectivi ai rulării. */
  params?: SimulationParams
}

/** Parametrii efectivi ai unei rulări. `compliance` e null când rata vine din seed (ascunsă). */
export interface SimulationParams {
  penetration?: number
  compliance: number | null
  explorer_compliance_uplift: number
  assumptions?: string[]
}

/** Corpul cererii `POST /api/admin/simulate` (câmpurile Adăugiri v2 sunt opționale). */
export interface SimulateBody {
  seed: number
  duration_min: number
  start: 'saturated' | 'current'
  include_timeline?: boolean
  penetration?: number
  compliance?: number | null
  explorer_compliance_uplift?: number
}

/** Un punct al curbei „efect vs penetrare” (cu − fără). */
export interface PenetrationSweepPoint {
  penetration: number
  minutes_critical_without: number
  minutes_critical_with: number
  effect_minutes_critical: number
  effect_person_minutes_over_critical: number
}

/** Răspuns în modul `penetrations`: fără timeline, fără without/with/delta. */
export interface SimulateSweepResult {
  seed: number
  start_clock: string
  duration_min: number
  params: SimulationParams
  assumptions: string[]
  penetration_sweep: PenetrationSweepPoint[]
}

/** Zonă din `GET /api/zones` (public): pragurile de densitate pentru replay. */
export interface ZoneMeta {
  id: string
  name: string
  type: ZoneType
  max_capacity_people: number
  area_m2: number | null
}

export interface ShiftSummary {
  clock: string
  summary: string
  summary_source: 'llm' | 'template'
  report: Record<string, unknown>
}
