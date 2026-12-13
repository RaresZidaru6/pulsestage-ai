import { useCallback, useEffect, useRef, useState } from 'react'
import { errorKind, getQueueTicket, postQueueTicket, type ApiErrorKind } from '../lib/api/client'
import type { QueueEta } from '../lib/api/types'
import { loadStoredTicket, saveStoredTicket, type StoredTicket } from '../lib/queueLocal'

/** Poziția se reîmprospătează la 15 s cât bonul așteaptă și cardul e vizibil. */
export const TICKET_REFRESH_MS = 15_000

export interface QueueTicketView extends StoredTicket {
  status: 'waiting' | 'called'
  position: number
  eta: QueueEta
  /** Momentul (ms epoch) ultimei citiri a poziției. */
  updatedAt: number | null
}

export interface QueueState {
  ticket: QueueTicketView | null
  pending: boolean
  error: ApiErrorKind | null
  /** Ia un bon la zona de mâncare aleasă. */
  take: (zoneId: string) => Promise<void>
  /** Uită bonul de pe dispozitiv (după ce ai fost servit sau dacă nu mai ai nevoie de el). */
  forget: () => void
  /**
   * Primește payload-ul `queue.called`. Întoarce numărul bonului doar când chemarea e pentru bonul local
   * și e prima dată (`null` altfel), ca toast-ul și vibrația să apară o singură dată.
   */
  onCalled: (data: Readonly<Record<string, unknown>>) => number | null
}

/** Bonul de coadă: starea e locală (sessionStorage), tokenul nu iese din dispozitiv. */
export function useQueueTicket({ active }: { active: boolean }): QueueState {
  const [ticket, setTicket] = useState<QueueTicketView | null>(() => {
    const stored = loadStoredTicket()
    return stored ? { ...stored, status: 'waiting', position: 0, eta: { low_min: 0, high_min: 0 }, updatedAt: null } : null
  })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<ApiErrorKind | null>(null)
  const ticketRef = useRef(ticket)

  useEffect(() => {
    ticketRef.current = ticket
  }, [ticket])

  const refreshStatus = useCallback(async (token: string) => {
    try {
      const data = await getQueueTicket(token)
      if (ticketRef.current?.token !== token) return
      setTicket((prev) =>
        prev && prev.token === token
          ? { ...prev, number: data.number, zoneId: data.zone_id, status: data.status, position: data.position, eta: data.eta_min, updatedAt: Date.now() }
          : prev,
      )
      setError(null)
    } catch (err) {
      const kind = errorKind(err)
      setError(kind)
      // Bonul nu mai există pe server: îl scoatem de pe dispozitiv.
      if (kind === 'notFound') {
        saveStoredTicket(null)
        setTicket(null)
      }
    }
  }, [])

  // Citire la montare și reîmprospătare cât bonul așteaptă (doar când cardul e vizibil).
  const token = ticket?.token ?? null
  const status = ticket?.status ?? null
  useEffect(() => {
    if (!token) return
    void refreshStatus(token)
    if (!active || status !== 'waiting') return
    const timer = window.setInterval(() => void refreshStatus(token), TICKET_REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [token, status, active, refreshStatus])

  const take = useCallback(async (zoneId: string) => {
    setPending(true)
    try {
      const data = await postQueueTicket(zoneId)
      const next: QueueTicketView = {
        token: data.token,
        number: data.number,
        zoneId: data.zone_id,
        status: data.status,
        position: data.position,
        eta: data.eta_min,
        updatedAt: Date.now(),
      }
      saveStoredTicket({ token: next.token, number: next.number, zoneId: next.zoneId })
      setTicket(next)
      setError(null)
    } catch (err) {
      setError(errorKind(err))
    } finally {
      setPending(false)
    }
  }, [])

  const forget = useCallback(() => {
    saveStoredTicket(null)
    setTicket(null)
    setError(null)
  }, [])

  const onCalled = useCallback((data: Readonly<Record<string, unknown>>): number | null => {
    const current = ticketRef.current
    if (!current || current.status === 'called') return null
    // Evenimentul nu conține token: potrivirea se face după zonă și număr.
    if (data.zone_id !== current.zoneId || data.number !== current.number) return null
    setTicket((prev) => (prev && prev.token === current.token ? { ...prev, status: 'called', position: 0, updatedAt: Date.now() } : prev))
    return current.number
  }, [])

  return { ticket, pending, error, take, forget, onCalled }
}
