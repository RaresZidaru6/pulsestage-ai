import { useCallback, useEffect, useRef, useState } from 'react'
import { request, StaffApiError } from './api'
import { deleteQueue, listQueue, putQueue } from './queue'
import { flushQueue } from './sync'
import { newClientId } from './ids'
import type { QueueItem, QueueKind } from './types'

const RETRY_MS = 20_000

export interface SubmitResult<T> {
  /** `true` când cererea a intrat în coadă (fără rețea sau în urma unor elemente blocate). */
  queued: boolean
  reply: T | null
}

export interface OfflineQueue {
  items: QueueItem[]
  /** Elemente care așteaptă trimiterea (fără cele respinse). */
  pending: number
  rejected: number
  syncing: boolean
  serverReachable: boolean
  /** Trimite direct dacă nu există nimic în coadă; altfel pune în coadă și sincronizează în ordine. */
  submit: <T>(kind: QueueKind, path: string, body: Record<string, unknown>, label: string, ref?: string) => Promise<SubmitResult<T>>
  sync: () => Promise<void>
  dismiss: (id: string) => Promise<void>
}

export function useOfflineQueue(token: string | null, onExpired: () => void): OfflineQueue {
  const [items, setItems] = useState<QueueItem[]>([])
  const [syncing, setSyncing] = useState(false)
  const [serverReachable, setServerReachable] = useState(true)
  const tokenRef = useRef(token)
  const expiredRef = useRef(onExpired)
  const itemsRef = useRef<QueueItem[]>([])

  useEffect(() => {
    tokenRef.current = token
    expiredRef.current = onExpired
  }, [token, onExpired])

  const refresh = useCallback(async () => {
    const next = await listQueue()
    itemsRef.current = next
    setItems(next)
  }, [])

  const sync = useCallback(async () => {
    setSyncing(true)
    try {
      const r = await flushQueue(tokenRef.current)
      setServerReachable(r.serverReachable)
      if (r.expired) expiredRef.current()
    } finally {
      await refresh()
      setSyncing(false)
    }
  }, [refresh])

  const submit = useCallback(
    async <T,>(kind: QueueKind, path: string, body: Record<string, unknown>, label: string, ref?: string): Promise<SubmitResult<T>> => {
      const payload = { ...body, client_id: newClientId() }
      const queueItem = (): QueueItem => ({
        id: String(payload.client_id),
        kind,
        path,
        body: payload,
        label,
        ref,
        createdAt: Date.now(),
      })
      const hasPending = itemsRef.current.some((i) => !i.rejected)
      if (!hasPending) {
        try {
          const reply = await request<T>(path, { method: 'POST', body: payload, token: tokenRef.current })
          setServerReachable(true)
          return { queued: false, reply }
        } catch (err) {
          if (!(err instanceof StaffApiError)) throw err
          if (err.status === 401) {
            expiredRef.current()
            throw err
          }
          if (err.status !== 0) throw err
          setServerReachable(false)
        }
      }
      await putQueue(queueItem())
      await refresh()
      void sync()
      return { queued: true, reply: null }
    },
    [refresh, sync],
  )

  const dismiss = useCallback(
    async (id: string) => {
      await deleteQueue(id)
      await refresh()
    },
    [refresh],
  )

  useEffect(() => {
    void refresh()
    void sync()
    const onOnline = () => void sync()
    const onOffline = () => setServerReachable(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    const timer = window.setInterval(() => {
      if (itemsRef.current.some((i) => !i.rejected)) void sync()
    }, RETRY_MS)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.clearInterval(timer)
    }
  }, [refresh, sync])

  return {
    items,
    pending: items.filter((i) => !i.rejected).length,
    rejected: items.filter((i) => i.rejected).length,
    syncing,
    serverReachable,
    submit,
    sync,
    dismiss,
  }
}
