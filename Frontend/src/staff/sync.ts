import { request, StaffApiError } from './api'
import { deleteQueue, listQueue, putQueue } from './queue'

export interface SyncResult {
  sent: number
  rejected: number
  /** `false` când serverul nu răspunde (se reîncearcă mai târziu). */
  serverReachable: boolean
  /** `true` când tokenul a expirat (401): trebuie reintrodus PIN-ul. */
  expired: boolean
}

let running: Promise<SyncResult> | null = null

/**
 * Trimite elementele din coadă în ordinea creării. Reluarea e sigură: fiecare element poartă
 * `client_id`, iar serverul răspunde `duplicate: true` dacă l-a primit deja.
 * Apeluri concurente se unesc într-una singură.
 */
export function flushQueue(token: string | null): Promise<SyncResult> {
  if (!running) running = runFlush(token).finally(() => { running = null })
  return running
}

async function runFlush(token: string | null): Promise<SyncResult> {
  const result: SyncResult = { sent: 0, rejected: 0, serverReachable: true, expired: false }
  for (const item of await listQueue()) {
    if (item.rejected) continue
    try {
      await request(item.path, { method: 'POST', body: item.body, token })
      await deleteQueue(item.id)
      result.sent += 1
    } catch (err) {
      if (!(err instanceof StaffApiError)) break
      if (err.status === 0) {
        result.serverReachable = false
        break
      }
      if (err.status === 401) {
        result.expired = true
        break
      }
      if (err.status === 429 || err.status >= 500) {
        result.serverReachable = err.status !== 429
        break
      }
      // 4xx definitiv (ex. sarcină inexistentă): nu reîncercăm la nesfârșit, păstrăm motivul.
      await putQueue({ ...item, rejected: err.message })
      result.rejected += 1
    }
  }
  return result
}
