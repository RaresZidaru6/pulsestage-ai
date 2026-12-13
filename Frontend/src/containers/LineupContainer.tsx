import { useMemo } from 'react'
import { LineupView } from '../screens/Lineup/Lineup.view'
import type { Artist } from '../lib/api/types'
import { toLineup } from './mappers'

export interface LineupContainerProps {
  loading: boolean
  artists: ReadonlyArray<Artist>
  stageNames: ReadonlyMap<string, string>
  savedIds: ReadonlyArray<string>
  onToggleSlot: (slotId: string) => void
  /** Primește `stage_id` (un `zone.id`). */
  onShowOnMap: (zoneId: string) => void
}

export function LineupContainer({ loading, artists, stageNames, savedIds, onToggleSlot, onShowOnMap }: LineupContainerProps) {
  const model = useMemo(() => toLineup(artists, savedIds, stageNames), [artists, savedIds, stageNames])
  return (
    <LineupView
      loading={loading}
      slots={model.slots}
      conflicts={model.conflicts}
      onToggleSlot={onToggleSlot}
      onShowOnMap={onShowOnMap}
      initialTab="program"
    />
  )
}
