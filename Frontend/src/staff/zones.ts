import type { StaffRole, StaffTemplate } from './types'

export interface StaffZone {
  id: string
  /** Numele afișat (același ca în datele festivalului). */
  name: string
}

export const STAFF_ZONES: readonly StaffZone[] = [
  { id: 'main_stage', name: 'Main Stage' },
  { id: 'techno_tent', name: 'Techno Tent' },
  { id: 'chill_garden', name: 'Chill Garden' },
  { id: 'food_court_nord', name: 'Food Court Nord' },
  { id: 'bar_central', name: 'Bar Central' },
  { id: 'medical_point', name: 'Medical & Info Point' },
]

export const STAFF_ROLES: ReadonlyArray<{ id: StaffRole; label: string }> = [
  { id: 'paza', label: 'Pază' },
  { id: 'medical', label: 'Medical' },
  { id: 'bar', label: 'Bar' },
  { id: 'poarta', label: 'Poartă' },
  { id: 'toate', label: 'Toate rolurile' },
]

export const STAFF_TEMPLATES: ReadonlyArray<{ id: StaffTemplate; label: string }> = [
  { id: 'medical', label: 'Medical' },
  { id: 'cearta', label: 'Ceartă' },
  { id: 'aglomeratie', label: 'Aglomerație' },
  { id: 'obiect', label: 'Obiect pierdut' },
  { id: 'tehnic', label: 'Problemă tehnică' },
  { id: 'alta', label: 'Altceva' },
]

/** Estimare rapidă: procentul din capacitate, fără numărare exactă. */
export const PCT_PRESETS: ReadonlyArray<{ pct: number; label: string }> = [
  { pct: 20, label: 'Liber' },
  { pct: 50, label: 'Mediu' },
  { pct: 80, label: 'Aglomerat' },
  { pct: 100, label: 'Plin' },
]

export const zoneName = (id: string): string => STAFF_ZONES.find((z) => z.id === id)?.name ?? id
export const roleLabel = (id: StaffRole): string => STAFF_ROLES.find((r) => r.id === id)?.label ?? id

/** Zonele de mâncare au coadă virtuală (convenția din seed: `food_*`). */
export const isFoodZone = (zoneId: string): boolean => zoneId.startsWith('food_')
