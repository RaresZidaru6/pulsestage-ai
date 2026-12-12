import { AnimatePresence, m } from 'motion/react'
import { HeartPulse, MapPinOff, ShieldAlert, type LucideIcon } from 'lucide-react'
import { illustrations } from '../../assets/illustrations'
import { Badge, Button, Card, PressableCard, Sheet } from '../../ui'
import { useTransitions } from '../../ui/motion'
import { ConsentSwitch } from '../ConsentSwitch'
import { formatCountdown, formatInterval } from '../format'
import { useNowMs } from '../useNow'
import type { HelpKind, HelpSheetProps, HelpStage } from './Help.types'
import '../screens.css'

const OPTIONS: ReadonlyArray<{ kind: HelpKind; title: string; text: string; icon: LucideIcon }> = [
  { kind: 'medical', title: 'Am nevoie de medic', text: 'Mă simt rău sau cineva e rănit.', icon: HeartPulse },
  { kind: 'security', title: 'Nu mă simt în siguranță', text: 'Vreau pe cineva din echipa de siguranță.', icon: ShieldAlert },
  { kind: 'lost', title: 'M-am pierdut', text: 'Nu mai știu cum ajung la ai mei.', icon: MapPinOff },
]

const TITLE: Record<HelpStage, string> = { choose: 'Ajutor discret', confirm: 'Confirmă cererea', sent: 'Cererea a fost trimisă' }

/** Ajutor discret în doi pași (alegere → confirmare), apoi stare de succes cu cod și ETA cu countdown. */
export function HelpSheet({ open, onClose, stage, kind, onChoose, onBack, onConfirm, shareZone, onShareZoneChange, zoneName, submitting, error, result }: HelpSheetProps) {
  const t = useTransitions()
  const chosen = OPTIONS.find((o) => o.kind === kind)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={TITLE[stage]}
      description={stage === 'choose' ? 'Cererea e privată: o văd doar echipele de ajutor, nu ceilalți participanți.' : undefined}
    >
      <AnimatePresence mode="wait" initial={false}>
        <m.div key={stage} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={t.base} className="ps-stack">
          {stage === 'choose' && (
            <ul className="ps-list">
              {OPTIONS.map(({ kind: k, title, text, icon: Icon }) => (
                <li key={k}>
                  <PressableCard onClick={() => onChoose(k)} className="ps-help-opt">
                    <span className="ps-help-opt__icon"><Icon size={24} aria-hidden="true" /></span>
                    <span>
                      <strong>{title}</strong>
                      <span className="ps-meta ps-block">{text}</span>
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
                  <strong>{chosen.title}</strong>
                  <span className="ps-meta ps-block">Verifică și trimite. Nu se apasă din greșeală: ai nevoie de încă o atingere.</span>
                </span>
              </Card>
              <ConsentSwitch
                checked={shareZone}
                onChange={onShareZoneChange}
                label={`Trimite și zona mea (${zoneName})`}
                description="Doar dacă bifezi. Fără zonă, echipa te contactează pe altă cale."
              />
              {error && <p className="ps-error" role="alert">{error}</p>}
              <div className="ps-actions">
                <Button block variant="danger" loading={submitting} onClick={onConfirm}>Trimite cererea</Button>
                <Button block variant="secondary" disabled={submitting} onClick={onBack}>Înapoi</Button>
              </div>
            </>
          )}

          {stage === 'sent' && result && <Sent result={result} onClose={onClose} />}
        </m.div>
      </AnimatePresence>
    </Sheet>
  )
}

function Sent({ result, onClose }: { result: NonNullable<HelpSheetProps['result']>; onClose: () => void }) {
  const now = useNowMs(1000)
  const remaining = Math.max(0, Math.floor((result.etaAtMs - now) / 1000))
  const Art = illustrations.success
  return (
    <>
      <Art className="ps-help-art" />
      <p className="ps-help-code">
        Cod cerere <Badge tone="live"><span className="ps-num">{result.code}</span></Badge>
      </p>
      <Card live>
        <p className="ps-eyebrow">Ajutorul ajunge în aproximativ</p>
        <p className="ps-help-eta ps-num" aria-hidden="true">{remaining === 0 ? 'în curând' : formatCountdown(remaining)}</p>
        <p className="ps-sr-only" role="timer">{remaining === 0 ? 'Ajutorul trebuie să fie aproape.' : `Ajutor în aproximativ ${Math.ceil(remaining / 60)} minute.`}</p>
        <p className="ps-meta">Estimare ~{result.etaMin} min (interval {formatInterval(result.etaLow, result.etaHigh, ' min')}).</p>
      </Card>
      <p className="ps-meta">Rămâi unde ești, dacă poți. Cererea nu apare la alți participanți.</p>
      <Button block variant="secondary" onClick={onClose}>Închide</Button>
    </>
  )
}
