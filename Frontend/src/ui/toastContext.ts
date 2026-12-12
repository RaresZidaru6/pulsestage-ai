import { createContext, useContext } from 'react'

export type ToastTone = 'info' | 'success' | 'warning' | 'critical'

export interface ToastInput {
  title: string
  description?: string
  tone?: ToastTone
  /** Durata in ms (implicit 5000; 8000 pentru critic). 0 = ramane pana e inchis. */
  duration?: number
  action?: { label: string; onClick: () => void }
}

export interface ToastApi {
  push: (toast: ToastInput) => string
  dismiss: (id: string) => void
  clear: () => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast necesita <ToastStack>')
  return ctx
}
