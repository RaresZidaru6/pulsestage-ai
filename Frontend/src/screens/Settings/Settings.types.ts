import type { ThemePreference } from '../../ui/themeCore'
import type { ZoneOption } from '../common.types'
import type { MapVariant } from '../Map/Map.types'

export interface SettingsSheetProps {
  open: boolean
  onClose: () => void
  theme: ThemePreference
  onThemeChange: (theme: ThemePreference) => void
  mapVariant: MapVariant
  onMapVariantChange: (variant: MapVariant) => void
  /** Contribuție anonimă la prognoză (opt-in). */
  consent: boolean
  onConsentChange: (value: boolean) => void
  zones: ReadonlyArray<ZoneOption>
  locationId: string
  onLocationChange: (zoneId: string) => void
  /** Reia prezentarea inițială. */
  onReplayOnboarding: () => void
  /** Versiunea aplicației, afișată discret. */
  version?: string
}
