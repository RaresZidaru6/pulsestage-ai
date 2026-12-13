# Tasks: add-simulation-replay

## 1. Backend
- [x] 1.1 `include_timeline` în simulare; dimensiune < 300 kB pentru 9 zone × 96 pași; test de determinism pe timeline

## 2. Dashboard
- [x] 2.1 Două hărți heat sincronizate + timeline cu play/pauză/scrub/viteză
- [x] 2.2 Contoare animate (minute peste prag acumulate) și marcaje de diferență
  - Stare: pragurile (2,5 / 3,0 pers/m²) și ariile sunt oglinda `config.py`; verificat că totalul din browser coincide cu `minutes_critical` al serverului (indicatorul din replay).
- [x] 2.3 Slidere penetrare/respectare + diagramă „efect vs penetrare” (5 rulări, cu loader)
  - Stare: slidere penetrare, respectare (din seed implicit) și stimul Explorer („ipoteză”, 0–0,3) relansează simularea cu debounce 400 ms; curba SVG (5 rulări, loader, două panouri: minute critice și persoane-minute) cu notă de onestitate și `params`/`assumptions` afișate. Verificat în browser pe 8073: parametrii și rezultatul se schimbă, fără erori în consolă.
- [x] 2.4 Buton „Captură PNG” pentru slide-uri (SVG compus, scală 2×, fără dependențe)

## 3. Verificare
- [ ] 3.1 Replay la 60 fps pe laptop obișnuit (fără jank vizibil); reduced-motion = fără autoplay
