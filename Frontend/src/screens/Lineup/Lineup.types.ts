export type SlotStatus = 'on_time' | 'delayed_15m' | 'delayed_30m' | 'cancelled'

/** Aglomerația estimată pe scenă la ora concertului (cu interval și vechime). */
export interface SlotCrowdHint {
  pct: number
  low: number
  high: number
  updatedAgoSec: number
}

export interface LineupSlotView {
  id: string
  artist: string
  genre: string
  stageId: string
  stageName: string
  /** Ora contractată, „22:00”–„00:00” (întârzierea se arată separat). */
  startTime: string
  endTime: string
  status: SlotStatus
  delayMinutes: number
  isHeadliner: boolean
  saved: boolean
  /** Se suprapune cu alt concert salvat. */
  conflict: boolean
  crowd?: SlotCrowdHint
}

export interface LineupConflictView {
  id: string
  aArtist: string
  aRange: string
  bArtist: string
  bRange: string
}

export interface LineupScreenProps {
  loading: boolean
  slots: ReadonlyArray<LineupSlotView>
  conflicts: ReadonlyArray<LineupConflictView>
  onToggleSlot: (slotId: string) => void
  onShowOnMap: (stageId: string) => void
  /** Tab-ul inițial: „Program” sau „Traseul tău”. */
  initialTab?: 'program' | 'route'
}
