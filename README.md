# PulseStage AI

Asistent live pentru festivaluri: hartă interactivă cu aglomerația pe zone, asistent AI care răspunde din datele live ale festivalului, program de concerte cu detectarea suprapunerilor și alerte în timp real. Organizatorul are un panou de comandă din care schimbă situația, iar schimbarea ajunge în câteva secunde la participanți.

Proiect realizat la **Hackstage București 2026**, track **LIVE & FESTIVALS**.

## Ce face

**Participant** (web, mobile-first)
- **Asistent AI**: întrebări în limba română („unde e cel mai liber bar?”, „când cântă OBSCURA?”). Modelul (Gemini, cu function calling) citește starea live (zone, program, incidente) înainte să răspundă și evidențiază zona recomandată pe hartă.
- **Hartă**: ocuparea și timpul de așteptare pe fiecare zonă, actualizate la ~3,5 s.
- **Program**: lineup-ul cu întârzieri și anulări. Îți salvezi concertele, iar aplicația te avertizează dacă se suprapun.
- **Alerte live**: incidentele publicate de organizator apar imediat.

**Organizator** (`/admin`)
- Controlul ocupării pe fiecare zonă, deschiderea și închiderea zonelor, publicarea de incidente.
- Trei scenarii demo dintr-un click: aglomerație critică pe Main Stage, alertă meteo, întârziere headliner.
- Simulator automat de aglomerație (random walk, tick la 10 s).

## Arhitectură

```
Frontend (React + TS + Vite) ──/api──► Backend FastAPI (:8001) ◄── Panou admin (/admin)
                                           │
                                           ├─ stare în memorie, încărcată din data/*.json
                                           └─ Gemini (function calling) + fallback determinist
```

Există **un singur backend**, iar starea lui e sursa de adevăr pentru aplicație, AI și admin. `POST /api/admin/reset` readuce totul la starea din `data/*.json`.

## Pornire (3 terminale)

```bash
# 1. Backend
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # completează GEMINI_API_KEY (opțional, vezi mai jos)
uvicorn main:app --port 8001 --host 0.0.0.0

# 2. Frontend
cd Frontend
npm install
npm run dev -- --host       # http://localhost:5173 sau http://<IP-laptop>:5173 de pe telefon

# 3. Panou organizator
# deschide http://localhost:8001/admin
```

Fără `GEMINI_API_KEY`, chat-ul răspunde dintr-un **fallback determinist** construit din starea live (zonele cele mai libere, întârzieri, alerte critice). Demo-ul merge și fără internet: panoul admin are librăriile locale în `vendor/`.

## API

| Metodă | Endpoint | Rol |
|---|---|---|
| GET | `/api/state` | zone + lineup + incidente |
| GET | `/api/health` | starea serverului și dacă LLM-ul e configurat |
| POST | `/api/chat` | `{message, user_location}` → `{reply, highlight_zone, cards, alert_level}` |
| POST | `/api/admin/zones/{id}` | ocupare / status zonă |
| POST | `/api/admin/incidents` | incident nou |
| POST | `/api/admin/scenarios/{saturate-main,weather-alert,headliner-delay}` | scenarii demo |
| POST | `/api/admin/simulator/tick` | actualizare ocupare `[{id, capacity_percent}]` |
| POST | `/api/admin/reset` | reset la datele inițiale |

## Ce e simulat (sincer)

- **Toate datele sunt mock** (`data/*.json`). Nu există senzori, ticketing sau GPS reale. Ocuparea vine din panoul admin sau din simulator.
- **Timpii de așteptare** sunt calculați printr-o formulă simplă din procentul de ocupare, nu măsurați.
- **AI-ul nu ia decizii**: formulează răspunsuri pe baza datelor returnate de tool-uri. Scenariile și pragurile sunt reguli deterministe.
- Starea e ținută în memorie: la repornirea serverului se pierde.

## Roadmap

- Prognoză de aglomerație (+15/+30/+60 min) din planurile agregate anonim ale participanților.
- Alocare pe capacitate: recomandările distribuie publicul între zone, în loc să trimită pe toată lumea în același loc liber.
- Fuziune cu surse reale (scanări la porți, contoare staff) și calibrare continuă.
- Coadă de recomandări pentru organizator cu aprobare om-în-buclă și Decision Log.
- PWA cu mod offline pentru participanți.

## Echipă

<!-- completați numele și rolurile -->
