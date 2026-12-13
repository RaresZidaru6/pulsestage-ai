import { useEffect, useState } from 'react'
import type { ForecastOut, StateResponse } from '../api/types'
import { loadSnapshot, saveForecast, saveState, type CachedSnapshot } from './snapshot'

/** Scriem în IndexedDB cel mult o dată la această perioadă (polling-ul vine la 3,5 s). */
const WRITE_EVERY_MS = 15_000

const EMPTY: CachedSnapshot = { state: null, stateAt: null, forecast: null, forecastAt: null }

export interface OfflineSnapshotInput {
  state: StateResponse | null
  stateAt: number | null
  forecast: ForecastOut | null
  forecastAt: number | null
}

/** Scrie cea mai recentă valoare cel mult o dată la WRITE_EVERY_MS, fără să reseteze timerul la fiecare noutate. */
function createThrottledWriter<T>(write: (value: T) => Promise<unknown>): (value: T) => void {
  let latest: T | null = null
  let timer: number | undefined
  let lastWrite = 0
  return (value: T) => {
    latest = value
    if (timer !== undefined) return
    const wait = Math.max(0, lastWrite + WRITE_EVERY_MS - Date.now())
    timer = window.setTimeout(() => {
      timer = undefined
      if (latest === null) return
      lastWrite = Date.now()
      write(latest).catch(() => undefined)
    }, wait)
  }
}

const writeState = createThrottledWriter<{ data: StateResponse; at: number }>(({ data, at }) => saveState(data, at))
const writeForecast = createThrottledWriter<{ data: ForecastOut; at: number }>(({ data, at }) => saveForecast(data, at))

/**
 * Citește ultima stare salvată (o singură dată, la pornire) și o actualizează când sosesc date noi.
 * Erorile de IndexedDB sunt ignorate: aplicația merge și fără persistență.
 */
export function useOfflineSnapshot(input: OfflineSnapshotInput): CachedSnapshot {
  const [cached, setCached] = useState<CachedSnapshot>(EMPTY)
  const { state, stateAt, forecast, forecastAt } = input

  useEffect(() => {
    let cancelled = false
    loadSnapshot()
      .then((snap) => {
        if (!cancelled) setCached(snap)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (state && stateAt !== null) writeState({ data: state, at: stateAt })
  }, [state, stateAt])

  useEffect(() => {
    if (forecast && forecastAt !== null) writeForecast({ data: forecast, at: forecastAt })
  }, [forecast, forecastAt])

  return cached
}
