import type { ThemePreference } from '../../ui/themeCore'
import type { Lang } from '../../i18n'
import type { ExplorerBadgeView, ZoneOption } from '../common.types'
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
  /** Limba interfeței (RO/EN), persistentă local. Fără `onLangChange` comutatorul nu apare. */
  lang?: Lang
  onLangChange?: (lang: Lang) => void
  /** Insigna Explorer (progres local). */
  badge?: ExplorerBadgeView
  /** Versiunea aplicației, afișată discret. */
  version?: string
}
