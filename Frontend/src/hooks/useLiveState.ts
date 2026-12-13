import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchStateRaw, toLiveState, type LiveState } from '../lib/api'
import type { StateResponse, StreamAudience, StreamEvent } from '../lib/api/types'
import { createRealtime, type ConnectionState } from '../lib/realtime'

export type { ConnectionState }

export interface UseLiveStateOptions {
  audience: StreamAudience
  token?: string
  /** Apelat pentru fiecare eveniment primit prin SSE (callback-ul poate fi nestabil). */
  onEvent?: (event: StreamEvent) => void
}

export interface LiveStateResult {
  /** Ultima stare cunoscuta; `null` pana la primul raspuns. */
  state: LiveState | null
  /** Starea brută (contractele API), pentru containere; `null` până la primul răspuns. */
  raw: StateResponse | null
  connection: ConnectionState
  /** Momentul (ms epoch) ultimei sincronizari reusite, `null` daca nu a reusit niciuna. */
  lastUpdated: number | null
  /** Resincronizare manuală (ex. butonul „Reîncearcă”); erorile rămân tăcute. */
  refresh: () => void
}

const REFRESH_DEBOUNCE_MS = 250
/** Plasa de siguranta cat timp suntem Live: starea se resincronizeaza si fara evenimente. */
const SAFETY_REFRESH_MS = 10_000

export function useLiveState({ audience, token, onEvent }: UseLiveStateOptions): LiveStateResult {
  const [raw, setRaw] = useState<StateResponse | null>(null)
  const state = useMemo(() => (raw ? toLiveState(raw) : null), [raw])
  const [connection, setConnection] = useState<ConnectionState>('reconnecting')
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)
  const onEventRef = useRef(onEvent)

  useEffect(() => {
    onEventRef.current = onEvent
  }, [onEvent])

  const refresh = useCallback(async (): Promise<StateResponse> => {
    const next = await fetchStateRaw({ audience, token })
    setRaw(next)
    setLastUpdated(Date.now())
    return next
  }, [audience, token])

  useEffect(() => {
    let debounce: number | undefined
    let safety: number | undefined
    let live = false

    const scheduleRefresh = () => {
      if (debounce !== undefined) window.clearTimeout(debounce)
      debounce = window.setTimeout(() => void refresh().catch(() => undefined), REFRESH_DEBOUNCE_MS)
    }

    const rt = createRealtime({
      audience,
      token,
      poll: async () => {
        await refresh()
      },
      onStatus: (status) => {
        setConnection(status)
        live = status === 'live'
      },
      onEvent: (event) => {
        onEventRef.current?.(event)
        if (event.type !== 'help.created') scheduleRefresh()
      },
    })
    safety = window.setInterval(() => {
      if (live) void refresh().catch(() => undefined)
    }, SAFETY_REFRESH_MS)

    // Stare initiala imediat, fara sa asteptam deschiderea SSE.
    const initial = window.setTimeout(() => void refresh().catch(() => undefined), 0)

    return () => {
      window.clearTimeout(initial)
      rt.close()
      if (debounce !== undefined) window.clearTimeout(debounce)
      if (safety !== undefined) window.clearInterval(safety)
    }
  }, [audience, token, refresh])

  const manualRefresh = useCallback(() => {
    void refresh().catch(() => undefined)
  }, [refresh])

  return { state, raw, connection, lastUpdated, refresh: manualRefresh }
}
