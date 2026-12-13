import { useEffect, useRef } from 'react'

export interface ShortcutsHelpProps {
  open: boolean
  onClose: () => void
}

const SHORTCUTS: ReadonlyArray<{ keys: string; text: string }> = [
  { keys: 'A', text: 'Aprobă recomandarea selectată (cu anunțul editat)' },
  { keys: 'R', text: 'Respinge recomandarea selectată' },
  { keys: 'J / K', text: 'Recomandarea următoare / anterioară' },
  { keys: 'Ctrl + K', text: 'Paleta de comenzi: scenarii, ceas, tab-uri' },
  { keys: '?', text: 'Deschide sau închide această listă' },
  { keys: 'Esc', text: 'Închide fereastra deschisă' },
]

/** Overlay cu scurtăturile. Element nativ <dialog>: focus și Esc vin de la browser. */
export function ShortcutsHelp({ open, onClose }: ShortcutsHelpProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog ref={ref} className="ad-dialog" aria-labelledby="ad-help-title" onClose={onClose}>
      <h2 id="ad-help-title">Scurtături de tastatură</h2>
      <dl className="ad-help">
        {SHORTCUTS.map((s) => (
          <div key={s.keys}>
            <dt>
              <kbd>{s.keys}</kbd>
            </dt>
            <dd>{s.text}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="ad-btn" onClick={() => ref.current?.close()}>
        Închide
      </button>
    </dialog>
  )
}
