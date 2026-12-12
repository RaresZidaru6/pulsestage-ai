# Tasks: add-realtime-sse

## 1. Server (backend-engineer)
- [x] 1.1 Bus de evenimente în proces (asyncio queues per abonat) + scriere în `events`
- [x] 1.2 `/api/stream` (public) și `/api/admin/stream` (admin), heartbeat, `Last-Event-ID`
- [x] 1.3 Filtrare pe audiență: evenimentele private nu ajung niciodată în stream-ul public (test)
- [x] 1.4 Throttle pentru `forecast.updated`

## 2. Client (frontend-engineer)
- [ ] 2.1 `realtime.ts` (EventSource, backoff, fallback la polling, reconectare)
- [ ] 2.2 `useLiveState()` folosit în `App.tsx`; indicator de conexiune: „Live”, „Reconectare…”, „Offline · acum X min”
- [ ] 2.3 Haptic + toast la `incident.published` critic

## 3. Verificare
- [ ] 3.1 Test e2e: aprobare în admin → toast la participant în ≤ 1,5 s
- [ ] 3.2 Oprirea backend-ului → clientul trece pe polling/offline fără erori în consolă; repornirea → revine la Live
