import { useCallback, useEffect, useState } from 'react'
import type { MapVariant } from '../screens/Map/Map.types'
import { loadJson, saveJson } from '../lib/storage'

const KEY = 'pulsestage.prefs.v2'

export interface Prefs {
  /** Prezentarea de la prima rulare a fost văzută (sau sărită). */
  onboardingDone: boolean
  mapVariant: MapVariant
  /** `zone.id` aleasă manual; null până o alege utilizatorul. */
  locationId: string | null
}

const DEFAULTS: Prefs = { onboardingDone: false, mapVariant: 'vector', locationId: null }

function readPrefs(): Prefs {
  const stored = loadJson<Partial<Prefs>>(KEY, {})
  return {
    onboardingDone: stored.onboardingDone === true,
    mapVariant: stored.mapVariant === 'official' ? 'official' : 'vector',
    locationId: typeof stored.locationId === 'string' ? stored.locationId : null,
  }
}

export interface PrefsResult extends Prefs {
  setOnboardingDone: (value: boolean) => void
  setMapVariant: (value: MapVariant) => void
  setLocationId: (zoneId: string) => void
}

/** Preferințe locale persistente (fără date personale). */
export function usePrefs(): PrefsResult {
  const [prefs, setPrefs] = useState<Prefs>(() => (typeof window === 'undefined' ? DEFAULTS : readPrefs()))

  useEffect(() => {
    saveJson(KEY, prefs)
  }, [prefs])

  const setOnboardingDone = useCallback((value: boolean) => setPrefs((p) => ({ ...p, onboardingDone: value })), [])
  const setMapVariant = useCallback((value: MapVariant) => setPrefs((p) => ({ ...p, mapVariant: value })), [])
  const setLocationId = useCallback((zoneId: string) => setPrefs((p) => ({ ...p, locationId: zoneId })), [])

  return { ...prefs, setOnboardingDone, setMapVariant, setLocationId }
}
