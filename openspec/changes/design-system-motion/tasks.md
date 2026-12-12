# Tasks: design-system-motion

## 1. Fundație
- [ ] 1.1 Instalează `motion`, `@fontsource-variable/inter`, `@fontsource-variable/space-grotesk`; verifică compatibilitatea cu React 19 și Vite din repo
- [ ] 1.2 `styles/tokens.css` (Day + Night), `styles/base.css` (reset, tipografie, focus), `ThemeProvider` cu `prefers-color-scheme` + comutator persistent
- [ ] 1.3 `ui/motion.ts`: tokenii de mișcare + `MotionConfig reducedMotion="user"`

## 2. Componente
- [ ] 2.1 Button, IconButton, Card, Chip, Badge, Tag, Segmented
- [ ] 2.2 BottomNav cu indicator `layoutId`, Tabs
- [ ] 2.3 Sheet (drag-to-dismiss, focus trap, Esc), ToastStack (spring, swipe)
- [ ] 2.4 Skeleton, ProgressBar animat, AnimatedNumber, LivePulse
- [ ] 2.5 Sparkline și ForecastBand (SVG pur, fără librărie de grafice)
- [ ] 2.6 EmptyState

## 3. Ilustrații
- [ ] 3.1 7 ilustrații SVG proprii (scenă, mâncare, liniște, ajutor, offline, aglomerație, succes), coerente ca stil, < 6 kB fiecare, în ambele teme

## 4. Previzualizare
- [ ] 4.1 Pagina `/?ui=preview` (doar în dev) cu toate componentele, în ambele teme și cu reduced-motion simulat

## 5. Verificare
- [ ] 5.1 `npx tsc -b; npm.cmd run build; npm.cmd run lint` verzi
- [ ] 5.2 Creșterea bundle-ului < 45 kB gzip (raportează cifra din output-ul build-ului)
- [ ] 5.3 Contrast AA verificat pentru textul de bază și butoane, în ambele teme
