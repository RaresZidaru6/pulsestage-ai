/** Formatări comune pentru view-uri. Textele vin din `tr()` (limba curentă); view-urile care le afișează apelează `useT()`. */
import { tr, type MessageKey } from '../i18n'
import type { OccupancyLevel } from './common.types'

/** „acum 40 s”, „acum 3 min”, „acum 2 h” (în engleză: „40 s ago”). */
export function formatAgo(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  if (s < 5) return tr('time.justNow')
  if (s < 60) return tr('time.secAgo', { n: s })
  if (s < 3600) return tr('time.minAgo', { n: Math.round(s / 60) })
  return tr('time.hAgo', { n: Math.round(s / 3600) })
}

/** „Actualizat acum 40 s” / „Updated 40 s ago”. */
export const updatedAgo = (sec: number): string => tr('fmt.updated', { ago: formatAgo(sec) })

/** „actualizat acum 40 s” / „updated 40 s ago” (în mijlocul unei fraze). */
export const updatedAgoLower = (sec: number): string => tr('fmt.updatedLower', { ago: formatAgo(sec) })

/** „36–48%”. Lipsa unui capăt (interval necunoscut) → „–”. */
export function formatInterval(low: number | null | undefined, high: number | null | undefined, unit = '%'): string {
  if (low === null || low === undefined || high === null || high === undefined) return '–'
  return `${Math.round(low)}–${Math.round(high)}${unit}`
}

/** Text de vechime + interval: „Actualizat acum 40 s · interval 36–48%”. */
export function formatCaption(updatedAgoSec: number, low?: number, high?: number, unit = '%'): string {
  return `${updatedAgo(updatedAgoSec)} · ${tr('fmt.interval')} ${formatInterval(low, high, unit)}`
}

/** Numar de minute -> „1 h 05 min” / „23 min”. */
export function formatMinutes(min: number): string {
  const m = Math.max(0, Math.round(min))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r === 0 ? `${h} h` : `${h} h ${String(r).padStart(2, '0')} min`
}

/** Countdown: „23:41”, „1 h 05 min”, „acum” / „now” când a ajuns la zero. */
export function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  if (s === 0) return tr('time.now')
  if (s >= 3600) return formatMinutes(s / 60)
  const mm = Math.floor(s / 60)
  const ss = s % 60
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}

const LEVEL_KEY: Record<OccupancyLevel, MessageKey> = {
  free: 'level.free',
  mid: 'level.mid',
  high: 'level.high',
  closed: 'level.closed',
}

/** Eticheta de nivel (text obligatoriu, alaturi de culoare). */
export const levelLabel = (level: OccupancyLevel): string => tr(LEVEL_KEY[level])

/** Compatibilitate cu componentele vechi: aceleași etichete, citite la fiecare accesare (limba curentă). */
export const LEVEL_LABEL: Record<OccupancyLevel, string> = {
  get free() { return tr('level.free') },
  get mid() { return tr('level.mid') },
  get high() { return tr('level.high') },
  get closed() { return tr('level.closed') },
}

/** Mapare nivel -> ton de Badge/ProgressBar. */
export const LEVEL_TONE = { free: 'free', mid: 'mid', high: 'high', closed: 'closed' } as const

/** Ton de ProgressBar pentru un nivel (închis = neutru). */
export const progressTone = (level: keyof typeof LEVEL_TONE): 'accent' | 'free' | 'mid' | 'high' => (level === 'closed' ? 'accent' : level)
