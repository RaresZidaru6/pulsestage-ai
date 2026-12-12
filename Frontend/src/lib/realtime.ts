import { API_BASE } from './api'
import { STREAM_EVENT_TYPES, type StreamAudience, type StreamEvent, type StreamEventType } from './api/types'

export type ConnectionState = 'live' | 'reconnecting' | 'polling' | 'offline'

export interface RealtimeOptions {
  audience: StreamAudience
  /** Token admin (EventSource nu poate trimite antete, deci merge in query). */
  token?: string
  onEvent: (event: StreamEvent) => void
  onStatus: (status: ConnectionState) => void
  /** Apelat la fiecare ciclu de polling; arunca la eroare. Si dupa (re)conectarea SSE, pentru resincronizare. */
  poll: () => Promise<void>
}

export interface Realtime {
  close: () => void
}

const BACKOFF_START_MS = 1000
const BACKOFF_MAX_MS = 30_000
const FAILURES_BEFORE_POLLING = 3
const POLL_INTERVAL_MS = 3500
/** Heartbeat-urile sunt comentarii SSE, invizibile in JS: fara evenimente si fara `open` > 45 s => reconectare. */
const WATCHDOG_MS = 45_000

const idNumber = (id: string): number => {
  const m = /(\d+)\s*$/.exec(id)
  return m ? Number(m[1]) : 0
}

export function streamUrl(audience: StreamAudience, token?: string, lastEventId = 0): string {
  const params = new URLSearchParams()
  if (audience === 'admin' && token) params.set('token', token)
  if (lastEventId > 0) params.set('last_event_id', String(lastEventId))
  const query = params.toString()
  const path = audience === 'admin' ? '/api/admin/stream' : '/api/stream'
  return `${API_BASE}${path}${query ? `?${query}` : ''}`
}

function parseEvent(raw: string): StreamEvent | null {
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const v = value as Partial<StreamEvent>
    if (typeof v.id !== 'string' || typeof v.type !== 'string') return null
    return { id: v.id, type: v.type, audience: v.audience ?? 'public', at: v.at ?? '', data: v.data ?? {} }
  } catch {
    return null
  }
}

/**
 * SSE cu backoff exponential (1 -> 30 s). Dupa 3 esecuri consecutive trece pe polling (3,5 s),
 * dar continua sa incerce SSE in fundal si revine automat cand serverul raspunde.
 */
export function createRealtime(options: RealtimeOptions): Realtime {
  const { audience, token, onEvent, onStatus, poll } = options
  let closed = false
  let source: EventSource | null = null
  let failures = 0
  let delay = BACKOFF_START_MS
  let lastId = 0
  let polling = false
  let status: ConnectionState | null = null
  let reconnectTimer: number | undefined
  let pollTimer: number | undefined
  let watchdog: number | undefined

  const setStatus = (next: ConnectionState) => {
    if (closed || status === next) return
    status = next
    onStatus(next)
  }

  const clearWatchdog = () => {
    if (watchdog !== undefined) window.clearTimeout(watchdog)
    watchdog = undefined
  }

  const disconnect = () => {
    clearWatchdog()
    if (source) {
      source.onopen = null
      source.onerror = null
      source.close()
      source = null
    }
  }

  const runPoll = async () => {
    try {
      await poll()
      if (polling) setStatus('polling')
    } catch {
      if (polling) setStatus('offline')
    }
  }

  const pollLoop = () => {
    if (closed || !polling) return
    void runPoll().finally(() => {
      if (closed || !polling) return
      pollTimer = window.setTimeout(pollLoop, POLL_INTERVAL_MS)
    })
  }

  const startPolling = () => {
    if (polling) return
    polling = true
    pollLoop()
  }

  const stopPolling = () => {
    polling = false
    if (pollTimer !== undefined) window.clearTimeout(pollTimer)
    pollTimer = undefined
  }

  const scheduleReconnect = () => {
    if (closed) return
    reconnectTimer = window.setTimeout(connect, delay)
    delay = Math.min(delay * 2, BACKOFF_MAX_MS)
  }

  const fail = () => {
    disconnect()
    if (closed) return
    failures += 1
    if (failures >= FAILURES_BEFORE_POLLING) startPolling()
    else setStatus('reconnecting')
    scheduleReconnect()
  }

  const armWatchdog = (opened: boolean) => {
    clearWatchdog()
    watchdog = window.setTimeout(() => {
      if (closed) return
      if (!opened) {
        fail() // conexiunea nu s-a deschis deloc
        return
      }
      disconnect() // deschisa, dar muta: reconectare linistita
      connect()
    }, WATCHDOG_MS)
  }

  function connect() {
    if (closed) return
    disconnect()
    if (typeof EventSource === 'undefined') {
      failures = FAILURES_BEFORE_POLLING
      startPolling()
      return
    }
    let opened = false
    const es = new EventSource(streamUrl(audience, token, lastId))
    source = es
    armWatchdog(false)

    es.onopen = () => {
      opened = true
      failures = 0
      delay = BACKOFF_START_MS
      stopPolling()
      setStatus('live')
      armWatchdog(true)
      void poll().catch(() => undefined) // resincronizare dupa (re)conectare
    }
    es.onerror = () => {
      if (source === es) fail()
    }

    const handler = (message: Event) => {
      if (!(message instanceof MessageEvent) || typeof message.data !== 'string') return
      const event = parseEvent(message.data)
      armWatchdog(opened)
      if (!event) return
      const n = idNumber(event.id)
      if (n > 0 && n <= lastId) return // duplicat dupa reluare
      if (n > lastId) lastId = n
      onEvent(event)
    }
    for (const type of STREAM_EVENT_TYPES satisfies readonly StreamEventType[]) es.addEventListener(type, handler)
  }

  connect()

  return {
    close: () => {
      closed = true
      disconnect()
      stopPolling()
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer)
    },
  }
}
