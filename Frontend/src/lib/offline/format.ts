import { tr, type TFn } from '../../i18n'

/** „acum X min” / „acum sub un minut” (sau în engleză), pentru vechimea stării salvate. */
export function formatAgoRo(savedAt: number, nowMs: number, t: TFn = tr): string {
  const sec = Math.max(0, Math.floor((nowMs - savedAt) / 1000))
  if (sec < 60) return t('time.underMinute')
  return t('time.minAgo', { n: Math.floor(sec / 60) })
}
