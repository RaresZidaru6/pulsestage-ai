# Proposal: add-i18n-en (IDEAS #6, aprobat 2026-12-13)

## Why
Festivalurile au public internațional.

## What Changes
- i18n ușor, fără librărie grea: dicționare `ro.ts` (implicit) și `en.ts`, hook `useT()`, comutator RO/EN persistent local; limba inițială din `navigator.language`.
- Doar aplicația participantului (dashboard și staff rămân în română).
- Chat-ul trimite limba (câmp aditiv `lang` la `/api/chat`); fallback-ul determinist răspunde în engleză când `lang = "en"`.
- Test care pică dacă o cheie lipsește din `en.ts`.

## Ce NU se schimbă
Româna rămâne limba implicită. Principiile §3.

## Contracte
Adaugă câmpul opțional `lang` la `/api/chat`.

## Impact
frontend-engineer: `src/i18n/**`; ux-motion-designer: textele din view-uri prin `useT()`; backend-engineer: fallback EN.
