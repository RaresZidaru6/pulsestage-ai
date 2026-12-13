import { AnimatePresence, m } from 'motion/react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { illustrations } from '../../assets/illustrations'
import { useT, type MessageKey } from '../../i18n'
import { Button } from '../../ui'
import { cx } from '../../ui/cx'
import { useTransitions } from '../../ui/motion'
import { ConsentSwitch } from '../ConsentSwitch'
import { useDirection } from '../useDirection'
import type { OnboardingProps, OnboardingStep } from './Onboarding.types'
import '../screens.css'

const COPY: Record<OnboardingStep, { title: MessageKey; text: MessageKey; art: 'scene' | 'crowd' | 'help' }> = {
  0: { title: 'onb.title1', text: 'onb.text1', art: 'scene' },
  1: { title: 'onb.title2', text: 'onb.text2', art: 'crowd' },
  2: { title: 'onb.title3', text: 'onb.text3', art: 'help' },
}

/** Onboarding în 3 ecrane: ce face aplicația, alegerea zonei, acordul (opt-in) pentru contribuția anonimă. */
export function OnboardingView({ step, onNext, onBack, onSkip, zones, selectedZoneId, onSelectZone, consent, onConsentChange, onFinish }: OnboardingProps) {
  const t = useTransitions()
  const { t: tr } = useT()
  const direction = useDirection(step)
  const copy = COPY[step]
  const Art = illustrations[copy.art]
  const offset = t.reduced ? 0 : 36

  return (
    <div className="ps-onb">
      <header className="ps-onb__top">
        <ol className="ps-dots" aria-label={tr('onb.stepAria', { n: step + 1 })}>
          {[0, 1, 2].map((i) => (
            <li key={i} className={cx('ps-dots__dot', i === step && 'is-on')} aria-current={i === step ? 'step' : undefined} />
          ))}
        </ol>
        <Button variant="ghost" onClick={onSkip}>{tr('onb.skip')}</Button>
      </header>

      <div className="ps-onb__body">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <m.div
            key={step}
            className="ps-onb__page"
            custom={direction}
            variants={{
              enter: (d: number) => ({ opacity: 0, x: d * offset }),
              center: { opacity: 1, x: 0 },
              exit: (d: number) => ({ opacity: 0, x: -d * offset }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={t.slow}
          >
            <Art className="ps-onb__art" />
            <h1 className="ps-onb__title">{tr(copy.title)}</h1>
            <p className="ps-onb__text">{tr(copy.text)}</p>

            {step === 1 && (
              <div className="ps-zonepick" role="radiogroup" aria-label={tr('onb.zoneGroup')}>
                {zones.map((zone) => {
                  const checked = zone.id === selectedZoneId
                  return (
                    <button key={zone.id} type="button" role="radio" aria-checked={checked} tabIndex={checked || (!selectedZoneId && zone === zones[0]) ? 0 : -1} className="ps-zonepick__opt" onClick={() => onSelectZone(zone.id)}>
                      {zone.name}
                    </button>
                  )
                })}
              </div>
            )}

            {step === 2 && (
              <ConsentSwitch checked={consent} onChange={onConsentChange} label={tr('consent.label')} description={tr('onb.consentDesc')} />
            )}
          </m.div>
        </AnimatePresence>
      </div>

      <footer className="ps-onb__foot">
        {step > 0 ? (
          <Button variant="secondary" icon={<ArrowLeft size={18} aria-hidden="true" />} onClick={onBack}>{tr('common.back')}</Button>
        ) : (
          <span />
        )}
        {step < 2 ? (
          <Button size="lg" disabled={step === 1 && !selectedZoneId} onClick={onNext}>
            {tr('onb.next')} <ArrowRight size={18} aria-hidden="true" />
          </Button>
        ) : (
          <Button size="lg" variant="live" onClick={onFinish}>{tr('onb.start')}</Button>
        )}
      </footer>
    </div>
  )
}
