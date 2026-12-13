import { AnimatePresence, m } from 'motion/react'
import { HeartPulse, MapPinOff, ShieldAlert, type LucideIcon } from 'lucide-react'
import { illustrations } from '../../assets/illustrations'
import { useT, type MessageKey, type TFn } from '../../i18n'
import { Badge, Button, Card, PressableCard, Sheet } from '../../ui'
import { useTransitions } from '../../ui/motion'
import { ConsentSwitch } from '../ConsentSwitch'
import { formatCountdown, formatInterval } from '../format'
import { useNowMs } from '../useNow'
import type { HelpKind, HelpSheetProps, HelpStage } from './Help.types'
import '../screens.css'

const OPTIONS: ReadonlyArray<{ kind: HelpKind; titleKey: MessageKey; textKey: MessageKey; icon: LucideIcon }> = [
  { kind: 'medical', titleKey: 'help.medicTitle', textKey: 'help.medicText', icon: HeartPulse },
  { kind: 'security', titleKey: 'help.safetyTitle', textKey: 'help.safetyText', icon: ShieldAlert },
  { kind: 'lost', titleKey: 'help.lostTitle', textKey: 'help.lostText', icon: MapPinOff },
]

const TITLE: Record<HelpStage, MessageKey> = { choose: 'help.title', confirm: 'help.confirmTitle', sent: 'help.sentTitle' }

/** Ajutor discret în doi pași (alegere → confirmare), apoi stare de succes cu cod și ETA cu countdown. */
export function HelpSheet({ open, onClose, stage, kind, onChoose, onBack, onConfirm, shareZone, onShareZoneChange, zoneName, submitting, error, result }: HelpSheetProps) {
  const t = useTransitions()
  const { t: tr } = useT()
  const chosen = OPTIONS.find((o) => o.kind === kind)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr(TITLE[stage])}
      description={stage === 'choose' ? tr('help.privateNote') : undefined}
    >
      <AnimatePresence mode="wait" initial={false}>
        <m.div key={stage} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={t.base} className="ps-stack">
          {stage === 'choose' && (
            <ul className="ps-list">
              {OPTIONS.map(({ kind: k, titleKey, textKey, icon: Icon }) => (
                <li key={k}>
                  <PressableCard onClick={() => onChoose(k)} className="ps-help-opt">
                    <span className="ps-help-opt__icon"><Icon size={24} aria-hidden="true" /></span>
                    <span>
                      <strong>{tr(titleKey)}</strong>
                      <span className="ps-meta ps-block">{tr(textKey)}</span>
                    </span>
                  </PressableCard>
                </li>
              ))}
            </ul>
          )}

          {stage === 'confirm' && chosen && (
            <>
              <Card flat className="ps-help-chosen">
                <span className="ps-help-opt__icon"><chosen.icon size={24} aria-hidden="true" /></span>
                <span>
                  <strong>{tr(chosen.titleKey)}</strong>
                  <span className="ps-meta ps-block">{tr('help.confirmHint')}</span>
                </span>
              </Card>
              <ConsentSwitch
                checked={shareZone}
                onChange={onShareZoneChange}
                label={tr('help.shareZone', { zone: zoneName })}
                description={tr('help.shareZoneDesc')}
              />
              {error && <p className="ps-error" role="alert">{error}</p>}
              <div className="ps-actions">
                <Button block variant="danger" loading={submitting} onClick={onConfirm}>{tr('help.send')}</Button>
                <Button block variant="secondary" disabled={submitting} onClick={onBack}>{tr('common.back')}</Button>
              </div>
            </>
          )}

          {stage === 'sent' && result && <Sent result={result} onClose={onClose} tr={tr} />}
        </m.div>
      </AnimatePresence>
    </Sheet>
  )
}

function Sent({ result, onClose, tr }: { result: NonNullable<HelpSheetProps['result']>; onClose: () => void; tr: TFn }) {
  const now = useNowMs(1000)
  const remaining = Math.max(0, Math.floor((result.etaAtMs - now) / 1000))
  const Art = illustrations.success
  return (
    <>
      <Art className="ps-help-art" />
      <p className="ps-help-code">
        {tr('help.code')} <Badge tone="live"><span className="ps-num">{result.code}</span></Badge>
      </p>
      <Card live>
        <p className="ps-eyebrow">{tr('help.etaLabel')}</p>
        <p className="ps-help-eta ps-num" aria-hidden="true">{remaining === 0 ? tr('help.etaSoon') : formatCountdown(remaining)}</p>
        <p className="ps-sr-only" role="timer">{remaining === 0 ? tr('help.etaSoonSr') : tr('help.etaMinutesSr', { n: Math.ceil(remaining / 60) })}</p>
        <p className="ps-meta">{tr('help.etaEstimate', { min: result.etaMin, range: formatInterval(result.etaLow, result.etaHigh, ' min') })}</p>
      </Card>
      <p className="ps-meta">{tr('help.stayPut')}</p>
      <Button block variant="secondary" onClick={onClose}>{tr('common.close')}</Button>
    </>
  )
}
