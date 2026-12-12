import { AnimatePresence, m } from 'motion/react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { illustrations } from '../../assets/illustrations'
import { Button } from '../../ui'
import { cx } from '../../ui/cx'
import { useTransitions } from '../../ui/motion'
import { ConsentSwitch } from '../ConsentSwitch'
import { useDirection } from '../useDirection'
import type { OnboardingProps, OnboardingStep } from './Onboarding.types'
import '../screens.css'

const COPY: Record<OnboardingStep, { title: string; text: string; art: 'scene' | 'crowd' | 'help' }> = {
  0: { title: 'Festivalul, fără cozi', text: 'Îți arătăm unde e liber acum și unde va fi aglomerat în curând, ca să ajungi la concerte, mâncare și băuturi fără să aștepți.', art: 'scene' },
  1: { title: 'Unde ești acum?', text: 'Alegi zona manual. Nu folosim GPS și nu ți se cer conturi.', art: 'crowd' },
  2: { title: 'Ne ajuți să prognozăm mai bine?', text: 'Dacă ești de acord, trimitem anonim zona și concertele alese. Cifrele apar doar în grupuri de cel puțin 5 persoane. Poți retrage acordul oricând din Setări.', art: 'help' },
}

/** Onboarding în 3 ecrane: ce face aplicația, alegerea zonei, acordul (opt-in) pentru contribuția anonimă. */
export function OnboardingView({ step, onNext, onBack, onSkip, zones, selectedZoneId, onSelectZone, consent, onConsentChange, onFinish }: OnboardingProps) {
  const t = useTransitions()
  const direction = useDirection(step)
  const copy = COPY[step]
  const Art = illustrations[copy.art]
  const offset = t.reduced ? 0 : 36

  return (
    <div className="ps-onb">
      <header className="ps-onb__top">
        <ol className="ps-dots" aria-label={`Pasul ${step + 1} din 3`}>
          {[0, 1, 2].map((i) => (
            <li key={i} className={cx('ps-dots__dot', i === step && 'is-on')} aria-current={i === step ? 'step' : undefined} />
          ))}
        </ol>
        <Button variant="ghost" onClick={onSkip}>Sari peste</Button>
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
            <h1 className="ps-onb__title">{copy.title}</h1>
            <p className="ps-onb__text">{copy.text}</p>

            {step === 1 && (
              <div className="ps-zonepick" role="radiogroup" aria-label="Zona în care ești">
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
              <ConsentSwitch
                checked={consent}
                onChange={onConsentChange}
                label="Contribuie anonim la prognoză"
                description="Opțional. Fără acord, restul aplicației funcționează la fel."
              />
            )}
          </m.div>
        </AnimatePresence>
      </div>

      <footer className="ps-onb__foot">
        {step > 0 ? (
          <Button variant="secondary" icon={<ArrowLeft size={18} aria-hidden="true" />} onClick={onBack}>Înapoi</Button>
        ) : (
          <span />
        )}
        {step < 2 ? (
          <Button size="lg" disabled={step === 1 && !selectedZoneId} onClick={onNext}>
            Continuă <ArrowRight size={18} aria-hidden="true" />
          </Button>
        ) : (
          <Button size="lg" variant="live" onClick={onFinish}>Începe</Button>
        )}
      </footer>
    </div>
  )
}
