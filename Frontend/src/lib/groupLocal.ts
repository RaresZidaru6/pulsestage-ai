/**
 * Starea locală a grupului: codul, zona aleasă și un client_id anonim (generat aici, fără legătură cu persoana).
 * Nu se stochează nume, GPS sau alte date personale. Grupul expiră după 12 h, deci și înregistrarea locală.
 */
import { loadJson, saveJson } from './storage'

const GROUP_KEY = 'pulsestage.group.v1'
const CLIENT_KEY = 'pulsestage.groupClient.v1'

export interface LocalGroup {
  code: string
  /** Momentul expirării, ISO (vine de la server). */
  expiresAt: string
  /** Zona aleasă manual; `null` până la prima alegere. */
  zoneId: string | null
}

function newId(): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  const bytes = new Uint8Array(16)
  c.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Identificatorul anonim al acestui dispozitiv în grupuri. */
export function readGroupClientId(): string {
  const stored = loadJson<unknown>(CLIENT_KEY, null)
  if (typeof stored === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(stored)) return stored
  const fresh = newId()
  saveJson(CLIENT_KEY, fresh)
  return fresh
}

const isLocalGroup = (v: unknown): v is LocalGroup => {
  if (typeof v !== 'object' || v === null) return false
  const g = v as Partial<LocalGroup>
  return typeof g.code === 'string' && typeof g.expiresAt === 'string' && (g.zoneId === null || typeof g.zoneId === 'string')
}

/** Grupul local, sau `null` dacă nu există ori a expirat (înregistrarea se șterge). */
export function loadLocalGroup(nowMs: number = Date.now()): LocalGroup | null {
  const stored = loadJson<unknown>(GROUP_KEY, null)
  if (!isLocalGroup(stored)) return null
  const expires = Date.parse(stored.expiresAt)
  if (Number.isNaN(expires) || expires <= nowMs) {
    saveJson(GROUP_KEY, null)
    return null
  }
  return stored
}

export function saveLocalGroup(group: LocalGroup | null): void {
  saveJson(GROUP_KEY, group)
}
