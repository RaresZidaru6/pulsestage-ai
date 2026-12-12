# Proposal: pwa-offline-resilience

## Why
La festival semnalul cade exact în vârf. Pitch-ul (J) promite PWA cu mod offline: hartă, program, ultima stare marcată cu vechimea, rapoarte în coadă, fallback pentru LLM și rețea. E și o asigurare pentru demo: dacă pică Wi-Fi-ul sălii, aplicația merge.

## What Changes
- Service worker generat la build: `vite-plugin-pwa` (Workbox), dacă e compatibil cu Vite din repo; altfel SW scris manual (există un `public/sw.js` minimal pe ramura `imbunatatiri-ops`).
- Precache pentru shell, fonturi, ilustrații, hărți. Runtime: `StaleWhileRevalidate` pentru `/api/forecast`, `NetworkFirst` (timeout 3 s) pentru `/api/state`, fără cache pentru `/api/admin/*`, `/api/help`, `/api/chat`.
- Ultima stare în IndexedDB (nu doar localStorage), cu timestamp; banner „Ești offline · date de acum X min” animat.
- Chat offline: răspunsuri locale din ultima stare (zonele cele mai libere, programul), marcate „offline”.
- Ajutor discret offline: mesaj clar „Nu am semnal. Mergi la cel mai apropiat membru staff sau sună la 112”, plus cererea pusă în coadă și trimisă automat la reconectare.
- Prompt de instalare („Adaugă pe ecranul principal”) discret, după a doua vizită; manifest cu iconițe PNG 192/512 generate din favicon.
- Actualizări: toast „Versiune nouă disponibilă · Reîncarcă”.

## Ce NU se schimbă
Comportamentul online. Datele private nu se pun în cache.

## Impact
`Frontend/vite.config.ts`, `Frontend/public/**`, `Frontend/src/lib/offline/**`, `Frontend/src/main.tsx`.
