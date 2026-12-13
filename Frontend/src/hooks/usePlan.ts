import { useCallback, useEffect, useMemo, useState } from 'react'
import { postPlan } from '../lib/api/client'
import { loadJson, saveJson } from '../lib/storage'

const SAVED_KEY = 'pulsestage.program.v1'
const CONSENT_KEY = 'pulsestage.consent.v1'
const CLIENT_KEY = 'pulsestage.client.v1'
/** Întârzierea după ultima modificare, ca să nu trimitem un plan la fiecare atingere. */
const SYNC_DEBOUNCE_MS = 800

/** Identificator local, aleator, fără legătură cu persoana. Nu e trimis decât împreună cu planul (cu acord). */
function newClientId(): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  const bytes = new Uint8Array(16)
  c.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function readClientId(): string {
  const stored = loadJson<unknown>(CLIENT_KEY, null)
  if (typeof stored === 'string' && stored.length >= 8) return stored
  const fresh = newClientId()
  saveJson(CLIENT_KEY, fresh)
  return fresh
}

export interface PlanResult {
  /** Id-urile concertelor salvate în program. */
  savedIds: string[]
  toggleSlot: (slotId: string) => void
  /** Acordul pentru contribuția anonimă la prognoză (implicit fals). */
  consent: boolean
  setConsent: (value: boolean) => void
  clientId: string
}

/**
 * Programul utilizatorului. Planul ajunge la server DOAR cu acord (opt-in),
 * iar eșecul de rețea e ignorat (planul rămâne local).
 */
export function usePlan(zoneId: string | null): PlanResult {
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    const stored = loadJson<unknown>(SAVED_KEY, [])
    return Array.isArray(stored) ? stored.filter((x): x is string => typeof x === 'string') : []
  })
  const [consent, setConsentState] = useState<boolean>(() => loadJson<unknown>(CONSENT_KEY, false) === true)
  const clientId = useMemo(() => readClientId(), [])

  useEffect(() => {
    saveJson(SAVED_KEY, savedIds)
  }, [savedIds])

  useEffect(() => {
    saveJson(CONSENT_KEY, consent)
  }, [consent])

  useEffect(() => {
    if (!consent) return
    const timer = window.setTimeout(() => {
      postPlan({ client_id: clientId, slot_ids: savedIds, zone_id: zoneId }).catch(() => undefined)
    }, SYNC_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [consent, clientId, savedIds, zoneId])

  const toggleSlot = useCallback(
    (slotId: string) => setSavedIds((prev) => (prev.includes(slotId) ? prev.filter((x) => x !== slotId) : [...prev, slotId])),
    [],
  )

  const setConsent = useCallback((value: boolean) => setConsentState(value), [])

  return { savedIds, toggleSlot, consent, setConsent, clientId }
}
