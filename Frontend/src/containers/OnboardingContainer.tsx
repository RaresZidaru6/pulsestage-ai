import { useState } from 'react'
import { OnboardingView } from '../screens/Onboarding/Onboarding.view'
import type { OnboardingStep } from '../screens/Onboarding/Onboarding.types'
import type { ZoneOption } from '../screens/common.types'

export interface OnboardingContainerProps {
  zones: ReadonlyArray<ZoneOption>
  locationId: string | null
  onSelectZone: (zoneId: string) => void
  consent: boolean
  onConsentChange: (value: boolean) => void
  onFinish: () => void
}

const clampStep = (n: number): OnboardingStep => (n <= 0 ? 0 : n >= 2 ? 2 : (n as OnboardingStep))

/** Prezentarea de la prima rulare; „Sari peste” nu activează acordul. */
export function OnboardingContainer(props: OnboardingContainerProps) {
  const [step, setStep] = useState<OnboardingStep>(0)
  return (
    <OnboardingView
      step={step}
      onNext={() => setStep((s) => clampStep(s + 1))}
      onBack={() => setStep((s) => clampStep(s - 1))}
      onSkip={() => {
        props.onConsentChange(false)
        props.onFinish()
      }}
      zones={props.zones}
      selectedZoneId={props.locationId}
      onSelectZone={props.onSelectZone}
      consent={props.consent}
      onConsentChange={props.onConsentChange}
      onFinish={props.onFinish}
    />
  )
}
