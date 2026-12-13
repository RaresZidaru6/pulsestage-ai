import type { ApiErrorKind } from '../../lib/api/client'

export interface QueueFoodZone {
  id: string
  name: string
}

/** Bonul local, deja citit: numărul, poziția și intervalul ETA (minute). */
export interface QueueTicketCardView {
  number: number
  zoneName: string
  status: 'waiting' | 'called'
  position: number
  etaLow: number
  etaHigh: number
  /** Vechimea ultimei citiri, în secunde; `null` dacă nu s-a citit încă. */
  updatedAgoSec: number | null
}

export interface QueueCardProps {
  /** Zonele de mâncare (singurele în care se ia bon). */
  foodZones: ReadonlyArray<QueueFoodZone>
  ticket: QueueTicketCardView | null
  pending: boolean
  error: ApiErrorKind | null
  onTake: (zoneId: string) => void
  onForget: () => void
}
