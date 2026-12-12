import { Monitor, Moon, Sun } from 'lucide-react'
import { Segmented, type SegmentedOption } from './Segmented'
import { useTheme, type ThemePreference } from './themeCore'

const OPTIONS: ReadonlyArray<SegmentedOption<ThemePreference>> = [
  { value: 'day', label: 'Zi', icon: <Sun size={16} aria-hidden="true" /> },
  { value: 'system', label: 'Sistem', icon: <Monitor size={16} aria-hidden="true" /> },
  { value: 'night', label: 'Noapte', icon: <Moon size={16} aria-hidden="true" /> },
]

/** Comutator de tema (Day / Sistem / Night), persistent in localStorage. */
export function ThemeToggle({ className }: { className?: string }) {
  const { preference, setPreference } = useTheme()
  return <Segmented options={OPTIONS} value={preference} onChange={setPreference} ariaLabel="Temă" className={className} />
}
