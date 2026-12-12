# Tasks: add-vector-map

## 1. Geometrie și componentă (ux-motion-designer)
- [x] 1.1 `src/data/vectorMap.ts`: forme, etichete și coordonate pentru toate zonele din `data/zones.json`
- [x] 1.2 `VectorMap` SVG: zone, căi, strat de aglomerație, pin-uri, rută animată, reduced-motion
- [x] 1.3 Variantă compactă pentru heatmap-ul din dashboard (aceeași geometrie)

## 2. Integrare (frontend-engineer)
- [ ] 2.1 Comutator „Hartă vectorială / Hartă oficială”, persistent local; implicit vectorială
- [ ] 2.2 Test de geometrie (fiecare zonă are formă)

## 3. Verificare
- [ ] 3.1 `cd Frontend; npx tsc -b; npm.cmd run build; npm.cmd run lint` verzi; e2e de hartă verde
