import { useMemo } from 'react'
import type { GroupState } from '../hooks/useGroup'
import { GroupView } from '../screens/Group/Group.view'
import type { GroupZoneOption } from '../screens/Group/Group.types'
import type { ZoneSnapshot } from '../screens/common.types'

export interface GroupContainerProps {
  open: boolean
  onClose: () => void
  group: GroupState
  zones: ReadonlyArray<ZoneSnapshot>
}

/** Sheet-ul „Grupul meu”: din starea grupului și zonele festivalului, props-urile view-ului. */
export function GroupContainer({ open, onClose, group, zones }: GroupContainerProps) {
  const options = useMemo<GroupZoneOption[]>(() => zones.map((z) => ({ id: z.id, name: z.name })), [zones])
  const remote = group.group
  const zoneCounts = useMemo<Record<string, number>>(
    () => Object.fromEntries((remote?.zones ?? []).map((z) => [z.zone_id, z.members])),
    [remote],
  )
  const meeting = remote?.meeting_point ? { name: remote.meeting_point.name, minutes: remote.meeting_point.total_minutes } : null

  return (
    <GroupView
      open={open}
      onClose={onClose}
      code={group.local?.code ?? null}
      zoneId={group.local?.zoneId ?? null}
      zones={options}
      memberCount={remote?.member_count ?? null}
      zoneCounts={zoneCounts}
      meeting={meeting}
      pending={group.pending}
      error={group.error}
      onCreate={() => void group.createGroup()}
      onJoin={(code) => void group.joinGroup(code)}
      onChooseZone={(zoneId) => void group.chooseZone(zoneId)}
      onLeave={group.leaveGroup}
    />
  )
}
