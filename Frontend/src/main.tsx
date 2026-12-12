import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './index.css'
import App from './App.tsx'
import { MotionProvider } from './ui/MotionProvider.tsx'
import { ThemeProvider } from './ui/ThemeProvider.tsx'
import { initTheme } from './ui/themeCore.ts'

initTheme()

// Pagina de previzualizare a design system-ului exista doar in dev (/?ui=preview).
const showPreview = import.meta.env.DEV && new URLSearchParams(window.location.search).get('ui') === 'preview'
const Preview = showPreview ? lazy(() => import('./ui/preview/Preview.tsx')) : null

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <MotionProvider>
        {Preview ? (
          <Suspense fallback={null}>
            <Preview />
          </Suspense>
        ) : (
          <App />
        )}
      </MotionProvider>
    </ThemeProvider>
  </StrictMode>,
)
