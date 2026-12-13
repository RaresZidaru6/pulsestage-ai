/**
 * Insigna Explorer: reguli LOCALE, fără nicio cerere de rețea.
 *
 * Regula: când aplicația recomandă o zonă (alocarea rapidă), iar utilizatorul alege acea zonă
 * („Arată ruta”) în cel mult 15 minute, câștigă un progres. Trei niveluri: 1, 3 și 6 alegeri.
 * Starea e doar un contor și o recomandare în așteptare, păstrate în localStorage.
 */
import type { MessageKey } from '../i18n/ro'

/** Fereastra în care alegerea recomandării mai contează. */
export const CHOICE_WINDOW_MS = 15 * 60_000

export const BADGE_STORAGE_KEY = 'pulsestage.explorer.v1'

export interface PendingRecommendation {
  zoneId: string
  /** Momentul recomandării (epoch ms). */
  at: number
}

export interface ExplorerState {
  /** Câte recomandări au fost alese la timp. */
  choices: number
  pending: PendingRecommendation | null
}

export const EMPTY_STATE: ExplorerState = { choices: 0, pending: null }

export interface BadgeLevel {
  /** 1–3. */
  level: 1 | 2 | 3
  /** Alegeri necesare pentru nivel. */
  min: number
  nameKey: MessageKey
}

export const BADGE_LEVELS: ReadonlyArray<BadgeLevel> = [
  { level: 1, min: 1, nameKey: 'badge.level1' },
  { level: 2, min: 3, nameKey: 'badge.level2' },
  { level: 3, min: 6, nameKey: 'badge.level3' },
]

/** Recomandarea nouă înlocuiește una în așteptare și îi repornește fereastra. */
export function recordRecommendation(state: ExplorerState, zoneId: string, at: number): ExplorerState {
  return { ...state, pending: { zoneId, at } }
}

/**
 * Alegerea unei zone. Contează doar dacă e zona recomandată și în fereastra de 15 min.
 * O recomandare expirată sau alegerea altei zone nu schimbă progresul.
 */
export function recordChoice(state: ExplorerState, zoneId: string, at: number): ExplorerState {
  const pending = state.pending
  if (!pending) return state
  const elapsed = at - pending.at
  if (elapsed < 0 || elapsed > CHOICE_WINDOW_MS) return { ...state, pending: null }
  if (pending.zoneId !== zoneId) return state
  return { choices: state.choices + 1, pending: null }
}

/** Nivelul curent: 0 fără insignă, 1–3 după numărul de alegeri. */
export function levelOf(choices: number): 0 | 1 | 2 | 3 {
  let level: 0 | 1 | 2 | 3 = 0
  for (const entry of BADGE_LEVELS) {
    if (choices >= entry.min) level = entry.level
  }
  return level
}

/** Nivelul următor, sau null când s-a atins nivelul maxim. */
export function nextLevel(choices: number): BadgeLevel | null {
  return BADGE_LEVELS.find((entry) => entry.min > choices) ?? null
}

/** Citire tolerantă: valorile stricate din localStorage revin la starea goală. */
export function parseState(raw: unknown): ExplorerState {
  if (typeof raw !== 'object' || raw === null) return EMPTY_STATE
  const data = raw as Record<string, unknown>
  const choices = typeof data.choices === 'number' && Number.isInteger(data.choices) && data.choices >= 0 ? data.choices : 0
  const p = data.pending as Record<string, unknown> | null | undefined
  const pending =
    typeof p === 'object' && p !== null && typeof p.zoneId === 'string' && typeof p.at === 'number' && Number.isFinite(p.at)
      ? { zoneId: p.zoneId, at: p.at }
      : null
  return { choices, pending }
}
