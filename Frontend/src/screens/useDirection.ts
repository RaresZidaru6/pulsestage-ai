import { useState } from 'react'

/** Direcția tranziției (1 = înainte, -1 = înapoi) după schimbarea indexului; fără refs în render. */
export function useDirection(index: number): 1 | -1 {
  const [state, setState] = useState<{ index: number; dir: 1 | -1 }>({ index, dir: 1 })
  if (state.index === index) return state.dir
  const next = { index, dir: index > state.index ? (1 as const) : (-1 as const) }
  setState(next)
  return next.dir
}
