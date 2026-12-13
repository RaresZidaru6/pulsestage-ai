import { useEffect, useState } from 'react'
import { getForecast } from '../lib/api/client'
import type { ForecastOut } from '../lib/api/types'

/** Reîmprospătare periodică, în plus față de stream (plasă de siguranță). */
const POLL_MS = 15_000
/** Debounce: un val de evenimente SSE produce o singură cerere. */
const DEBOUNCE_MS = 200

export interface ForecastResult {
  /** Ultima prognoză reușită (rămâne și dacă serverul cade — fallback offline). */
  data: ForecastOut | null
  /** Momentul (ms) ultimei reușite; null dacă n-a reușit niciodată. */
  fetchedAt: number | null
  /** Ultima cerere a eșuat. */
  failed: boolean
}

/** Prognoza `/api/forecast`; se reîncarcă la fiecare `refreshKey` nou (ex. după un eveniment live). */
export function useForecast(refreshKey: number | null): ForecastResult {
  const [data, setData] = useState<ForecastOut | null>(null)
  const [fetchedAt, setFetchedAt] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const run = () => {
      getForecast()
        .then((next) => {
          if (cancelled) return
          setData(next)
          setFetchedAt(Date.now())
          setFailed(false)
        })
        .catch(() => {
          if (!cancelled) setFailed(true)
        })
    }
    const timer = window.setTimeout(run, DEBOUNCE_MS)
    const interval = window.setInterval(run, POLL_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      window.clearInterval(interval)
    }
  }, [refreshKey])

  return { data, fetchedAt, failed }
}
