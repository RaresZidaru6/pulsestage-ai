import { useCallback, useState } from 'react'
import { postHelp } from '../lib/api/client'
import type { HelpRequestBody } from '../lib/api/types'
import { errorMessage } from './useAllocation'

export type HelpKind = 'medical' | 'security' | 'lost'
export type HelpStage = 'choose' | 'confirm' | 'sent'

export interface HelpResult {
  code: string
  etaAtMs: number
  etaMin: number
  /** Intervalul ETA, lipsă când serverul nu dă estimare. */
  etaLow?: number
  etaHigh?: number
}

const KIND_TO_API: Record<HelpKind, HelpRequestBody['kind']> = {
  medical: 'medical',
  security: 'security',
  lost: 'other',
}

const NOTE: Partial<Record<HelpKind, string>> = { lost: 'Pierdut/ă' }

export interface HelpHook {
  stage: HelpStage
  kind: HelpKind | null
  shareZone: boolean
  submitting: boolean
  error: string | null
  result: HelpResult | null
  choose: (kind: HelpKind) => void
  back: () => void
  setShareZone: (value: boolean) => void
  confirm: () => Promise<void>
  reset: () => void
}

/**
 * Cerere discretă de ajutor în doi pași (alegere → confirmare). Ajunge doar la organizatori.
 * Zona e opțională: fără bifa „trimite zona” cererea pleacă fără `zone_id` (zonă nepartajată).
 */
export function useHelp(zoneId: string | null): HelpHook {
  const [stage, setStage] = useState<HelpStage>('choose')
  const [kind, setKind] = useState<HelpKind | null>(null)
  const [shareZone, setShareZone] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<HelpResult | null>(null)

  const choose = useCallback((next: HelpKind) => {
    setKind(next)
    setError(null)
    setStage('confirm')
  }, [])

  const back = useCallback(() => {
    setError(null)
    setStage('choose')
  }, [])

  const confirm = useCallback(async () => {
    if (!kind || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await postHelp({ zone_id: shareZone && zoneId ? zoneId : undefined, kind: KIND_TO_API[kind], note: NOTE[kind] ?? null })
      const eta = res.eta_minutes
      setResult(
        eta === null || eta === undefined
          ? null
          : {
              code: res.request_id,
              etaAtMs: Date.now() + eta * 60_000,
              etaMin: eta,
              etaLow: res.eta_low ?? undefined,
              etaHigh: res.eta_high ?? undefined,
            },
      )
      setStage('sent')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }, [kind, submitting, zoneId, shareZone])

  const reset = useCallback(() => {
    setStage('choose')
    setKind(null)
    setError(null)
    setResult(null)
    setSubmitting(false)
  }, [])

  return { stage, kind, shareZone, submitting, error, result, choose, back, setShareZone, confirm, reset }
}
