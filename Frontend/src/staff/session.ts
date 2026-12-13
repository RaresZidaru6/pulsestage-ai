import type { StaffSession, TaskDto } from './types'

const SESSION_KEY = 'ps.staff.session'
const TASKS_KEY = 'ps.staff.tasks'
const ROLES = ['paza', 'medical', 'bar', 'poarta', 'toate']

/** Sesiunea (zonă, rol, token) reținută pe dispozitiv. */
export function loadSession(): StaffSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<StaffSession>
    if (typeof v.zoneId !== 'string' || typeof v.role !== 'string' || !ROLES.includes(v.role)) return null
    return {
      zoneId: v.zoneId,
      role: v.role as StaffSession['role'],
      token: typeof v.token === 'string' ? v.token : null,
      authRequired: v.authRequired === true,
    }
  } catch {
    return null
  }
}

export function saveSession(session: StaffSession): void {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    /* mod privat: sesiunea rămâne doar pentru pagina curentă */
  }
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignorat */
  }
}

export interface TasksCache {
  zoneId: string
  role: string
  at: number
  tasks: TaskDto[]
}

/** Ultima listă de sarcini, afișată offline (cu vechime). */
export function loadTasksCache(): TasksCache | null {
  try {
    const raw = window.localStorage.getItem(TASKS_KEY)
    return raw ? (JSON.parse(raw) as TasksCache) : null
  } catch {
    return null
  }
}

export function saveTasksCache(cache: TasksCache): void {
  try {
    window.localStorage.setItem(TASKS_KEY, JSON.stringify(cache))
  } catch {
    /* ignorat */
  }
}
