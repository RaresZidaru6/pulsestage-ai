import { useCallback, useEffect, useState } from 'react'
import { CheckCheck } from 'lucide-react'
import { Badge } from '../../ui/Badge'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { getTasks, StaffApiError } from '../api'
import { AgeLabel, errorText } from '../controls'
import { loadTasksCache, saveTasksCache } from '../session'
import { roleLabel } from '../zones'
import type { OfflineQueue } from '../useOfflineQueue'
import type { AckReply, StaffSession, TaskDto } from '../types'

export interface TasksScreenProps {
  session: StaffSession
  queue: OfflineQueue
  onExpired: () => void
}

const REFRESH_MS = 15_000

export function TasksScreen({ session, queue, onExpired }: TasksScreenProps) {
  const [tasks, setTasks] = useState<TaskDto[] | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [fromCache, setFromCache] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const list = await getTasks(session.token, session.zoneId, session.role)
      const now = Date.now()
      setTasks(list)
      setUpdatedAt(now)
      setFromCache(false)
      setError(null)
      saveTasksCache({ zoneId: session.zoneId, role: session.role, at: now, tasks: list })
    } catch (err) {
      if (err instanceof StaffApiError && err.status === 401) {
        onExpired()
        return
      }
      const cache = loadTasksCache()
      if (cache && cache.zoneId === session.zoneId && cache.role === session.role) {
        setTasks(cache.tasks)
        setUpdatedAt(cache.at)
        setFromCache(true)
      } else {
        setTasks([])
      }
      setError(errorText(err))
    }
  }, [session.token, session.zoneId, session.role, onExpired])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), REFRESH_MS)
    const onOnline = () => void load()
    window.addEventListener('online', onOnline)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', onOnline)
    }
  }, [load])

  // Confirmările în așteptare (din coadă) se afișează ca „se trimite”.
  const pendingAcks = new Set(queue.items.filter((i) => i.kind === 'ack' && !i.rejected).map((i) => i.ref))

  const confirm = async (task: TaskDto) => {
    try {
      const r = await queue.submit<AckReply>('ack', `/api/staff/tasks/${task.id}/ack`, { by: roleLabel(session.role) }, task.title, task.id)
      const updated = r.reply?.task
      if (updated) setTasks((prev) => prev?.map((t) => (t.id === task.id ? updated : t)) ?? prev)
    } catch (err) {
      setError(errorText(err))
    }
  }

  const sorted = [...(tasks ?? [])].sort((a, b) => Number(a.status === 'confirmed') - Number(b.status === 'confirmed'))

  return (
    <section className="st-screen" aria-labelledby="st-tasks-title">
      <div className="st-card__head">
        <h2 id="st-tasks-title" className="st-h2">Sarcinile mele</h2>
        <AgeLabel at={updatedAt} prefix={fromCache ? 'Ultima listă' : 'Actualizat'} />
      </div>
      {fromCache ? <p className="st-note st-note--warn" role="status">Fără conexiune: arăt ultima listă salvată.</p> : null}
      {error && !fromCache ? <p className="st-error" role="alert">{error}</p> : null}

      {tasks !== null && sorted.length === 0 ? (
        <p className="st-empty">Nicio sarcină. Apar aici când organizatorul aprobă o decizie pentru zona ta.</p>
      ) : null}

      <ul className="st-task-list">
        {sorted.map((task) => {
          const confirmed = task.status === 'confirmed'
          const waiting = pendingAcks.has(task.id)
          return (
            <li key={task.id}>
              <Card className={confirmed ? 'st-card st-card--done' : 'st-card'}>
                <div className="st-card__head">
                  <Badge tone={confirmed ? 'free' : 'mid'} dot>{confirmed ? 'Confirmată' : 'De confirmat'}</Badge>
                  <span className="st-muted">{task.decided_clock ? `din ${task.decided_clock}` : ''}</span>
                </div>
                <h3 className="st-h3">{task.title}</h3>
                <p className="st-task-instruction">{task.instruction}</p>
                {confirmed ? (
                  <p className="st-muted">{task.confirmed_by ? `Confirmată de ${task.confirmed_by}` : 'Confirmată'}</p>
                ) : (
                  <Button
                    variant="live"
                    size="lg"
                    block
                    disabled={waiting}
                    icon={<CheckCheck size={24} aria-hidden="true" />}
                    onClick={() => void confirm(task)}
                  >
                    {waiting ? 'Se trimite confirmarea…' : 'Confirm'}
                  </Button>
                )}
              </Card>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
