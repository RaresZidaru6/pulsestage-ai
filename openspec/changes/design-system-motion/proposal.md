# Proposal: design-system-motion

## Why
UI-ul actual e funcțional, dar arată ca un prototip: CSS scris ad-hoc, nicio animație, fără stări de încărcare, fără ilustrații. La un hackathon, juriul judecă din primele 10 secunde. Vrem un UX **modern, curat, cu animații fine** care să comunice „live” (pulsul festivalului) fără să încarce interfața și fără să afecteze performanța sau accesibilitatea.

## What Changes
- **Design tokens** (CSS custom properties) în `Frontend/src/styles/tokens.css`: culori, tipografie, spațieri, raze, umbre, z-index, durate și curbe de animație. Două teme: **Day** (implicită, curată, luminoasă) și **Night** (pentru seara de festival; urmează `prefers-color-scheme` și are comutator manual).
- **Tipografie locală**: `@fontsource-variable/inter` (text) + `@fontsource-variable/space-grotesk` (titluri și cifre), fără CDN.
- **Motion** (`motion`, import din `motion/react`) pentru animații declarative: tranziții de tab, sheet cu drag, stivă de alerte, indicator de navigare care alunecă, cifre animate.
- **Bibliotecă de componente** în `Frontend/src/ui/`: `Button`, `IconButton`, `Card`, `Chip`, `Badge`, `Tag`, `Sheet` (bottom sheet, drag-to-dismiss), `Toast` + `ToastStack`, `Tabs`/`BottomNav` (indicator cu `layoutId`), `Skeleton`, `ProgressBar`, `AnimatedNumber`, `Sparkline` (SVG), `ForecastBand` (SVG, prognoză cu interval), `EmptyState`, `LivePulse`, `Segmented`.
- **Ilustrații proprii** în `Frontend/src/assets/illustrations/` (SVG desenat în cod, stil „flat + gradient blând”, paleta din tokens): scenă, mâncare, liniște, ajutor, offline, aglomerație, succes. **Fără imagini de pe internet, fără personaje sau branduri cunoscute.**
- **Pagină de prezentare** a componentelor la `/?ui=preview` (doar în dev), pentru review vizual rapid.
- `prefers-reduced-motion`: toate animațiile se reduc la fade scurt sau dispar.

## Ce NU se schimbă
Funcționalitatea și textele existente; componentele vechi rămân până sunt migrate în `modernize-participant-ux`.

## Impact
Dependențe noi: `motion`, `@fontsource-variable/inter`, `@fontsource-variable/space-grotesk`. Fișiere: `Frontend/src/ui/**`, `Frontend/src/styles/**`, `Frontend/src/assets/**`. Bundle: țintă < +45 kB gzip.
