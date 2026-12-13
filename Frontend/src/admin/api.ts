import type { AdminState, AdminZone, ClockOut, DecisionLog, DecisionOut, HealthInfo, HelpItem, LoginResult, OpsOut, ShiftSummary, SimulateBody, SimulateResult, SimulateSweepResult, TriageResult, ZoneMeta, ZoneStatus } from './types'

/** Gol = cale relativă: în dev trece prin proxy-ul Vite, în producție e același origin cu FastAPI. */
const API_BASE: string = import.meta.env.VITE_API_URL ?? ''

/** Token expirat sau invalid: dashboard-ul revine la ecranul de PIN. */
export class AdminAuthError extends Error {
  constructor(message = 'Sesiunea a expirat.') {
    super(message)
    this.name = 'AdminAuthError'
  }
}

async function request<T>(path: string, init: RequestInit & { token?: string; timeoutMs?: number } = {}): Promise<T> {
  const { token, timeoutMs = 6000, headers, ...rest } = init
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: {
      ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (res.status === 401) throw new AdminAuthError()
  if (!res.ok) {
    const detail = await res.json().then((d: { detail?: unknown }) => (typeof d.detail === 'string' ? d.detail : null)).catch(() => null)
    throw new Error(detail ?? `Eroare ${res.status}`)
  }
  return (await res.json()) as T
}

export const fetchHealth = () => request<HealthInfo>('/api/health', { timeoutMs: 4000 })

export const loginAdmin = (pin: string) =>
  request<LoginResult>('/api/admin/login', { method: 'POST', body: JSON.stringify({ pin, role: 'admin' }) }).catch((err: unknown) => {
    if (err instanceof AdminAuthError) throw new Error('PIN greșit.')
    throw err
  })

export const fetchOps = (token: string) => request<OpsOut>('/api/admin/ops', { token })

export const fetchClock = (token: string) => request<ClockOut>('/api/admin/clock', { token })

export const advanceClock = (token: string, body: { advance_min?: number; auto?: boolean; interval_seconds?: number }) =>
  request<ClockOut>('/api/admin/clock', { token, method: 'POST', body: JSON.stringify(body) })

export const decideRecommendation = (token: string, id: string, decision: 'approve' | 'reject', body: { note?: string; announcement?: string | null }) =>
  request<DecisionOut>(`/api/admin/recommendations/${encodeURIComponent(id)}/${decision}`, {
    token,
    method: 'POST',
    body: JSON.stringify({ by: 'organizator', note: body.note ?? '', announcement: body.announcement ?? null }),
  })

/** Mesaj de eroare pentru utilizator (409 = deja decisă, altfel detaliul din backend). */
export const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : 'Operația nu a reușit.')

/** Apel generic de admin (scenarii, evaluare). Corpul e opțional. */
export const postAdmin = (token: string, path: string, body?: unknown) =>
  request<unknown>(path, { token, method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

/** Stare completă pentru admin (zone, program, incidente, inclusiv cele private). */
export const fetchAdminState = (token: string) => request<AdminState>('/api/admin/state', { token })

export const fetchDecisions = (token: string) => request<DecisionLog[]>('/api/admin/decisions', { token })

export const fetchHelp = (token: string) => request<{ items: HelpItem[] }>('/api/admin/help', { token })

export const fetchSummary = (token: string) => request<ShiftSummary>('/api/admin/summary', { token })

export const postTriage = (token: string, body: { text: string; reporter?: string; zone_id?: string | null }) =>
  request<TriageResult>('/api/admin/triage', { token, method: 'POST', body: JSON.stringify(body) })

export const postSimulate = (token: string, body: SimulateBody) =>
  request<SimulateResult>('/api/admin/simulate', { token, method: 'POST', body: JSON.stringify(body), timeoutMs: 15000 })

/** Modul „efect vs penetrare”: până la 5 rulări, fără timeline. */
export const postSimulateSweep = (token: string, body: SimulateBody & { penetrations: number[] }) =>
  request<SimulateSweepResult>('/api/admin/simulate', { token, method: 'POST', body: JSON.stringify(body), timeoutMs: 20000 })

/** Zonele (public): capacitatea și aria, pentru pragurile de densitate din replay. */
export const fetchZoneMeta = () => request<ZoneMeta[]>('/api/zones', { timeoutMs: 5000 })

export const updateZone = (token: string, zoneId: string, body: { capacity_percent?: number; status?: ZoneStatus; wait_time_minutes?: number }) =>
  request<{ ok: boolean; zones: AdminZone[] }>(`/api/admin/zones/${encodeURIComponent(zoneId)}`, { token, method: 'POST', body: JSON.stringify(body) })

/** Descarcă un fișier de la API (cu token), prin blob și link temporar. */
export async function downloadAdmin(token: string, path: string, fallbackName: string): Promise<void> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    signal: AbortSignal.timeout(15000),
  })
  if (res.status === 401) throw new AdminAuthError()
  if (!res.ok) throw new Error(`Descărcarea a eșuat (${res.status}).`)
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fallbackName
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
