/** Formatari comune pentru view-uri (ro-RO). */

/** „acum 40 s”, „acum 3 min”, „acum 2 h”. */
export function formatAgo(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  if (s < 5) return 'chiar acum'
  if (s < 60) return `acum ${s} s`
  if (s < 3600) return `acum ${Math.round(s / 60)} min`
  return `acum ${Math.round(s / 3600)} h`
}

/** „36–48%”. */
export function formatInterval(low: number, high: number, unit = '%'): string {
  return `${Math.round(low)}–${Math.round(high)}${unit}`
}

/** Text de vechime + interval: „Actualizat acum 40 s · interval 36–48%”. */
export function formatCaption(updatedAgoSec: number, low?: number, high?: number, unit = '%'): string {
  const base = `Actualizat ${formatAgo(updatedAgoSec)}`
  return low === undefined || high === undefined ? base : `${base} · interval ${formatInterval(low, high, unit)}`
}

/** Numar de minute -> „1 h 05 min” / „23 min”. */
export function formatMinutes(min: number): string {
  const m = Math.max(0, Math.round(min))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r === 0 ? `${h} h` : `${h} h ${String(r).padStart(2, '0')} min`
}

/** Countdown: „23:41”, „1 h 05 min”, „acum” cand a ajuns la zero. */
export function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  if (s === 0) return 'acum'
  if (s >= 3600) return formatMinutes(s / 60)
  const mm = Math.floor(s / 60)
  const ss = s % 60
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}

/** Eticheta de nivel (text obligatoriu, alaturi de culoare). */
export const LEVEL_LABEL = { free: 'Liber', mid: 'Mediu', high: 'Aglomerat', closed: 'Închis' } as const

/** Mapare nivel -> ton de Badge/ProgressBar. */
export const LEVEL_TONE = { free: 'free', mid: 'mid', high: 'high', closed: 'closed' } as const

/** Ton de ProgressBar pentru un nivel (închis = neutru). */
export const progressTone = (level: keyof typeof LEVEL_TONE): 'accent' | 'free' | 'mid' | 'high' => (level === 'closed' ? 'accent' : level)
