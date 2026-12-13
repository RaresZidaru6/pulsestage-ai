/**
 * Clientul tipizat pentru endpoint-urile participantului. Fiecare apel are timeout;
 * erorile ajung în UI (containere/hook-uri), nu în consolă.
 */
import { API_BASE } from '../api'
import type {
  AllocateRequest,
  AllocationOut,
  ChatRequest,
  ChatResponse,
  ForecastOut,
  GroupCreatedOut,
  GroupMemberIn,
  GroupOut,
  HelpOut,
  HelpRequestBody,
  PlanIn,
  QueueTicketOut,
  QueueTicketStatusOut,
  RouteOut,
} from './types'

/** Timeout implicit; chatul are unul mai mare (LLM-ul răspunde în până la 12 s). */
export const DEFAULT_TIMEOUT_MS = 6000
export const CHAT_TIMEOUT_MS = 25000

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST'
  body?: unknown
  timeoutMs?: number
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const hasBody = opts.body !== undefined
  const res = await fetch(`${API_BASE}${path}`, {
    method: opts.method ?? 'GET',
    headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
    body: hasBody ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  })
  if (!res.ok) throw new ApiError(res.status, `${path} ${res.status}`)
  return (await res.json()) as T
}

export const getForecast = (): Promise<ForecastOut> => request<ForecastOut>('/api/forecast')

export const postAllocate = (body: AllocateRequest): Promise<AllocationOut> =>
  request<AllocationOut>('/api/allocate', { method: 'POST', body })

export const getRoute = (from: string, to: string): Promise<RouteOut> =>
  request<RouteOut>(`/api/route?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)

export const postPlan = (body: PlanIn): Promise<{ ok: boolean }> =>
  request<{ ok: boolean }>('/api/plans', { method: 'POST', body })

export const postHelp = (body: HelpRequestBody): Promise<HelpOut> =>
  request<HelpOut>('/api/help', { method: 'POST', body })

export const postChat = (body: ChatRequest): Promise<ChatResponse> =>
  request<ChatResponse>('/api/chat', { method: 'POST', body, timeoutMs: CHAT_TIMEOUT_MS })

/* ---------- Grup de întâlnire ---------- */
export const postCreateGroup = (): Promise<GroupCreatedOut> =>
  request<GroupCreatedOut>('/api/groups', { method: 'POST', body: {} })

export const getGroup = (code: string): Promise<GroupOut> =>
  request<GroupOut>(`/api/groups/${encodeURIComponent(code)}`)

export const postGroupMember = (code: string, body: GroupMemberIn): Promise<GroupOut> =>
  request<GroupOut>(`/api/groups/${encodeURIComponent(code)}/members`, { method: 'POST', body })

/* ---------- Coadă virtuală ---------- */
export const postQueueTicket = (zoneId: string): Promise<QueueTicketOut> =>
  request<QueueTicketOut>(`/api/queue/${encodeURIComponent(zoneId)}/tickets`, { method: 'POST', body: {} })

export const getQueueTicket = (token: string): Promise<QueueTicketStatusOut> =>
  request<QueueTicketStatusOut>(`/api/queue/tickets/${encodeURIComponent(token)}`)

/** Cauza unei erori, fără text: UI-ul alege mesajul (în limba curentă). */
export type ApiErrorKind = 'notFound' | 'full' | 'rateLimited' | 'network' | 'unknown'

export function errorKind(err: unknown): ApiErrorKind {
  if (err instanceof ApiError) {
    if (err.status === 404) return 'notFound'
    if (err.status === 409) return 'full'
    if (err.status === 429) return 'rateLimited'
    return 'unknown'
  }
  // Fără răspuns HTTP: rețea pierdută sau timeout.
  return 'network'
}
