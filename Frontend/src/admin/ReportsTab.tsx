import { useState } from 'react'
import { downloadAdmin, errorMessage, fetchSummary } from './api'
import { useLoad, type TabCommon } from './useLoad'
import { DASH, fmtAge } from './format'

const SOURCE_TEXT: Record<'llm' | 'template', string> = {
  llm: 'redactat de model',
  template: 'șablon (fără model)',
}

/** Rezumatul de tură și exporturile: raport Markdown, raport JSON, export agregat. Fișierele vin cu token. */
export function ReportsTab({ token, now, trigger, onAuthLost }: TabCommon) {
  const { data, error, loadedAt, reload } = useLoad(() => fetchSummary(token), trigger, onAuthLost)
  const [downloading, setDownloading] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)

  const download = async (path: string, name: string) => {
    setDownloading(name)
    setDownloadError(null)
    try {
      await downloadAdmin(token, path, name)
    } catch (err) {
      setDownloadError(errorMessage(err))
    } finally {
      setDownloading(null)
    }
  }

  const exports: ReadonlyArray<{ label: string; path: string; name: string }> = [
    { label: 'Raport Markdown', path: '/api/admin/report?format=md', name: 'raport-pulsestage.md' },
    { label: 'Raport JSON', path: '/api/admin/report?format=json', name: 'raport-pulsestage.json' },
    { label: 'Export agregat JSON', path: '/api/admin/export', name: 'export-pulsestage.json' },
  ]

  return (
    <div className="ad-view ad-view--split">
      <section className="ad-panel" aria-labelledby="ad-summary-title">
        <header className="ad-panel__head">
          <h2 id="ad-summary-title">Rezumat de tură</h2>
          <span className="ad-panel__age">{data ? `${data.clock} · ${fmtAge(loadedAt, now)}` : 'Se încarcă…'}</span>
        </header>
        {error && <p className="ad-queue__error" role="alert">{error}</p>}
        {data && <p className="ad-sim__summary">{data.summary || DASH}</p>}
        {data && <p className="ad-empty">{`Sursa textului: ${SOURCE_TEXT[data.summary_source]}`}</p>}
        <div className="ad-form__actions">
          <button type="button" className="ad-btn" onClick={reload}>Reîmprospătează rezumatul</button>
        </div>
      </section>

      <section className="ad-panel" aria-labelledby="ad-exports-title">
        <header className="ad-panel__head">
          <h2 id="ad-exports-title">Rapoarte și export</h2>
          <span className="ad-panel__age">Fără planuri individuale și fără cereri de ajutor</span>
        </header>
        <div className="ad-form__actions ad-form__actions--col">
          {exports.map((x) => (
            <button key={x.name} type="button" className="ad-btn" disabled={downloading !== null} onClick={() => void download(x.path, x.name)}>
              {downloading === x.name ? 'Se descarcă…' : `Descarcă ${x.label}`}
            </button>
          ))}
        </div>
        {downloadError && <p className="ad-queue__error" role="alert">{downloadError}</p>}
      </section>
    </div>
  )
}
