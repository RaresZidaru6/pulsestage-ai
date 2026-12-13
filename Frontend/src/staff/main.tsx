import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/fonts.css'
import '../styles/tokens.css'
import '../styles/base.css'
import '../ui/ui.css'
import './staff.css'
import App from './App.tsx'
import { MotionProvider } from '../ui/MotionProvider.tsx'
import { ThemeProvider } from '../ui/ThemeProvider.tsx'
import { THEME_STORAGE_KEY, initTheme, writePreference } from '../ui/themeCore.ts'

// Staff pornește în tema Night (folosire în întuneric), dacă nu s-a ales deja altceva.
if (!window.localStorage.getItem(THEME_STORAGE_KEY)) writePreference('night')
initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <MotionProvider>
        <App />
      </MotionProvider>
    </ThemeProvider>
  </StrictMode>,
)
