# Tasks: pwa-offline-resilience

## 1. Service worker
- [x] 1.1 Verifică compatibilitatea `vite-plugin-pwa` cu versiunea Vite din repo; alege plugin sau SW manual și notează decizia în design
- [x] 1.2 Precache + strategiile runtime de mai sus; nimic privat în cache (test)
- [x] 1.3 Toast pentru versiune nouă

## 2. Date offline
- [x] 2.1 Ultima stare și prognoza în IndexedDB, cu timestamp; banner de vechime
- [x] 2.2 Chat local offline din ultima stare
- [x] 2.3 Coadă pentru cererile de ajutor și planuri, trimise la reconectare (idempotent)

## 3. Instalare
- [x] 3.1 Manifest complet, iconițe 192/512 (PNG) și maskable; prompt după a doua vizită

## 4. Verificare
- [x] 4.1 E2E offline (Playwright `context.setOffline(true)`): pornire din cache, harta și programul merg, banner corect
- [ ] 4.2 Lighthouse PWA installable = da (dacă rularea locală e posibilă)
