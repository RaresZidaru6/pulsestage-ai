/**
 * Asistent local, determinist, pentru momentele fără semnal. Răspunde DOAR din ultima stare salvată
 * (zone, program). Nu inventează cifre: spune când datele nu sunt disponibile.
 * Textele se iau din limba curentă (`tr`), deci răspunsurile sunt în engleză când interfața e în engleză.
 */
import type { ZoneSnapshot } from '../../screens/common.types'
import type { Artist } from '../api/types'
import { tr } from '../../i18n'

export interface LocalAnswer {
  text: string
  highlightZone: string | null
}

/** Prefixul din fiecare răspuns local, în limba curentă: utilizatorul știe sursa. */
export const localPrefix = (): string => tr('offline.prefix')

const norm = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const has = (text: string, words: ReadonlyArray<string>): boolean => words.some((w) => text.includes(w))

export interface LocalContext {
  zones: ReadonlyArray<ZoneSnapshot>
  artists: ReadonlyArray<Artist>
  /** Ora festivalului din ultima prognoză (HH:MM), null dacă nu se cunoaște. */
  clock: string | null
  /** Vechimea datelor, în minute. */
  ageMin: number | null
}

function freeZonesReply(ctx: LocalContext): LocalAnswer {
  const open = ctx.zones.filter((z) => z.level !== 'closed').sort((a, b) => a.nowPct - b.nowPct).slice(0, 3)
  if (open.length === 0) return { text: `${localPrefix()} ${tr('offline.noZones')}`, highlightZone: null }
  const list = open.map((z) => `${z.name} ${tr('offline.occupancy', { pct: Math.round(z.nowPct) })}`).join(', ')
  return { text: `${localPrefix()} ${tr('offline.freeZones', { list })}`, highlightZone: open[0]?.id ?? null }
}

function scheduleReply(ctx: LocalContext): LocalAnswer {
  if (ctx.artists.length === 0) return { text: `${localPrefix()} ${tr('offline.noSchedule')}`, highlightZone: null }
  const upcoming = ctx.artists
    .filter((a) => ctx.clock === null || a.start_time >= ctx.clock)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
    .slice(0, 3)
  if (upcoming.length === 0) return { text: `${localPrefix()} ${tr('offline.noMore')}`, highlightZone: null }
  const list = upcoming.map((a) => `${a.start_time} ${a.name}${a.stage_name ? ` (${a.stage_name})` : ''}`).join('; ')
  return { text: `${localPrefix()} ${tr('offline.upcoming', { list })}`, highlightZone: null }
}

function medicalReply(ctx: LocalContext): LocalAnswer {
  const point = ctx.zones.find((z) => norm(z.name).includes('medical'))
  if (!point) return { text: `${localPrefix()} ${tr('offline.findInfo')}`, highlightZone: null }
  return { text: `${localPrefix()} ${tr('offline.medical', { zone: point.name })}`, highlightZone: point.id }
}

/** Răspunsul local la un mesaj. Întotdeauna începe cu prefixul local, ca utilizatorul să știe sursa. */
export function answerOffline(message: string, ctx: LocalContext): LocalAnswer {
  const text = norm(message)
  if (has(text, ['medic', 'rau', 'urgent', 'ajutor', 'medical', 'help', 'hurt', 'emergency'])) return medicalReply(ctx)
  if (has(text, ['program', 'urmeaz', 'concert', 'trupa', 'scena', 'artist', 'schedule', 'next', 'show', 'band', 'stage', 'lineup'])) return scheduleReply(ctx)
  if (has(text, ['libe', 'coada', 'aglomer', 'bere', 'bar', 'mancare', 'food', 'unde', 'zona', 'free', 'queue', 'crowd', 'beer', 'where', 'zone'])) return freeZonesReply(ctx)
  const age = ctx.ageMin === null ? '' : ` ${tr('offline.age', { min: Math.max(0, Math.round(ctx.ageMin)) })}`
  return { text: `${localPrefix()} ${tr('offline.help')}${age}`, highlightZone: null }
}
