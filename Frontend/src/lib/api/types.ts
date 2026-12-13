/**
 * Tipurile API intr-un singur loc: oglinda contractelor din
 * openspec/specs/data-contracts/spec.md. Contractele sunt inghetate: se adauga doar campuri optionale.
 */

export type ZoneType = 'stage' | 'food' | 'bar' | 'service' | 'gate'
export type ZoneStatus = 'open' | 'crowded' | 'closed'
export type ArtistStatus = 'on_time' | 'delayed_15m' | 'delayed_30m' | 'cancelled'
export type Severity = 'info' | 'warning' | 'critical'
export type ForecastLevel = 'ok' | 'warning' | 'critical' | 'closed'

export interface Zone {
  id: string
  name: string
  type?: ZoneType
  capacity_percent: number
  max_capacity_people?: number
  wait_time_minutes?: number
  status?: ZoneStatus
  coordinates?: { x: number; y: number }
  is_outdoor?: boolean
  amenities?: string[]
  area_m2?: number
  map_label?: string
  staff?: Record<string, number>
  service_rate_per_min?: number | null
}

export interface Artist {
  id: string | number
  name: string
  stage_id: string
  stage_name?: string
  genre: string
  /** Ora contractata; intarzierea apare doar in `delay_minutes`. */
  start_time: string
  end_time: string
  status?: ArtistStatus
  delay_minutes?: number
  is_headliner?: boolean
  vibe_tags?: string[]
  crowd_draw_index?: number
  short_bio?: string
}

export type IncidentType =
  | 'schedule_change' | 'weather_alert' | 'crowd_advisory' | 'lost_and_found' | 'medical' | 'security'
  | 'fire' | 'crowd' | 'lost_child' | 'facility' | 'help_request' | 'redirect' | 'other'

export interface IncidentTriage {
  keywords: string[]
  reporter: string
  reports: number
  suggested_actions: string[]
  dispatch: string | null
}

export interface Incident {
  id: string | number
  type?: IncidentType
  severity?: Severity
  title: string
  description?: string
  affected_zone_id?: string | null
  timestamp?: string
  resolved?: boolean
  private?: boolean
  source?: 'admin' | 'decision' | 'triage' | 'help' | 'scenario'
  rec_id?: string | null
  triage?: IncidentTriage
}

export interface Plan {
  client_id: string
  slot_ids: string[]
  zone_id: string
}

export interface ForecastPoint {
  horizon_min: 15 | 30 | 60
  at: string
  pct: number
  low: number
  high: number
  density?: number
  level: ForecastLevel
  sources?: string[]
}

export interface ZoneForecast {
  zone_id: string
  name: string
  map_label?: string
  type?: ZoneType
  status?: ZoneStatus
  now_pct: number
  people?: number
  density?: number
  level: ForecastLevel
  time_to_critical_min: number | null
  wait_time_minutes?: number
  staff?: Record<string, number>
  trend?: number[]
  updated_at?: string
  forecast: ForecastPoint[]
  /** Interval pentru `now_pct` (aceeași lărgire ca la prognoză). Lipsă → „–” în UI. */
  now_low?: number | null
  now_high?: number | null
  /** Pragul critic al zonei, în procente. */
  critical_pct?: number | null
  /** Interval pentru `wait_time_minutes`; `null` dacă zona nu are așteptare. */
  wait_low?: number | null
  wait_high?: number | null
}

/** Sursă de date raportată de `/api/forecast` (ex. senzorii simulați BLE). */
export interface ForecastSource {
  id: string
  kind: string
  simulated?: boolean
  status?: string
  [key: string]: unknown
}

export type RecommendationType = 'redirect' | 'staff' | 'open_gate' | 'open_counter' | 'playbook' | 'schedule'
export type RecommendationPriority = 'critical' | 'high' | 'medium' | 'low'
export type RecommendationStatus = 'pending' | 'approved' | 'rejected'

export interface RecommendationDataUsed {
  now_pct?: number
  density_now?: number
  forecast_15?: number
  forecast_30?: number
  interval_30?: [number, number]
  time_to_critical_min?: number | null
  clock?: string
  [key: string]: unknown
}

export interface Recommendation {
  id: string
  zone_id: string
  zone: string
  type: RecommendationType
  priority: RecommendationPriority
  title: string
  reason: string
  data_used: RecommendationDataUsed
  proposed_announcement: string | null
  action: { kind: string; delta_pct?: number; duration_min?: number; [key: string]: unknown }
  last_resort: boolean
  status: RecommendationStatus
  created_at: string
  created_clock: string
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
  clock: string
  at: string
  title: string
  zone_id: string
  reason: string
  data_used: RecommendationDataUsed
  applied: string[]
  reaction_seconds: number | null
}

/** Cerere de ajutor (intern, doar admin/staff). */
export interface HelpRequest {
  id: string
  zone_id?: string
  kind?: string
  note?: string
  created_at?: string
  [key: string]: unknown
}

/* ---------- Stream (SSE) ---------- */
export type StreamAudience = 'public' | 'admin'

export const STREAM_EVENT_TYPES = [
  'zone.updated',
  'incident.published',
  'forecast.updated',
  'recommendation.created',
  'decision.made',
  'clock.tick',
  'help.created',
  'queue.called',
] as const
export type StreamEventType = (typeof STREAM_EVENT_TYPES)[number]

export interface StreamEvent<T extends StreamEventType = StreamEventType, D = Record<string, unknown>> {
  /** `evt_000123`, strict crescator. */
  id: string
  type: T
  audience: StreamAudience
  at: string
  data: D
}

export type IncidentPublishedEvent = StreamEvent<'incident.published', Partial<Incident>>

/* ---------- Raspunsuri ---------- */
export interface StateResponse {
  zones: Zone[]
  lineup: Artist[]
  incidents: Incident[]
}

export interface ChatCardResponse {
  title: string
  subtitle: string
  badge?: string | null
  zone?: string | null
}

export interface ChatResponse {
  reply: string
  highlight_zone?: string | null
  cards?: ChatCardResponse[]
  alert_level?: string
}

/* ---------- Prognoza, alocare, ruta, ajutor, plan, chat (cereri si raspunsuri) ---------- */

/** GET /api/forecast: prognoza pe zone, cu ceasul festivalului (simulat). */
export interface ForecastOut {
  /** Ceasul festivalului, „20:15”. */
  clock: string
  clock_min: number
  generated_at: string
  horizons: number[]
  zones: ZoneForecast[]
  calibration?: {
    n: number
    window: number
    bias_limit_pp: number
    mae?: number | null
    mae_corrected?: number | null
  }
  /** Surse suplimentare (implicit listă goală). */
  sources?: ForecastSource[]
}

/** Nevoia pentru alocarea pe capacitate (`AllocateRequest.need`). */
export type AllocationNeed = 'food' | 'bar' | 'drink' | 'stage' | 'toilets' | 'quiet'

export interface AllocateRequest {
  need: AllocationNeed
  from_zone?: string | null
  client_id?: string | null
}

export interface AllocationAlternative {
  zone_id: string
  name?: string | null
  score: number
  est_pct: number
  walk_minutes: number
  level: string
}

/** POST /api/allocate: zona aleasă pe capacitate, cu alternative. */
export interface AllocationOut {
  zone_id: string
  name?: string | null
  map_label?: string | null
  need: string
  wait_time_minutes?: number | null
  walk_minutes: number
  est_pct_15: number
  level_15: string
  score: number
  all_critical: boolean
  limited_data: boolean
  route?: string[] | null
  excluded?: string[]
  alternatives?: AllocationAlternative[]
  window_allocations: number
  computed_at: string
  people_per_request: number
}

/** GET /api/route?from=&to=: ruta publică (fără coridorul de urgență). */
export interface RouteOut {
  from_zone: string
  to_zone: string
  path: string[]
  names: string[]
  distance_m: number
  minutes: number
  avoids_emergency_corridor: boolean
}

/** POST /api/plans: planul anonim (trimis doar cu acordul utilizatorului). */
export interface PlanIn {
  client_id: string
  slot_ids: string[]
  zone_id?: string | null
}

/** POST /api/help: cerere discretă de ajutor (privată pe server). `zone_id` lipsește dacă zona nu e partajată. */
export interface HelpRequestBody {
  zone_id?: string
  kind: 'medical' | 'security' | 'other'
  note?: string | null
}

export interface HelpOut {
  ok?: boolean
  request_id: string
  zone_id?: string | null
  zone?: string | null
  eta_minutes?: number | null
  /** Intervalul ETA; `null` fără estimare. */
  eta_low?: number | null
  eta_high?: number | null
  message: string
}

/** POST /api/chat: cerere. */
export interface ChatRequest {
  message: string
  user_location: string
  /** Limba interfeței; backend-ul o ignoră dacă nu o cunoaște. */
  lang?: 'ro' | 'en'
}

/* ---------- Grup de întâlnire (`/api/groups*`) ---------- */
/** POST /api/groups: 201. Codul nu conține caractere ambigue (0, O, 1, I, L). */
export interface GroupCreatedOut {
  code: string
  created_at: string
  expires_at: string
  max_members: number
}

/** POST /api/groups/{code}/members: cerere. `client_id` e anonim, generat local. */
export interface GroupMemberIn {
  client_id: string
  zone_id: string
}

export interface GroupZoneMembers {
  zone_id: string
  members: number
}

export interface GroupMeetingPoint {
  zone_id: string
  name: string
  /** Suma minutelor de mers ale membrilor până în zonă. */
  total_minutes: number
}

/** GET /api/groups/{code} (și răspunsul la adăugarea unui membru). Fără identificatori de client. */
export interface GroupOut {
  code: string
  expires_at: string
  member_count: number
  max_members: number
  zones: GroupZoneMembers[]
  meeting_point: GroupMeetingPoint | null
}

/* ---------- Coadă virtuală (`/api/queue*`, `/api/staff/queue*`) ---------- */
export interface QueueEta {
  low_min: number
  high_min: number
}

/** POST /api/queue/{zone_id}/tickets: 201. `token` e secret, păstrat doar local. */
export interface QueueTicketOut {
  number: number
  token: string
  zone_id: string
  status: 'waiting' | 'called'
  position: number
  eta_min: QueueEta
}

/** GET /api/queue/tickets/{token}. */
export interface QueueTicketStatusOut {
  number: number
  zone_id: string
  status: 'waiting' | 'called'
  position: number
  eta_min: QueueEta
  updated_at: string
}

/** POST /api/staff/queue/{zone_id}/advance. */
export interface QueueAdvanceOut {
  zone_id: string
  called_number: number | null
  waiting: number
}

/** Payload-ul evenimentului `queue.called`: fără token. */
export interface QueueCalledData {
  zone_id: string
  number: number
}
