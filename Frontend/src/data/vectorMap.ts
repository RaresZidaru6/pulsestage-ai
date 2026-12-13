/**
 * Geometria hărții vectoriale PulseStage (desenată în cod, fără imagini externe).
 * Sistemul de coordonate = `map_dimensions` din `data/zones.json` (1000 x 800), iar cheile sunt `zone.id`.
 * Fiecare zonă din seed TREBUIE să aibă formă aici (verificat de `missingVectorZones`, vezi `scripts/check-vector-map.ts`).
 */

export const VECTOR_MAP_SIZE = { width: 1000, height: 800 } as const

export interface VectorZoneShape {
  /** `zone.id` din `data/zones.json`. */
  id: string
  /** Contur (path SVG) al zonei. */
  path: string
  /** Centrul zonei (identic cu `coordinates` din seed); pin și capete de rută. */
  center: { x: number; y: number }
  /** Detalii decorative (scenă, mese, cruce medicală), fără funcție de date. */
  detail?: string[]
  /** Unde stă eticheta pin-ului față de cerc (implicit sub). */
  labelAt?: 'top' | 'bottom'
}

export const VECTOR_ZONES: Record<string, VectorZoneShape> = {
  main_stage: {
    id: 'main_stage',
    center: { x: 500, y: 150 },
    labelAt: 'top',
    path: 'M365 245 C352 140 425 82 500 82 C575 82 648 140 635 245 C600 262 400 262 365 245 Z',
    detail: ['M438 96 H562 V122 Q500 134 438 122 Z'],
  },
  techno_tent: {
    id: 'techno_tent',
    center: { x: 820, y: 360 },
    path: 'M738 330 L790 283 H850 L902 330 V392 L850 440 H790 L738 392 Z',
    detail: ['M820 283 V360 M738 330 L820 360 L902 330 M790 440 L820 360 L850 440'],
  },
  chill_garden: {
    id: 'chill_garden',
    center: { x: 180, y: 420 },
    path: 'M92 410 C90 345 160 326 218 350 C280 374 288 432 246 478 C200 524 108 504 94 442 Z',
    detail: ['M140 400 q16 -16 32 0', 'M190 450 q16 -16 32 0', 'M150 465 q12 -12 24 0'],
  },
  food_court_nord: {
    id: 'food_court_nord',
    center: { x: 320, y: 240 },
    path: 'M255 195 H385 A14 14 0 0 1 399 209 V271 A14 14 0 0 1 385 285 H255 A14 14 0 0 1 241 271 V209 A14 14 0 0 1 255 195 Z',
    detail: ['M268 212 h28 v14 h-28 Z', 'M306 212 h28 v14 h-28 Z', 'M344 212 h28 v14 h-28 Z'],
  },
  bar_central: {
    id: 'bar_central',
    center: { x: 510, y: 460 },
    path: 'M440 460 A70 52 0 1 0 580 460 A70 52 0 1 0 440 460 Z',
    detail: ['M470 460 A40 28 0 1 0 550 460 A40 28 0 1 0 470 460 Z'],
  },
  medical_point: {
    id: 'medical_point',
    center: { x: 650, y: 650 },
    path: 'M614 600 H686 A14 14 0 0 1 700 614 V686 A14 14 0 0 1 686 700 H614 A14 14 0 0 1 600 686 V614 A14 14 0 0 1 614 600 Z',
    detail: ['M650 625 V675 M625 650 H675'],
  },
  food_court_sud: {
    id: 'food_court_sud',
    center: { x: 330, y: 560 },
    path: 'M275 530 H385 A14 14 0 0 1 399 544 V576 A14 14 0 0 1 385 590 H275 A14 14 0 0 1 261 576 V544 A14 14 0 0 1 275 530 Z',
    detail: ['M276 544 h28 v14 h-28 Z', 'M314 544 h28 v14 h-28 Z', 'M352 544 h28 v14 h-28 Z'],
  },
  gate_main: {
    id: 'gate_main',
    center: { x: 650, y: 720 },
    path: 'M616 706 H684 A8 8 0 0 1 692 714 V726 A8 8 0 0 1 684 734 H616 A8 8 0 0 1 608 726 V714 A8 8 0 0 1 616 706 Z',
    detail: ['M622 728 V712 Q650 698 678 712 V728'],
  },
}

/** Căile dintre zone (graful pietonal desenat); aceeași formă ca graful din backend (perechi de `zone.id`). */
export const VECTOR_LINKS: ReadonlyArray<readonly [string, string]> = [
  ['main_stage', 'bar_central'],
  ['main_stage', 'food_court_nord'],
  ['main_stage', 'gate_main'],
  ['main_stage', 'techno_tent'],
  ['techno_tent', 'bar_central'],
  ['techno_tent', 'medical_point'],
  ['chill_garden', 'bar_central'],
  ['chill_garden', 'food_court_nord'],
  ['food_court_nord', 'food_court_sud'],
  ['bar_central', 'food_court_sud'],
  ['bar_central', 'gate_main'],
  ['bar_central', 'medical_point'],
  ['medical_point', 'gate_main'],
]

/** Contur decorativ al terenului și intrarea (doar desen, nu zone de date). */
export const VECTOR_GROUNDS = {
  outline: 'M60 70 Q60 40 100 40 H900 Q940 40 940 80 V720 Q940 760 900 760 H100 Q60 760 60 720 Z',
  entrance: { x: 500, y: 760, label: 'Intrare' },
} as const

const centerOf = (id: string): { x: number; y: number } | null => VECTOR_ZONES[id]?.center ?? null

/** Cale curbată între centrele a două zone (aceeași curbă pentru cărări și pentru rută). */
export function linkPath(a: string, b: string, from?: { x: number; y: number }, to?: { x: number; y: number }): string {
  const p = centerOf(a) ?? from
  const q = centerOf(b) ?? to
  if (!p || !q) return ''
  const mx = (p.x + q.x) / 2
  const my = (p.y + q.y) / 2
  const dx = q.x - p.x
  const dy = q.y - p.y
  // curbură mică, perpendiculară, mereu în același sens pentru aceeași pereche
  const flip = a < b ? 1 : -1
  const k = 0.12 * flip
  return `M${p.x} ${p.y} Q${(mx - dy * k).toFixed(1)} ${(my + dx * k).toFixed(1)} ${q.x} ${q.y}`
}

/** Calea unei rute prin mai multe zone (segmente concatenate). Gol dacă < 2 zone cunoscute. */
export function routePath(ids: ReadonlyArray<string>): string {
  const known = ids.filter((id) => VECTOR_ZONES[id])
  if (known.length < 2) return ''
  return known
    .slice(1)
    .map((id, i) => linkPath(known[i], id))
    .map((d, i) => (i === 0 ? d : d.replace(/^M[^Q]*/, '')))
    .join(' ')
}

/** Capetele rutei (pentru săgeată): ultimul segment dă direcția. */
export function routeEnds(ids: ReadonlyArray<string>): { start: { x: number; y: number }; end: { x: number; y: number }; angle: number } | null {
  const known = ids.filter((id) => VECTOR_ZONES[id])
  if (known.length < 2) return null
  const a = VECTOR_ZONES[known[known.length - 2]].center
  const b = VECTOR_ZONES[known[known.length - 1]].center
  return { start: VECTOR_ZONES[known[0]].center, end: b, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }
}

/** `zone.id` din seed fără formă (listă goală = OK). Folosit de testul de geometrie. */
export function missingVectorZones(zoneIds: ReadonlyArray<string>): string[] {
  return zoneIds.filter((id) => !VECTOR_ZONES[id])
}
