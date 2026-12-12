# PulseStage AI: context de proiect

(Echivalentul `config.yaml` pentru versiunile OpenSpec care citesc `project.md`.)

## Scop
Transformăm dorințele individuale ale participanților la festival în prognoză de aglomerație și în decizii operaționale pentru organizator, cu aprobare om-în-buclă. Demo live cu date simulate.

## Interfețe
- Aplicația participantului (PWA, mobile-first): asistent AI, hartă cu aglomerație și prognoză, program cu suprapuneri și alerte, „găsește loc fără coadă”, ajutor discret.
- Panoul organizatorului (desktop): prognoză pe zone, coadă de recomandări Aprobă/Respinge, Decision Log, triaj, simulare, rezumat de tură, raport post-eveniment.
- Interfața de staff (telefon): contoare +/−, raportare rapidă (inclusiv vocală), sarcini primite.

## Tech stack
React 19, TypeScript strict, Vite; FastAPI, Pydantic v2; SQLite + SQLModel; Gemini (opțional) cu fallback determinist.

## Convenții
Vezi `CLAUDE.md` §3 și §6. UI în română cu diacritice corecte (ș, ț cu virgulă).

## Constrângeri
Hackathon, timp limitat. Fără ML real, GPS real sau integrări externe obligatorii; simulări deterministe cu seed. Fără CDN-uri la runtime. Totul pornește pe Windows.
