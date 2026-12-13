import { useCallback, useRef, useState } from 'react'
import { ApiError, postAllocate } from '../lib/api/client'
import type { AllocationNeed, AllocationOut } from '../lib/api/types'
import { tr } from '../i18n'

/** Acțiunile rapide din ecranul „Acum”. */
export type QuickKind = 'food' | 'drinks' | 'toilets' | 'quiet'

const NEED: Record<QuickKind, AllocationNeed> = {
  food: 'food',
  drinks: 'drink',
  toilets: 'toilets',
  quiet: 'quiet',
}

export interface AllocationResult {
  kind: QuickKind
  data: AllocationOut
}

export interface AllocationHook {
  pending: QuickKind | null
  result: AllocationResult | null
  /** Mesaj de eroare în limba curentă, pentru UI. */
  error: string | null
  allocate: (kind: QuickKind) => Promise<void>
  dismiss: () => void
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 404) return tr('error.noZone')
  return tr('error.allocFailed')
}

/**
 * Alocare pe capacitate pentru o acțiune rapidă. Cererea mai veche e ignorată
 * dacă utilizatorul apasă altă acțiune între timp.
 */
export function useAllocation(fromZone: string | null, clientId: string): AllocationHook {
  const [pending, setPending] = useState<QuickKind | null>(null)
  const [result, setResult] = useState<AllocationResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const seq = useRef(0)

  const allocate = useCallback(
    async (kind: QuickKind) => {
      const current = ++seq.current
      setPending(kind)
      setError(null)
      try {
        const data = await postAllocate({ need: NEED[kind], from_zone: fromZone, client_id: clientId })
        if (current === seq.current) setResult({ kind, data })
      } catch (err) {
        if (current === seq.current) {
          setResult(null)
          setError(errorMessage(err))
        }
      } finally {
        if (current === seq.current) setPending(null)
      }
    },
    [fromZone, clientId],
  )

  const dismiss = useCallback(() => {
    seq.current++
    setResult(null)
    setError(null)
    setPending(null)
  }, [])

  return { pending, result, error, allocate, dismiss }
}
