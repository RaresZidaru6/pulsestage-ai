import type { IncidentType, Severity } from './types'

/** Scenariile demo (aceleași endpoint-uri ca în panoul legacy), urmate de o evaluare a regulilor. */
export interface Scenario {
  id: string
  label: string
  path: string
  body?: unknown
}

export const SCENARIOS: ReadonlyArray<Scenario> = [
  { id: 'saturate', label: 'Scenariu: Main Stage saturat', path: '/api/admin/scenarios/saturate-main' },
  { id: 'weather', label: 'Scenariu: alertă meteo', path: '/api/admin/scenarios/weather-alert' },
  { id: 'headliner', label: 'Scenariu: întârziere headliner', path: '/api/admin/scenarios/headliner-delay' },
  { id: 'medical', label: 'Scenariu: incident medical la Techno Tent', path: '/api/admin/scenarios/medical-incident', body: { zone_id: 'techno_tent' } },
]

export const INCIDENT_TYPE_TEXT: Record<IncidentType, string> = {
  schedule_change: 'Modificare program',
  weather_alert: 'Alertă meteo',
  crowd_advisory: 'Aglomerație',
  lost_and_found: 'Obiect pierdut',
  medical: 'Medical',
  security: 'Securitate',
  fire: 'Incendiu',
  crowd: 'Mulțime',
  lost_child: 'Copil pierdut',
  facility: 'Infrastructură',
  help_request: 'Cerere de ajutor',
  redirect: 'Redirecționare',
  other: 'Altele',
}

export const SEVERITY_TEXT: Record<Severity, string> = {
  info: 'Informare',
  warning: 'Atenție',
  critical: 'Critic',
}

export const HELP_KIND_TEXT: Record<string, string> = {
  medical: 'Medical',
  security: 'Securitate',
  other: 'Altul',
}
