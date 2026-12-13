import { useEffect, useState } from 'react'
import { useT } from '../../i18n'
import { loadJson, saveJson } from '../storage'
import './offline.css'

const VISITS_KEY = 'pulsestage.visits.v1'
const DISMISSED_KEY = 'pulsestage.install.dismissed.v1'
/** Promptul apare abia la a doua vizită. */
const MIN_VISITS = 2

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Numără vizita curentă (o dată per încărcare a paginii) și întoarce numărul total. */
let visitCounted = false
let visitTotal = 0
function countVisit(): number {
  if (visitCounted) return visitTotal
  visitCounted = true
  const previous = loadJson<unknown>(VISITS_KEY, 0)
  const visits = (typeof previous === 'number' && Number.isFinite(previous) ? previous : 0) + 1
  saveJson(VISITS_KEY, visits)
  visitTotal = visits
  return visits
}

/** Prompt discret „Adaugă pe ecranul principal”, după a doua vizită, doar dacă browserul îl oferă. */
export function InstallPrompt() {
  const { t } = useT()
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState<boolean>(() => loadJson<unknown>(DISMISSED_KEY, false) === true)

  useEffect(() => {
    const visits = countVisit()
    if (visits < MIN_VISITS) return
    const onBefore = (e: Event) => {
      e.preventDefault()
      setEvent(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onBefore)
    return () => window.removeEventListener('beforeinstallprompt', onBefore)
  }, [])

  if (!event || dismissed) return null

  const close = () => {
    saveJson(DISMISSED_KEY, true)
    setDismissed(true)
  }

  const install = () => {
    setEvent(null)
    event.prompt().then(() => event.userChoice).then(close).catch(() => undefined)
  }

  return (
    <div className="ps-install" role="dialog" aria-label={t('install.dialog')}>
      <p className="ps-install__text">{t('install.text')}</p>
      <div className="ps-install__actions">
        <button type="button" className="ps-install__btn ps-install__btn--primary" onClick={install}>
          {t('install.add')}
        </button>
        <button type="button" className="ps-install__btn ps-install__btn--ghost" onClick={close}>
          {t('install.later')}
        </button>
      </div>
    </div>
  )
}
