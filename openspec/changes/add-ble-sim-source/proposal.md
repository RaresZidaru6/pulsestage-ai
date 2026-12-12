# Proposal: add-ble-sim-source (IDEAS #8, aprobat 2026-12-13)

## Why
Fuziunea surselor e mai convingătoare cu o a patra sursă: contoare BLE simulate pe 2 zone, cu zgomot și întârziere realiste.

## What Changes
- Sursă `ble_sim` în simulare (2 zone configurabile în `data/zones.json` prin câmpul aditiv `sources`), cu zgomot gaussian determinist (seed) și întârziere 60–120 s.
- Fuziune ponderată în prognoză (pondere mai mică decât contoarele staff), raportată în `sources` și în starea surselor de date.
- Etichetată clar „simulat” în dashboard (principiul onestității).

## Ce NU se schimbă
Bucla, principiile §3. Regulile rămân deterministe.

## Contracte
Adaugă doar câmpuri (`sources[]` cu `kind: "ble_sim"`). Nu rupe nimic.

## Impact
backend-engineer: `services/sources/ble_sim.py` + fuziunea din `services/ops.py`; db-engineer: câmpul în `data/zones.json`; admin-dashboard-engineer: chip-ul de sursă.
