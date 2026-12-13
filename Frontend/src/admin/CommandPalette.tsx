import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'

export interface PaletteCommand {
  id: string
  group: string
  label: string
  run: () => void
}

export interface CommandPaletteProps {
  open: boolean
  commands: ReadonlyArray<PaletteCommand>
  onClose: () => void
}

/** Paleta Ctrl+K: filtrează comenzile după text; săgeți pentru selecție, Enter execută. */
export function CommandPalette({ open, commands, onClose }: CommandPaletteProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      setQuery('')
      setIndex(0)
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    return commands.filter((c) => !q || `${c.group} ${c.label}`.toLowerCase().includes(q))
  }, [commands, query])

  const current = Math.min(index, Math.max(0, matches.length - 1))

  const runAt = (i: number) => {
    const cmd = matches[i]
    if (!cmd) return
    ref.current?.close()
    cmd.run()
  }

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setIndex((i) => Math.min(matches.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setIndex((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      runAt(current)
    }
  }

  return (
    <dialog ref={ref} className="ad-dialog ad-palette" aria-labelledby="ad-palette-title" onClose={onClose}>
      <h2 id="ad-palette-title" className="sr-only">Paleta de comenzi</h2>
      <input
        className="ad-palette__input"
        placeholder="Caută o comandă: scenariu, ceas, tab…"
        aria-label="Caută o comandă"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setIndex(0)
        }}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded="true"
        aria-controls="ad-palette-list"
        aria-activedescendant={matches[current] ? `ad-cmd-${matches[current].id}` : undefined}
        autoFocus
      />
      <ul id="ad-palette-list" className="ad-palette__list" role="listbox" aria-label="Comenzi">
        {matches.length === 0 && <li className="ad-empty">–</li>}
        {matches.map((c, i) => (
          <li
            key={c.id}
            id={`ad-cmd-${c.id}`}
            role="option"
            aria-selected={i === current}
            className={`ad-palette__item${i === current ? ' is-active' : ''}`}
            onMouseEnter={() => setIndex(i)}
            onClick={() => runAt(i)}
          >
            <span className="ad-palette__group">{c.group}</span>
            {c.label}
          </li>
        ))}
      </ul>
    </dialog>
  )
}
