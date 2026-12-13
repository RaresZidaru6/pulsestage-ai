import type { QueueAdvanceReply, StaffRole, TaskDto } from './types'

// Gol = cale relativă: în dev trece prin proxy-ul Vite, în producție servește FastAPI (aceeași origine).
const API_BASE: string = import.meta.env.VITE_API_URL ?? ''

/** Eroare HTTP; `status` 0 înseamnă fără rețea (se pune în coadă). */
export class StaffApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'StaffApiError'
    this.status = status
  }
}

export interface StaffRequestInit {
  method?: 'GET' | 'POST'
  body?: unknown
  token?: string | null
}

export async function request<T>(path: string, init: StaffRequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  if (init.token) headers.Authorization = `Bearer ${init.token}`
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    throw new StaffApiError(0, 'Fără conexiune la server.')
  }
  if (!res.ok) {
    let detail = `Eroare ${res.status}.`
    try {
      const data = (await res.json()) as { detail?: unknown }
      if (typeof data.detail === 'string') detail = data.detail
    } catch {
      /* răspuns fără JSON */
    }
    throw new StaffApiError(res.status, detail)
  }
  return (await res.json()) as T
}

export const getHealth = () => request<{ ok: boolean; admin_auth: boolean }>('/api/health')

export const login = (pin: string) =>
  request<{ token: string; auth_required: boolean }>('/api/admin/login', {
    method: 'POST',
    body: { pin, role: 'staff' },
  })

export const getTasks = (token: string | null, zoneId: string, role: StaffRole) => {
  const params = new URLSearchParams({ zone_id: zoneId })
  if (role !== 'toate') params.set('role', role)
  return request<TaskDto[]>(`/api/staff/tasks?${params.toString()}`, { token })
}


/** „Următorul”: cheamă bonul cu cel mai mic număr din coada zonei (fără token în eveniment). */
export const advanceQueue = (token: string | null, zoneId: string) =>
  request<QueueAdvanceReply>(`/api/staff/queue/${encodeURIComponent(zoneId)}/advance`, { method: 'POST', body: {}, token })
