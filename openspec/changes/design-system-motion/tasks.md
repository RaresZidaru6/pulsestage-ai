# Tasks: design-system-motion

## 1. Fundație
- [x] 1.1 Instalează `motion`, `@fontsource-variable/inter`, `@fontsource-variable/space-grotesk`; verifică compatibilitatea cu React 19 și Vite din repo
- [x] 1.2 `styles/tokens.css` (Day + Night), `styles/base.css` (reset, tipografie, focus), `ThemeProvider` cu `prefers-color-scheme` + comutator persistent
- [x] 1.3 `ui/motion.ts`: tokenii de mișcare + `MotionConfig reducedMotion="user"`

## 2. Componente
- [x] 2.1 Button, IconButton, Card, Chip, Badge, Tag, Segmented
- [x] 2.2 BottomNav cu indicator `layoutId`, Tabs
- [x] 2.3 Sheet (drag-to-dismiss, focus trap, Esc), ToastStack (spring, swipe)
- [x] 2.4 Skeleton, ProgressBar animat, AnimatedNumber, LivePulse
- [x] 2.5 Sparkline și ForecastBand (SVG pur, fără librărie de grafice)
- [x] 2.6 EmptyState

## 3. Ilustrații
- [x] 3.1 7 ilustrații SVG proprii (scenă, mâncare, liniște, ajutor, offline, aglomerație, succes), coerente ca stil, < 6 kB fiecare, în ambele teme

## 4. Previzualizare
- [x] 4.1 Pagina `/?ui=preview` (doar în dev) cu toate componentele, în ambele teme și cu reduced-motion simulat

## 5. Verificare
- [x] 5.1 `npx tsc -b; npm.cmd run build; npm.cmd run lint` verzi
- [x] 5.2 Creșterea bundle-ului < 45 kB gzip: JS principal 87,63 kB (față de 78,1 = +9,5 kB), CSS 4,57 kB (+1,6 kB); chunk lazy `motionFeatures` 40,4 kB gzip; preview exclus din producție
- [x] 5.3 Contrast AA verificat pentru textul de bază și butoane, în ambele teme
