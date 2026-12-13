import { useCallback, useEffect, useRef, useState } from 'react'
import { stepMs } from './replay'

export type PlaybackSpeed = 1 | 2 | 4

export interface Playback {
  index: number
  playing: boolean
  speed: PlaybackSpeed
  setSpeed: (s: PlaybackSpeed) => void
  toggle: () => void
  seek: (i: number) => void
}

/**
 * Redare pas cu pas pe rAF: avansează doar când trece un pas (fără re-render la fiecare cadru).
 * La capăt se oprește. Se montează din nou pentru fiecare rulare (cheia din părinte).
 */
export function usePlayback(steps: number, autoplay: boolean): Playback {
  const last = Math.max(0, steps - 1)
  const [index, setIndexState] = useState(0)
  const [playing, setPlaying] = useState(autoplay && steps > 1)
  const [speed, setSpeed] = useState<PlaybackSpeed>(1)
  const indexRef = useRef(0)

  const seek = useCallback((i: number) => {
    const next = Math.min(last, Math.max(0, i))
    indexRef.current = next
    setIndexState(next)
  }, [last])

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let prev = performance.now()
    let acc = 0
    const tick = (now: number) => {
      acc += now - prev
      prev = now
      const ms = stepMs(steps, speed)
      const adv = Math.floor(acc / ms)
      if (adv > 0) {
        acc -= adv * ms
        const next = Math.min(last, indexRef.current + adv)
        indexRef.current = next
        setIndexState(next)
        if (next >= last) {
          setPlaying(false)
          return
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, steps, last])

  const toggle = useCallback(() => {
    if (!playing && indexRef.current >= last) seek(0)
    setPlaying((p) => !p)
  }, [playing, last, seek])

  return { index, playing, speed, setSpeed, toggle, seek }
}
