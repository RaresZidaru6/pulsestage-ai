/**
 * Ultima stare și prognoza, păstrate local cu momentul salvării (vechimea afișată offline).
 * Conțin doar date PUBLICE (zone, program, incidente publice, prognoză). Nu se salvează planul, chatul sau ajutorul.
 */
import type { ForecastOut, StateResponse } from '../api/types'
import { idbGet, idbPut, STORE_SNAPSHOT } from './idb'

export interface SnapshotEntry<T> {
  key: 'state' | 'forecast'
  data: T
  /** ms epoch al momentului în care datele au fost primite de la server. */
  savedAt: number
}

export interface CachedSnapshot {
  state: StateResponse | null
  stateAt: number | null
  forecast: ForecastOut | null
  forecastAt: number | null
}

export async function loadSnapshot(): Promise<CachedSnapshot> {
  const [state, forecast] = await Promise.all([
    idbGet<SnapshotEntry<StateResponse>>(STORE_SNAPSHOT, 'state'),
    idbGet<SnapshotEntry<ForecastOut>>(STORE_SNAPSHOT, 'forecast'),
  ])
  return {
    state: state?.data ?? null,
    stateAt: state?.savedAt ?? null,
    forecast: forecast?.data ?? null,
    forecastAt: forecast?.savedAt ?? null,
  }
}

export function saveState(data: StateResponse, savedAt: number): Promise<unknown> {
  return idbPut<SnapshotEntry<StateResponse>>(STORE_SNAPSHOT, { key: 'state', data, savedAt })
}

export function saveForecast(data: ForecastOut, savedAt: number): Promise<unknown> {
  return idbPut<SnapshotEntry<ForecastOut>>(STORE_SNAPSHOT, { key: 'forecast', data, savedAt })
}
