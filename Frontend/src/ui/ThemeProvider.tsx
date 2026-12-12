import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ThemeContext,
  applyTheme,
  readPreference,
  resolveTheme,
  systemTheme,
  writePreference,
  type ResolvedTheme,
  type ThemeContextValue,
  type ThemePreference,
} from './themeCore'

/** Tema Day/Night: urmeaza `prefers-color-scheme`, cu comutator persistent in localStorage. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference)
  const [system, setSystem] = useState<ResolvedTheme>(systemTheme)

  const theme: ResolvedTheme = preference === 'system' ? system : preference

  useLayoutEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSystem(media.matches ? 'night' : 'day')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const setPreference = useCallback((value: ThemePreference) => {
    writePreference(value)
    setPreferenceState(value)
  }, [])

  const toggle = useCallback(() => {
    setPreference(resolveTheme(preference) === 'night' ? 'day' : 'night')
  }, [preference, setPreference])

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, theme, setPreference, toggle }),
    [preference, theme, setPreference, toggle],
  )

  return <ThemeContext value={value}>{children}</ThemeContext>
}
