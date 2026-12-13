import type { Level, Priority, ZoneType } from './types'

/** Lipsă sau nedeterminat → „–” (niciodată o cifră inventată). */
export const DASH = '–'

export const fmtNum = (value: number | null | undefined, digits = 0): string =>
  value === null || value === undefined || Number.isNaN(value) ? DASH : value.toLocaleString('ro-RO', { maximumFractionDigits: digits, minimumFractionDigits: digits })

export const fmtPct = (value: number | null | undefined, digits = 0): string => (value === null || value === undefined ? DASH : `${fmtNum(value, digits)}%`)

/** „acum 40 s”, „acum 3 min”: vechimea față de momentul la care am primit datele. */
export const fmtAge = (fetchedAt: number | null, now: number): string => {
  if (fetchedAt === null) return 'nicio sincronizare'
  const sec = Math.max(0, Math.round((now - fetchedAt) / 1000))
  if (sec < 60) return `acum ${sec} s`
  return `acum ${Math.round(sec / 60)} min`
}

export const LEVEL_TEXT: Record<Level, string> = {
  ok: 'Liber',
  warning: 'Atenție',
  critical: 'Critic',
  closed: 'Închis',
}

/** Nivelul backend → nivelul de ocupare folosit de harta VectorMap (free/mid/high/closed). */
export const occupancyOf = (level: Level): 'free' | 'mid' | 'high' | 'closed' =>
  level === 'critical' ? 'high' : level === 'warning' ? 'mid' : level === 'closed' ? 'closed' : 'free'

export const PRIORITY_TEXT: Record<Priority, string> = {
  critical: 'Critic',
  high: 'Ridicat',
  medium: 'Mediu',
  low: 'Scăzut',
}

export const ZONE_TYPE_TEXT: Record<ZoneType, string> = {
  stage: 'Scenă',
  food: 'Mâncare',
  bar: 'Bar',
  service: 'Serviciu',
  gate: 'Intrare',
}

export const REC_TYPE_TEXT: Record<string, string> = {
  redirect: 'Redirecționare',
  staff: 'Personal',
  open_gate: 'Poartă suplimentară',
  open_counter: 'Punct nou',
  playbook: 'Playbook',
  schedule: 'Program (ultimă instanță)',
}

export const COMPLIANCE_LABEL = 'Rată de respectare'
