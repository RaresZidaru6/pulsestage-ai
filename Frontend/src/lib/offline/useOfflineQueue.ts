import { useEffect, useRef } from 'react'
import { dropPlan, enqueuePlan, flushQueue } from './queue'

export interface OfflineQueueInput {
  /** Conexiunea e considerată disponibilă (ieșirea din offline declanșează trimiterea cozii). */
  online: boolean
  /** Identificatorul local al planului (același cu cel din usePlan). */
  clientId: string
  /** Planul se pune în coadă doar cu acord (opt-in). */
  consent: boolean
  slotIds: ReadonlyArray<string>
  zoneId: string | null
  /** Apelat cu numărul de cereri de ajutor livrate după reconectare. */
  onHelpDelivered: (count: number) => void
}

/**
 * Coada offline: planul modificat fără semnal se pune în coadă (o intrare per client) și
 * cererile trimise offline pleacă la reconectare. Online, planul merge pe calea obișnuită (usePlan).
 */
export function useOfflineQueue({ online, clientId, consent, slotIds, zoneId, onHelpDelivered }: OfflineQueueInput): void {
  const slotKey = slotIds.join('|')
  const onDeliveredRef = useRef(onHelpDelivered)

  useEffect(() => {
    onDeliveredRef.current = onHelpDelivered
  }, [onHelpDelivered])

  useEffect(() => {
    if (!consent) {
      dropPlan(clientId)
      return
    }
    if (!online) enqueuePlan({ client_id: clientId, slot_ids: slotKey === '' ? [] : slotKey.split('|'), zone_id: zoneId })
  }, [online, consent, clientId, slotKey, zoneId])

  useEffect(() => {
    if (!online) return
    void flushQueue().then((count) => {
      if (count > 0) onDeliveredRef.current(count)
    })
  }, [online])
}
