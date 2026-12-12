# Proposal: add-vector-map (IDEAS #1, aprobat 2026-12-13)

## Why
Harta actuală e o imagine a unui alt festival (risc de branding) și nu se poate anima. O hartă vectorială desenată în cod, aliniată cu zonele din backend, permite heatmap, rute desenate și pin-uri animate.

## What Changes
- Componentă `VectorMap` (SVG pur, fără librării): forma fiecărei zone, etichete, căile din `links`, strat de aglomerație, rută animată (stroke-dashoffset), respectă reduced-motion.
- Geometria în `Frontend/src/data/vectorMap.ts`, cheiată pe `zone.id` din `data/zones.json`; test că fiecare zonă din seed are formă.
- Hartă implicită = vectorială; imaginea actuală rămâne opțiunea „Hartă oficială” (comutator în setări/hartă).
- Folosită de aplicația participantului și refolosită de heatmap-ul din dashboard.

## Ce NU se schimbă
Bucla, principiile din CLAUDE.md §3, contractele JSON (nu se atinge niciun câmp). `FestivalMap.tsx` rămâne disponibil.

## Contracte
Nu atinge contracte înghețate.

## Impact
ux-motion-designer: `src/components/VectorMap/**`, `src/data/vectorMap.ts`. frontend-engineer: comutatorul și legarea datelor.
