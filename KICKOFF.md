# Prompt de pornire pentru Claude Code

Pornește Claude Code în rădăcina repository-ului, cu **Opus** ca model principal (`/model opus`), și lipește promptul de mai jos (sau rulează `/orchestrate`).

---

Ești orchestratorul upgrade-ului **PulseStage v2**. Citește întâi `CLAUDE.md`, `openspec/ROADMAP.md`, `openspec/IDEAS.md` și specificațiile din `openspec/`.

Reguli scurte (detaliile sunt în CLAUDE.md):
- **Tu nu scrii cod.** Planifici, delegi, verifici, integrezi. Codul îl scriu subagenții din `.claude/agents/` (toți pe Sonnet), lansați **în paralel**, fiecare în worktree propriu, cu fișiere deținute care nu se suprapun.
- **Nu schimbi ideea proiectului** (bucla participant → plan → agregat → prognoză → recomandare → aprobare umană → notificare → impact) și nu ștergi funcționalitate existentă.
- Ai acces la tot: poți rula comenzi, instala dependențe gratuite, căuta documentație pe internet (Motion, OpenSpec, FastAPI, Vite, Playwright).
- **Lucrezi independent** pe tot ce e în `openspec/changes/`. **Întrebi înainte** (cu `AskUserQuestion`, grupat) doar pentru: idei noi (le treci întâi în `IDEAS.md`), ștergeri, schimbări care rup contractele, servicii plătite sau chei, merge în `main`.
- După fiecare val: porțile de calitate (CLAUDE.md §4.5) și review. Nu treci mai departe cu ceva roșu.

Pornește cu Valul 0 din `openspec/ROADMAP.md`. În același mesaj în care pui întrebările despre idei, lansează deja pachetele din Valul 1; nu aștepta răspunsul ca să începi.

La final: PR `upgrade/v2 → main` și un rezumat de 10 rânduri pentru mine.

---

## Sfaturi
- Dacă sesiunea devine lungă, folosește `/compact`: starea e păstrată în `openspec/` (bife, ROADMAP), deci orchestratorul poate continua cu `/orchestrate continuă`.
- Ca să vezi subagenții care rulează: `/agents`.
- Pentru permisiuni mai puține de confirmat, pornește cu modul „accept edits” (Shift+Tab) sau configurează permisiunile în `.claude/settings.json`. Comenzile git distructive (`push --force`, `reset --hard` pe `main`) rămân interzise prin CLAUDE.md.
