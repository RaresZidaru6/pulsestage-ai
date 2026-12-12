# Proposal: add-explorer-badge (IDEAS #9, aprobat 2026-12-13)

## Why
Stimul de adopție: cine urmează recomandările ajută la distribuirea mulțimii. Insigna face efectul vizibil, fără premii reale.

## What Changes
- Insignă „Explorer” cu 3 niveluri, calculată LOCAL în aplicație (ai urmat o recomandare = ai ales zona recomandată în 15 min); nimic nu se trimite nominal la server.
- Animație discretă la deblocare (reduced-motion respectat).
- În simulare, rata de respectare legată de stimul e un parametru explicit, raportat ca ipoteză (onestitate).

## Ce NU se schimbă
Fără conturi, fără clasamente publice, fără premii. Principiile §3.

## Contracte
Nu atinge contracte.

## Impact
frontend-engineer: `src/lib/badges.ts`; ux-motion-designer: insigna; backend-engineer: parametrul din simulare.
