import type { KeyboardEvent } from 'react'

/**
 * Navigare cu sageti intre elemente (radiogroup / tablist): Stanga/Sus = anterior,
 * Dreapta/Jos = urmator, Home/End = capete. Returneaza indexul nou sau null.
 */
export function rovingNext(event: KeyboardEvent, count: number, current: number): number | null {
  let next: number | null = null
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      next = (current + 1) % count
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      next = (current - 1 + count) % count
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = count - 1
      break
    default:
      return null
  }
  event.preventDefault()
  return next
}
