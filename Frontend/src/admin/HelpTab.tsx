import { fetchAdminState, fetchHelp } from './api'
import { useLoad, type TabCommon } from './useLoad'
import { DASH, fmtAge } from './format'
import { HELP_KIND_TEXT } from './scenarios'
import type { AdminState, HelpItem } from './types'

const text = (v: unknown): string => (typeof v === 'string' && v.trim() !== '' ? v : DASH)

/** Cereri de ajutor: private, vizibile doar în panou. */
export function HelpTab({ token, now, trigger, onAuthLost }: TabCommon) {
  const help = useLoad(() => fetchHelp(token), trigger, onAuthLost)
  const state = useLoad<AdminState>(() => fetchAdminState(token), trigger, onAuthLost)
  const items: HelpItem[] = help.data?.items ?? []
  const zoneName = (id: unknown) => state.data?.zones.find((z) => z.id === id)?.name ?? text(id)

  return (
    <section className="ad-panel ad-view" aria-labelledby="ad-help-tab-title">
      <header className="ad-panel__head">
        <h2 id="ad-help-tab-title">Cereri de ajutor</h2>
        <span className="ad-panel__age">{help.data ? `${items.length} · ${fmtAge(help.loadedAt, now)}` : 'Se încarcă…'}</span>
      </header>
      <p className="ad-empty">Cererile sunt private: nu apar în vederea publică.</p>
      {help.error && <p className="ad-queue__error" role="alert">{help.error}</p>}
      {help.data && items.length === 0 && <p className="ad-empty">Nicio cerere de ajutor.</p>}
      <ul className="ad-incidents" aria-label="Cereri de ajutor">
        {items.map((item, i) => {
          const kind = typeof item.kind === 'string' ? (HELP_KIND_TEXT[item.kind] ?? item.kind) : DASH
          const created = typeof item.created_at === 'string' ? Date.parse(item.created_at) : NaN
          return (
            <li key={text(item.id) === DASH ? `h-${i}` : text(item.id)} className="ad-inc">
              <div className="ad-timeline__head">
                <span className="ad-rec__type">{kind}</span>
                <span className="ad-rec__type">{text(item.status)}</span>
              </div>
              <p className="ad-rec__title">{zoneName(item.zone_id)}</p>
              {typeof item.note === 'string' && item.note && <p className="ad-empty">{item.note}</p>}
              <p className="ad-empty">{Number.isNaN(created) ? DASH : fmtAge(created, now)}</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
