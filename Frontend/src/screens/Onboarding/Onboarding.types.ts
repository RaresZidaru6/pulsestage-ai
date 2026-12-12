import type { ZoneOption } from '../common.types'

export type OnboardingStep = 0 | 1 | 2

export interface OnboardingProps {
  /** Pasul curent (0 = ce face aplicația, 1 = zona, 2 = acordul). */
  step: OnboardingStep
  onNext: () => void
  onBack: () => void
  /** „Sari peste” (poate fi apelat la orice pas; acordul rămâne dezactivat). */
  onSkip: () => void
  zones: ReadonlyArray<ZoneOption>
  selectedZoneId: string | null
  onSelectZone: (zoneId: string) => void
  /** Opt-in explicit pentru contribuția anonimă la prognoză (implicit fals). */
  consent: boolean
  onConsentChange: (value: boolean) => void
  /** Pasul 3: „Începe” (cu sau fără acord). */
  onFinish: () => void
}
