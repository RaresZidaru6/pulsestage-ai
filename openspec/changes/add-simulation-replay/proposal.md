# Proposal: add-simulation-replay

## Why
Tabelul „fără vs cu” convinge, dar nu se vede. Un replay animat, cu două hărți heat una lângă alta care rulează seara 18:00–02:00 în 20 de secunde, face rezultatul măsurabil și vizibil, adică exact „rezultat, nu promisiune” din pitch.

## What Changes
- `POST /api/admin/simulation` întoarce opțional `timeline`: pentru fiecare pas de 5 min, densitatea pe zonă în ambele rulări (`include_timeline: true`; contract aditiv).
- În dashboard (tab-ul Simulare): două hărți heat sincronizate („Fără” / „Cu PulseStage”), bară de timp cu play/pauză/scrub, viteză 1×/2×/4×, contoare animate pentru minutele peste prag acumulate până la momentul curent, marcaje pe timeline unde apar diferențele mari.
- Slidere pentru penetrare și respectare, cu re-rulare (debounce) și o diagramă mică „efect vs penetrare” (5 puncte calculate), ca juriul să vadă onest că efectul depinde de adopție.
- Export GIF/WebM? **Nu** (cost mare); doar capturi PNG din canvas pentru slide-uri.

## Ce NU se schimbă
Determinismul și metricile simulării. Ipotezele se afișează lângă rezultate.

## Impact
`backend/services/sim.py` (timeline), `Frontend/src/admin/simulation/**`.
