import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/fonts.css'
import '../styles/tokens.css'
import '../styles/base.css'
import '../ui/ui.css'
import { PresentApp } from './PresentApp'
import { MotionProvider } from '../ui/MotionProvider'
import { ThemeProvider } from '../ui/ThemeProvider'
import { initTheme, writePreference, THEME_STORAGE_KEY } from '../ui/themeCore'

// Proiectorul pornește în tema Night, dacă nu s-a ales deja altceva.
if (!window.localStorage.getItem(THEME_STORAGE_KEY)) writePreference('night')
initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <MotionProvider>
        <PresentApp />
      </MotionProvider>
    </ThemeProvider>
  </StrictMode>,
)
