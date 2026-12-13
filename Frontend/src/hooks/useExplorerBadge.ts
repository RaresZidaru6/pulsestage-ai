import { useSyncExternalStore } from 'react'
import { BADGE_STORAGE_KEY, EMPTY_STATE, recordChoice, recordRecommendation, parseState, type ExplorerState } from '../lib/badges'
import { loadJson, saveJson } from '../lib/storage'

/**
 * Starea insignei, partajată între ecrane prin același store. Doar localStorage:
 * niciun progres nu trimite cereri de rețea.
 */
let snapshot: ExplorerState = parseState(loadJson<unknown>(BADGE_STORAGE_KEY, EMPTY_STATE))
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = (): ExplorerState => snapshot

function update(next: ExplorerState): void {
  if (next === snapshot) return
  snapshot = next
  saveJson(BADGE_STORAGE_KEY, next)
  listeners.forEach((listener) => listener())
}

/** Alocarea rapidă a recomandat o zonă. */
export function noteRecommendation(zoneId: string): void {
  update(recordRecommendation(snapshot, zoneId, Date.now()))
}

/** Utilizatorul a ales zona (ruta spre ea). */
export function noteChoice(zoneId: string): void {
  update(recordChoice(snapshot, zoneId, Date.now()))
}

/** Starea curentă a insignei. */
export function useExplorerState(): ExplorerState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
