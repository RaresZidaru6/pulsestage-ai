import { useState } from 'react'
import { useHelp, type HelpKind } from '../hooks/useHelp'
import { useT } from '../i18n'
import { HelpSheet } from '../screens/Help/Help.view'
import { Button, Sheet } from '../ui'
import { enqueueHelp } from '../lib/offline/queue'
import type { HelpRequestBody } from '../lib/api/types'

export interface HelpContainerProps {
  open: boolean
  onClose: () => void
  zoneId: string | null
  zoneName: string
  /** Fără semnal: cererea se pune în coadă și se trimite la reconectare. */
  offline?: boolean
}

const KIND_TO_API: Record<HelpKind, HelpRequestBody['kind']> = { medical: 'medical', security: 'security', lost: 'other' }
const NOTE: Partial<Record<HelpKind, string>> = { lost: 'Pierdut/ă' }

/** Ajutor discret: starea fluxului ține hook-ul, deci se păstrează cât timp containerul e montat. */
export function HelpContainer({ open, onClose, zoneId, zoneName, offline = false }: HelpContainerProps) {
  const help = useHelp(zoneId)
  const [queued, setQueued] = useState(false)
  const { t } = useT()

  const close = () => {
    help.reset()
    setQueued(false)
    onClose()
  }

  const onConfirm = () => {
    // Fără semnal: punem cererea în coadă; zona pleacă doar dacă e bifată (ca la trimiterea online).
    if (offline && help.kind) {
      const zone_id = help.shareZone && zoneId ? zoneId : undefined
      enqueueHelp({ zone_id, kind: KIND_TO_API[help.kind], note: NOTE[help.kind] ?? null })
      setQueued(true)
      return
    }
    void help.confirm()
  }

  if (queued) {
    return (
      <Sheet open={open} onClose={close} title={t('help.queuedTitle')} description={t('help.queuedDesc')}>
        <div className="ps-stack">
          <p>{t('help.queuedText')}</p>
          <Button block variant="secondary" onClick={close}>{t('common.close')}</Button>
        </div>
      </Sheet>
    )
  }

  return (
    <HelpSheet
      open={open}
      onClose={close}
      stage={help.stage}
      kind={help.kind}
      onChoose={help.choose}
      onBack={help.back}
      onConfirm={onConfirm}
      shareZone={help.shareZone}
      onShareZoneChange={help.setShareZone}
      zoneName={zoneName}
      submitting={help.submitting}
      error={help.error}
      result={help.result}
    />
  )
}
