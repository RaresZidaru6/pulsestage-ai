import { useCallback, useEffect, useState } from 'react'
import { getRoute } from '../lib/api/client'
import type { RouteOut } from '../lib/api/types'
import { tr } from '../i18n'

export interface RouteHook {
  /** Destinația rutei curente (`zone.id`), null dacă nu există rută. */
  to: string | null
  data: RouteOut | null
  fetchedAt: number | null
  show: (toZoneId: string) => void
  clear: () => void
}

/** Ruta publică de la zona curentă la o destinație. Eșecul e raportat o singură dată prin `onError`. */
export function useRoute(fromZone: string | null, onError?: (message: string) => void): RouteHook {
  const [to, setTo] = useState<string | null>(null)
  const [data, setData] = useState<RouteOut | null>(null)
  const [fetchedAt, setFetchedAt] = useState<number | null>(null)

  useEffect(() => {
    if (!fromZone || !to || fromZone === to) {
      setData(null)
      setFetchedAt(null)
      return
    }
    let cancelled = false
    getRoute(fromZone, to)
      .then((next) => {
        if (cancelled) return
        setData(next)
        setFetchedAt(Date.now())
      })
      .catch(() => {
        if (cancelled) return
        setData(null)
        setFetchedAt(null)
        onError?.(tr('error.route'))
      })
    return () => {
      cancelled = true
    }
  }, [fromZone, to, onError])

  const show = useCallback((toZoneId: string) => setTo(toZoneId), [])
  const clear = useCallback(() => setTo(null), [])

  return { to, data, fetchedAt, show, clear }
}
