/** Tipuri pentru interfața de staff; oglindă a `backend/schemas/staff.py` (doar câmpurile folosite). */

export type StaffRole = 'paza' | 'medical' | 'bar' | 'poarta' | 'toate'
export type StaffTemplate = 'medical' | 'cearta' | 'aglomeratie' | 'obiect' | 'tehnic' | 'alta'

export interface StaffSession {
  zoneId: string
  role: StaffRole
  /** `null` când serverul nu cere PIN (admin_auth=false). */
  token: string | null
  /** Dacă la conectare s-a cerut PIN. */
  authRequired: boolean
}

export interface CountReply {
  ok: boolean
  duplicate: boolean
  zone_id: string
  people: number
  pct: number
  clock: string
}

export interface ReportReply {
  ok: boolean
  duplicate: boolean
  merged: boolean
}

export interface TaskDto {
  id: string
  rec_id: string
  zone_id: string
  role: Exclude<StaffRole, 'toate'>
  title: string
  instruction: string
  status: 'pending' | 'confirmed'
  decided_at: string
  decided_clock: string | null
  confirmed_at: string | null
  confirmed_by: string | null
}

export interface AckReply {
  ok: boolean
  duplicate: boolean
  task: TaskDto
}

export type QueueKind = 'count' | 'report' | 'ack'

/** Element din coada offline (IndexedDB). `id` = `client_id`, deci reluarea e idempotentă. */
export interface QueueItem {
  id: string
  kind: QueueKind
  path: string
  body: Record<string, unknown>
  label: string
  /** ID-ul sarcinii pentru confirmări (`ack`). */
  ref?: string
  createdAt: number
  /** Motivul respingerii de către server (4xx); elementul nu se mai retrimite automat. */
  rejected?: string
}

/** POST /api/staff/queue/{zone_id}/advance (oglindă a `QueueAdvanceOut`). */
export interface QueueAdvanceReply {
  zone_id: string
  /** Numărul bonului chemat; `null` dacă nu așteaptă nimeni. */
  called_number: number | null
  waiting: number
}
