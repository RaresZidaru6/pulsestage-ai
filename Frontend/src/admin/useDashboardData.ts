import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchClock, fetchOps, AdminAuthError } from './api'
import { useLiveState, type ConnectionState } from '../hooks/useLiveState'
import type { ClockOut, OpsOut } from './types'

/** Reîmprospătare de siguranță (ms), cât timp nu avem stare live. */
const POLL_MS = 10_000
/** Evenimentele SSE sunt grupate: o singură cerere la rafală. */
const EVENT_DEBOUNCE_MS = 300

export interface DashboardData {
  ops: OpsOut | null
  clock: ClockOut | null
  /** Momentul (ms) în care am primit ultimele date operaționale. */
  fetchedAt: number | null
  /** Ceasul de perete, actualizat la o secundă (pentru vechime). */
  now: number
  error: string | null
  connection: ConnectionState
  refresh: () => Promise<void>
  setClock: (clock: ClockOut) => void
}

/** Datele dashboard-ului: stare live (SSE prin useLiveState) + /api/admin/ops, reîmprospătate la evenimente. */
export function useDashboardData(token: string, onAuthLost: () => void): DashboardData {
  const auth = token || undefined
  const [ops, setOps] = useState<OpsOut | null>(null)
  const [clock, setClockState] = useState<ClockOut | null>(null)
  const [fetchedAt, setFetchedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [error, setError] = useState<string | null>(null)
  const debounce = useRef<number | undefined>(undefined)
  const authRef = useRef(onAuthLost)

  useEffect(() => {
    authRef.current = onAuthLost
  }, [onAuthLost])

  const refresh = useCallback(async () => {
    try {
      const [nextOps, nextClock] = await Promise.all([fetchOps(token), fetchClock(token)])
      setOps(nextOps)
      setClockState(nextClock)
      setFetchedAt(Date.now())
      setError(null)
    } catch (err) {
      if (err instanceof AdminAuthError) authRef.current()
      else setError(err instanceof Error ? err.message : 'Datele nu pot fi încărcate.')
    }
  }, [token])

  const refreshRef = useRef(refresh)
  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  const onEvent = useCallback(() => {
    if (debounce.current !== undefined) window.clearTimeout(debounce.current)
    debounce.current = window.setTimeout(() => void refreshRef.current(), EVENT_DEBOUNCE_MS)
  }, [])

  const live = useLiveState({ audience: 'admin', token: auth, onEvent })

  useEffect(() => {
    void refresh()
    const poll = window.setInterval(() => void refreshRef.current(), POLL_MS)
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      window.clearInterval(poll)
      window.clearInterval(tick)
      if (debounce.current !== undefined) window.clearTimeout(debounce.current)
    }
  }, [refresh])

  return { ops, clock, fetchedAt, now, error, connection: live.connection, refresh, setClock: setClockState }
}
