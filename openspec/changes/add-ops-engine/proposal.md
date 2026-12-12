# Proposal: add-ops-engine

## Why
Inima produsului: prognoză → recomandare → aprobare → impact. Fără ea, PulseStage e doar o hartă cu un chat. Pitch-ul cere explicit alocare pe capacitate (A), fuziunea surselor (B), calibrare (C), economie de timp pentru organizator (F), siguranță (G) și reguli deterministe (H).

> **Notă pentru orchestrator:** dacă baza e `imbunatatiri-ops`, o mare parte există deja în `backend/ops.py` și `backend/sim.py`. Verifică fiecare sarcină și deleagă doar ce lipsește sau ce nu respectă contractele.

## What Changes
- Ceasul festivalului (simulat, avansat din panou; rulare automată opțională).
- Evoluția „reală” simulată a ocupării (model + abatere pe zonă + zgomot cu seed) pentru demo.
- Prognoză +15/+30/+60 cu interval și surse; densitate; timp până la pragul critic.
- Calibrare: `forecast_log`, MAE pe fereastră, bias pe zonă.
- Alocare pe capacitate (`/api/allocate`) și folosirea ei în chat (tool `recommend_zone` + fallback).
- Motor de reguli → recomandări (redirect, staff, open_gate, open_counter, playbook, schedule ca ultimă instanță) cu deduplicare.
- Decizii: aprobare/respingere, efecte aplicate, notificare publică, Decision Log cu timp de reacție.
- Triaj din text liber cu deduplicare; dispecerat medical crowd-aware; cerere discretă de ajutor; rute care evită coridorul de urgență.
- Rezumat de tură, raport post-eveniment (JSON + Markdown).
- **Nou față de `imbunatatiri-ops`:** recalibrarea automată a lui `compliance_rate` din efectul real al redirecționărilor aprobate (ocupare observată vs prognoza fără decizie), afișată în panou.
- **Nou:** sursa „contoare staff” (din `add-staff-app`) intră în fuziune: când există un contor manual recent (< 10 min), el ajustează ocuparea observată, cu pondere configurabilă.

## Ce NU se schimbă
Principiul „regulile decid, LLM-ul explică”. Contractele din `data-contracts`.

## Impact
`backend/services/ops.py`, `backend/services/sim.py`, `routers/admin.py`, `routers/public.py`, teste. Contracte: Recommendation, DecisionLog, ZoneForecast (deja definite).
