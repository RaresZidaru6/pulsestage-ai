import { createContext, useContext } from 'react'

export type ThemePreference = 'system' | 'day' | 'night'
export type ResolvedTheme = 'day' | 'night'

export const THEME_STORAGE_KEY = 'ps.theme'

export function readPreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (value === 'day' || value === 'night' || value === 'system') return value
  } catch {
    /* localStorage indisponibil (mod privat): ramanem pe sistem */
  }
  return 'system'
}

export function writePreference(value: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, value)
  } catch {
    /* ignorat */
  }
}

export function systemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference === 'system' ? systemTheme() : preference
}

export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.dataset.theme = theme
}

/** Apelat inainte de primul render, ca sa nu apara flash de tema gresita. */
export function initTheme(): void {
  applyTheme(resolveTheme(readPreference()))
}

export interface ThemeContextValue {
  preference: ThemePreference
  theme: ResolvedTheme
  setPreference: (value: ThemePreference) => void
  /** Comuta intre Day si Night (iese din modul „sistem”). */
  toggle: () => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme necesita <ThemeProvider>')
  return ctx
}
