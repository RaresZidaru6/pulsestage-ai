/**
 * Apeluri pentru Web Push: cheia VAPID, abonare și dezabonare pe server. Fiecare apel are timeout.
 * Serverul răspunde 404 când `PUSH_ENABLED` e oprit: asta înseamnă „indisponibil”, nu eroare.
 */
import { API_BASE } from '../api'
import type { PushKeyResponse, PushOkResponse, PushSubscribeBody, PushUnsubscribeResponse } from './types'

const TIMEOUT_MS = 6000

export class PushUnavailableError extends Error {
  constructor() {
    super('Notificările push nu sunt disponibile pe acest server.')
    this.name = 'PushUnavailableError'
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: init.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    })
    if (res.status === 404) throw new PushUnavailableError()
    if (!res.ok) throw new Error(`Serverul a răspuns cu ${res.status}.`)
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

export function fetchVapidKey(): Promise<PushKeyResponse> {
  return call<PushKeyResponse>('/api/push/key')
}

export function saveSubscription(body: PushSubscribeBody): Promise<PushOkResponse> {
  return call<PushOkResponse>('/api/push/subscribe', { method: 'POST', body: JSON.stringify(body) })
}

export function removeSubscription(endpoint: string): Promise<PushUnsubscribeResponse> {
  return call<PushUnsubscribeResponse>('/api/push/subscribe', { method: 'DELETE', body: JSON.stringify({ endpoint }) })
}

/** Cheia VAPID (base64url) → bytes, cerută de `pushManager.subscribe`. Buffer propriu, tip strict. */
export function vapidKeyToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64Url.length / 4) * 4, '=')
  const raw = atob(padded)
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i)
  return out
}
