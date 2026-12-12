import type { LineupSlotView } from './Lineup.types'

const toMin = (t: string): number => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

/** Minute de la începutul zilei de festival; orele de după miezul nopții (< 06:00) vin după cele de seară. */
const dayMin = (t: string): number => {
  const v = toMin(t)
  return v < 360 ? v + 1440 : v
}

const fmt = (min: number): string => {
  const v = ((min % 1440) + 1440) % 1440
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
}

/** Ora + întârziere, ex. („22:00”, 15) → „22:15”. */
export function shiftTime(time: string, delayMinutes: number): string {
  return fmt(toMin(time) + delayMinutes)
}

export type TimelineEntry =
  | { kind: 'set'; slot: LineupSlotView; start: string; end: string }
  | { kind: 'break'; minutes: number; from: string; to: string }

/** „Traseul tău”: concertele salvate (fără cele anulate), ordonate, cu pauzele dintre ele marcate. */
export function buildTimeline(slots: ReadonlyArray<LineupSlotView>): TimelineEntry[] {
  const mine = slots
    .filter((s) => s.saved && s.status !== 'cancelled')
    .map((slot) => ({ slot, a: dayMin(slot.startTime) + slot.delayMinutes, b: dayMin(slot.endTime) + (dayMin(slot.endTime) <= dayMin(slot.startTime) ? 1440 : 0) + slot.delayMinutes }))
    .sort((x, y) => x.a - y.a)
  const out: TimelineEntry[] = []
  mine.forEach((item, i) => {
    const prev = mine[i - 1]
    if (prev && item.a - prev.b > 0) out.push({ kind: 'break', minutes: item.a - prev.b, from: fmt(prev.b), to: fmt(item.a) })
    out.push({ kind: 'set', slot: item.slot, start: fmt(item.a), end: fmt(item.b) })
  })
  return out
}
