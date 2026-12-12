# Proposal: add-voice-assistant (IDEAS #5, aprobat 2026-12-13)

## Why
În mulțime e greu de tastat. Dictarea în chat (și citirea răspunsului) face asistentul utilizabil cu mâinile ocupate și arată bine la demo.

## What Changes
- Buton microfon în chat: Web Speech API (`SpeechRecognition`, `lang = ro-RO`), doar unde e suportat (feature detection); altfel butonul nu apare.
- Opțional „Citește răspunsul” cu `speechSynthesis` (voce ro-RO dacă există).
- Fără servicii externe noi și fără stocarea audio; textul trece prin același `/api/chat` (cu fallback determinist).

## Ce NU se schimbă
Bucla, principiile §3, contractul `/api/chat`. Chat-ul text rămâne principal.

## Contracte
Nu atinge contracte.

## Impact
frontend-engineer: `src/lib/speech.ts`, `src/hooks/useSpeech.ts`; ux-motion-designer: butonul animat (stare „ascult”).
