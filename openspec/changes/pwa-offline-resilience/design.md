# Design: pwa-offline-resilience

## Decizii

- **Service worker manual, fără `vite-plugin-pwa`.** Plugin-ul ar adăuga o dependență Workbox care trebuie aliniată la Vite 8 (`vite ^8.4`); riscul de incompatibilitate nu se justifică pentru o strategie de cache de câteva rute. SW-ul e `Frontend/public/sw.js` (copiat ca atare în build).
- **Precache din `index.html`.** La instalare SW citește `/` și precachează `/assets/*` găsite în HTML (lista nu e hardcodată). Bucățile lazy (harta, program) ajung în cache la prima folosire (`cache-first`).
- **Strategii:** shell (navigare) network-first cu fallback la cache; `/assets/*`, `/vendor/*`, `/icons/*` și fișiere statice cache-first; `GET /api/state` și `GET /api/forecast` stale-while-revalidate (conform cererii de implementare; alternativa NetworkFirst cu timeout ar întârzia cu până la 3 s pe rețea slabă).
- **Niciun răspuns privat în cache.** SW-ul nu interceptează `/api/admin/*`, `/api/staff/*`, `/api/help`, `/api/plans`, `/api/chat`, `/api/stream` și cererile cu `Authorization`; testul e2e `niciun răspuns privat nu ajunge în Cache Storage` verifică asta.
- **IndexedDB** (fără dependență, wrapper de ~60 de linii) pentru ultima stare și prognoză (date publice, cu `savedAt`) și pentru coada offline.
- **Coadă idempotentă.** Fiecare cerere de ajutor are `X-Client-Request-Id`; planul are o intrare per client. Intrarea se șterge doar după 2xx sau 4xx definitiv; TTL 6 h. Backend-ul nu deduplică, deci un răspuns pierdut după procesare poate duce la o retrimitere (risc acceptat, de raportat).
- **Iconițe PNG** generate de `Frontend/scripts/gen-icons.mjs` (Node, fără dependențe): `node scripts/gen-icons.mjs` din `Frontend/`.

## Ce NU e acoperit încă

- Lighthouse „installable” (4.2) nu a fost rulat.
