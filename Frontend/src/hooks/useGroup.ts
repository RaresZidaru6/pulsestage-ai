import { useCallback, useEffect, useRef, useState } from 'react'
import { errorKind, getGroup, postCreateGroup, postGroupMember, type ApiErrorKind } from '../lib/api/client'
import type { GroupOut } from '../lib/api/types'
import { loadLocalGroup, readGroupClientId, saveLocalGroup, type LocalGroup } from '../lib/groupLocal'

/** Reîmprospătarea membrilor și a punctului de întâlnire, cât sheet-ul e deschis. */
export const GROUP_REFRESH_MS = 10_000

export interface GroupState {
  /** Grupul local (cod + zonă); `null` dacă dispozitivul nu e într-un grup. */
  local: LocalGroup | null
  /** Ultima stare de la server; `null` până la prima citire. */
  group: GroupOut | null
  /** Punctul de întâlnire propus (zona), pentru pinul de pe hartă. */
  meetingZoneId: string | null
  pending: boolean
  error: ApiErrorKind | null
  createGroup: () => Promise<void>
  /** Verifică un cod existent și îl reține; zona se alege separat. */
  joinGroup: (code: string) => Promise<void>
  /** Adaugă sau mută dispozitivul în zona aleasă. */
  chooseZone: (zoneId: string) => Promise<void>
  leaveGroup: () => void
  refresh: () => void
}

const CODE_PATTERN = /^[A-Za-z0-9]{6}$/

/**
 * Grupul de prieteni. Citirile periodice rulează doar cât `active` (sheet-ul deschis); erorile
 * ajung ca tip în `error`, fără mesaje și fără console.
 */
export function useGroup({ active }: { active: boolean }): GroupState {
  const [local, setLocal] = useState<LocalGroup | null>(() => loadLocalGroup())
  const [group, setGroup] = useState<GroupOut | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<ApiErrorKind | null>(null)
  const [clientId] = useState(() => readGroupClientId())
  const localRef = useRef(local)

  const commit = useCallback((next: LocalGroup | null) => {
    localRef.current = next
    saveLocalGroup(next)
    setLocal(next)
  }, [])

  const fetchGroup = useCallback(async (code: string): Promise<void> => {
    try {
      const data = await getGroup(code)
      setGroup(data)
      setError(null)
    } catch (err) {
      const kind = errorKind(err)
      setError(kind)
      // Grupul a expirat sau nu mai există: înregistrarea locală nu mai e utilă.
      if (kind === 'notFound') {
        setGroup(null)
        commit(null)
      }
    }
  }, [commit])

  const refresh = useCallback(() => {
    const code = localRef.current?.code
    if (code) void fetchGroup(code)
  }, [fetchGroup])

  // Starea la montare (punctul de întâlnire apare pe hartă) și reîmprospătarea cât sheet-ul e deschis.
  const code = local?.code ?? null
  useEffect(() => {
    if (!code) return
    void fetchGroup(code)
    if (!active) return
    const timer = window.setInterval(() => void fetchGroup(code), GROUP_REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [code, active, fetchGroup])

  const createGroup = useCallback(async () => {
    setPending(true)
    try {
      const created = await postCreateGroup()
      commit({ code: created.code, expiresAt: created.expires_at, zoneId: null })
      setGroup(null)
      setError(null)
      await fetchGroup(created.code)
    } catch (err) {
      setError(errorKind(err))
    } finally {
      setPending(false)
    }
  }, [commit, fetchGroup])

  const joinGroup = useCallback(
    async (raw: string) => {
      const value = raw.trim().toUpperCase()
      if (!CODE_PATTERN.test(value)) {
        setError('notFound')
        return
      }
      setPending(true)
      try {
        const data = await getGroup(value)
        commit({ code: data.code, expiresAt: data.expires_at, zoneId: null })
        setGroup(data)
        setError(null)
      } catch (err) {
        setError(errorKind(err))
      } finally {
        setPending(false)
      }
    },
    [commit],
  )

  const chooseZone = useCallback(
    async (zoneId: string) => {
      const current = localRef.current
      if (!current) return
      setPending(true)
      try {
        const data = await postGroupMember(current.code, { client_id: clientId, zone_id: zoneId })
        commit({ ...current, zoneId })
        setGroup(data)
        setError(null)
      } catch (err) {
        setError(errorKind(err))
      } finally {
        setPending(false)
      }
    },
    [clientId, commit],
  )

  const leaveGroup = useCallback(() => {
    commit(null)
    setGroup(null)
    setError(null)
  }, [commit])

  return {
    local,
    group,
    meetingZoneId: group?.meeting_point?.zone_id ?? null,
    pending,
    error,
    createGroup,
    joinGroup,
    chooseZone,
    leaveGroup,
    refresh,
  }
}
