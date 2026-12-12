import type { ReactNode } from 'react'
import type { AlertItem, ConnectionInfo, ZoneOption } from './common.types'

export type AppTab = 'now' | 'chat' | 'map' | 'lineup'

export interface AppShellProps {
  tab: AppTab
  onTabChange: (tab: AppTab) => void
  /** Ecranul tab-ului activ (containerul îl alege); shell-ul animă tranziția direcțională. */
  children: ReactNode
  connection: ConnectionInfo
  alerts: ReadonlyArray<AlertItem>
  onDismissAlert: (id: string) => void
  onAlertShowOnMap?: (zoneId: string) => void
  /** Zona curentă a utilizatorului (aleasă manual, fără GPS). */
  locations: ReadonlyArray<ZoneOption>
  locationId: string
  onLocationChange: (zoneId: string) => void
  onOpenHelp: () => void
  onOpenSettings: () => void
  /** Insigne pe tab-uri (ex. număr de concerte salvate la „Program”). */
  badges?: Partial<Record<AppTab, number>>
}
