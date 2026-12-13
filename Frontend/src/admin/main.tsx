import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/fonts.css'
import '../styles/tokens.css'
import '../styles/base.css'
import '../index.css'
import '../ui/ui.css'
import { AdminApp } from './AdminApp'
import { MotionProvider } from '../ui/MotionProvider'
import { ThemeProvider } from '../ui/ThemeProvider'
import { initTheme } from '../ui/themeCore'

initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <MotionProvider>
        <AdminApp />
      </MotionProvider>
    </ThemeProvider>
  </StrictMode>,
)
