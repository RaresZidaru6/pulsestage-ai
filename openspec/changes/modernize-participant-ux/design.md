# Design: modernize-participant-ux

## Arhitectura ecranelor (container / view)
```
src/screens/now/NowScreen.container.tsx    ← frontend-engineer (date, hook-uri, acțiuni)
src/screens/now/NowScreen.view.tsx         ← ux-motion-designer (doar props → UI animat)
src/screens/map/…  src/screens/lineup/…  src/screens/chat/…  src/screens/onboarding/…
```
Fiecare view primește doar props tipizate (definite întâi în `*.types.ts`, scris de frontend-engineer în prima sarcină). Așa cele două felii lucrează în paralel fără conflicte.

## Navigare
`BottomNav` cu 4 tab-uri: **Acum** · Asistent · Hartă · Program. Tranziția între tab-uri e direcțională (stânga/dreapta după index) și se reduce la fade când reduced-motion e activ.

## Hartă
- Se păstrează harta existentă. Dacă ideea #1 (hartă vectorială proprie) e aprobată, `FestivalMap` primește prop-ul `variant="vector" | "official"`.
- Ruta animată: polilinie SVG între coordonatele POI-urilor zonelor din rută, `pathLength 0→1` în 600 ms, săgeți la capete.

## Performanță
- Codul hărții e încărcat leneș (`React.lazy`) când tab-ul Hartă e deschis prima dată.
- Animațiile pe liste se opresc peste 30 de elemente (doar fade).

## Proprietate fișiere
- frontend-engineer: `App.tsx`, `hooks/**`, `lib/**`, `screens/**/*.container.tsx`, `screens/**/*.types.ts`
- ux-motion-designer: `components/**`, `screens/**/*.view.tsx`, `ui/**`
