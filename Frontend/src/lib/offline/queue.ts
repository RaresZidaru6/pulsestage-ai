/**
 * Coada pentru cererile de ajutor și planuri făcute fără semnal. Trimiterea e IDEMPOTENTĂ pe client:
 *  - fiecare cerere de ajutor are un `X-Client-Request-Id` unic, generat o singură dată;
 *  - planul are o singură intrare per client (noua versiune o înlocuiește pe cea veche);
 *  - intrarea se șterge DOAR după răspuns 2xx (sau 4xx definitiv) și expiră după TTL.
 * Serverul nu deduplică (nu există cheie de idempotență pe backend); un răspuns pierdut după procesare
 * poate duce, rar, la o retrimitere. Datele din coadă sunt sensibile: retenție scurtă, fără alte câmpuri.
 */
import { API_BASE } from '../api'
import type { HelpRequestBody, PlanIn } from '../api/types'
import { idbDelete, idbGet, idbGetAll, idbPut, STORE_QUEUE } from './idb'

/** Cererile mai vechi de atât se șterg (nu are sens să sosească ore mai târziu). */
export const QUEUE_TTL_MS = 6 * 60 * 60 * 1000
const SEND_TIMEOUT_MS = 6000

export type HelpKindWire = HelpRequestBody['kind']

export interface HelpQueueItem {
  id: string
  kind: 'help'
  path: '/api/help'
  body: HelpRequestBody
  createdAt: number
  updatedAt: number
}

export interface PlanQueueItem {
  id: string
  kind: 'plan'
  path: '/api/plans'
  body: PlanIn
  createdAt: number
  updatedAt: number
}

export type QueueItem = HelpQueueItem | PlanQueueItem

/** Identificator aleator, fără legătură cu persoana. */
export function newRequestId(): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  const bytes = new Uint8Array(16)
  c.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

const planId = (clientId: string): string => `plan:${clientId}`

/** Pune o cerere de ajutor în coadă. Întoarce id-ul (și antetul de idempotență). */
export function enqueueHelp(body: HelpRequestBody): string {
  const now = Date.now()
  const item: HelpQueueItem = { id: newRequestId(), kind: 'help', path: '/api/help', body, createdAt: now, updatedAt: now }
  void idbPut(STORE_QUEUE, item).catch(() => undefined)
  return item.id
}

/** Un singur plan în coadă per client: cel nou îl înlocuiește. */
export function enqueuePlan(body: PlanIn): void {
  const now = Date.now()
  const item: PlanQueueItem = { id: planId(body.client_id), kind: 'plan', path: '/api/plans', body, createdAt: now, updatedAt: now }
  void idbPut(STORE_QUEUE, item).catch(() => undefined)
}

/** Planul nu mai are acord: scoatem din coadă tot ce i-ar fi trimis. */
export function dropPlan(clientId: string): void {
  void idbDelete(STORE_QUEUE, planId(clientId)).catch(() => undefined)
}

export async function listPending(now: number = Date.now()): Promise<QueueItem[]> {
  const all = await idbGetAll<QueueItem>(STORE_QUEUE)
  const fresh: QueueItem[] = []
  for (const item of all) {
    if (now - item.createdAt > QUEUE_TTL_MS) {
      await idbDelete(STORE_QUEUE, item.id).catch(() => undefined)
    } else {
      fresh.push(item)
    }
  }
  return fresh.sort((a, b) => a.createdAt - b.createdAt)
}

/** Șterge intrarea după trimitere, doar dacă nu a fost între timp înlocuită (plan nou). */
async function settle(item: QueueItem): Promise<void> {
  const current = await idbGet<QueueItem>(STORE_QUEUE, item.id)
  if (current && current.updatedAt === item.updatedAt) await idbDelete(STORE_QUEUE, item.id)
}

async function send(item: QueueItem): Promise<'done' | 'retry'> {
  try {
    const res = await fetch(`${API_BASE}${item.path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Client-Request-Id': item.id },
      body: JSON.stringify(item.body),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    })
    if (res.ok) return 'done'
    // Eroare de validare definitivă: nu are sens să reîncercăm la infinit.
    if (res.status >= 400 && res.status < 500 && res.status !== 429) return 'done'
    return 'retry'
  } catch {
    return 'retry'
  }
}

let flushing: Promise<number> | null = null

/**
 * Trimite tot ce e în coadă, în ordinea sosirii. Se oprește la prima eroare de rețea/server.
 * Întoarce numărul de cereri de ajutor livrate (pentru mesajul din UI).
 */
export function flushQueue(): Promise<number> {
  if (flushing) return flushing
  flushing = (async () => {
    let helpSent = 0
    try {
      const items = await listPending()
      for (const item of items) {
        const outcome = await send(item)
        if (outcome === 'retry') break
        await settle(item)
        if (item.kind === 'help') helpSent += 1
      }
    } catch {
      // IndexedDB indisponibil: nimic de trimis din coadă.
    } finally {
      flushing = null
    }
    return helpSent
  })()
  return flushing
}
