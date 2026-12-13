import { useExplorerState } from '../hooks/useExplorerBadge'
import { useT } from '../i18n'
import { toBadgeView } from './mappers'
import { useTheme } from '../ui/themeCore'
import { SettingsSheet } from '../screens/Settings/Settings.view'
import type { MapVariant } from '../screens/Map/Map.types'
import type { ZoneOption } from '../screens/common.types'

export interface SettingsContainerProps {
  open: boolean
  onClose: () => void
  mapVariant: MapVariant
  onMapVariantChange: (variant: MapVariant) => void
  consent: boolean
  onConsentChange: (value: boolean) => void
  zones: ReadonlyArray<ZoneOption>
  locationId: string | null
  onLocationChange: (zoneId: string) => void
  onReplayOnboarding: () => void
}

export function SettingsContainer(props: SettingsContainerProps) {
  const theme = useTheme()
  const { lang, setLang, t } = useT()
  const badge = toBadgeView(useExplorerState(), t)
  return (
    <SettingsSheet
      open={props.open}
      onClose={props.onClose}
      theme={theme.preference}
      onThemeChange={theme.setPreference}
      mapVariant={props.mapVariant}
      onMapVariantChange={props.onMapVariantChange}
      consent={props.consent}
      onConsentChange={props.onConsentChange}
      zones={props.zones}
      locationId={props.locationId ?? ''}
      onLocationChange={props.onLocationChange}
      onReplayOnboarding={props.onReplayOnboarding}
      lang={lang}
      onLangChange={setLang}
      badge={badge}
      version="PulseStage v2"
    />
  )
}
