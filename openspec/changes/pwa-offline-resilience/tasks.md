# Tasks: pwa-offline-resilience

## 1. Service worker
- [ ] 1.1 Verifică compatibilitatea `vite-plugin-pwa` cu versiunea Vite din repo; alege plugin sau SW manual și notează decizia în design
- [ ] 1.2 Precache + strategiile runtime de mai sus; nimic privat în cache (test)
- [ ] 1.3 Toast pentru versiune nouă

## 2. Date offline
- [ ] 2.1 Ultima stare și prognoza în IndexedDB, cu timestamp; banner de vechime
- [ ] 2.2 Chat local offline din ultima stare
- [ ] 2.3 Coadă pentru cererile de ajutor și planuri, trimise la reconectare (idempotent)

## 3. Instalare
- [ ] 3.1 Manifest complet, iconițe 192/512 (PNG) și maskable; prompt după a doua vizită

## 4. Verificare
- [ ] 4.1 E2E offline (Playwright `context.setOffline(true)`): pornire din cache, harta și programul merg, banner corect
- [ ] 4.2 Lighthouse PWA installable = da (dacă rularea locală e posibilă)
