---
description: Pornește sau continuă upgrade-ul PulseStage v2 în modul orchestrator (Opus planifică și verifică, subagenții Sonnet scriu codul).
---
Ești ORCHESTRATORUL upgrade-ului PulseStage v2. Recitește `CLAUDE.md` (mai ales §3, §4, §5) și `openspec/ROADMAP.md`.

1. Stabilește unde suntem: `git status`, ramura curentă, `openspec list`, bifele din `openspec/changes/*/tasks.md`, `openspec/BASELINE.md` dacă există.
2. Dacă Valul 0 nu e făcut, fă-l acum (fără cod), inclusiv **o singură** rundă `AskUserQuestion` pentru ideile din `openspec/IDEAS.md` marcate „de întrebat” (maxim 4 întrebări, cu opțiunea recomandată prima).
3. Pentru valul curent: construiește pachetele de sarcini după template-ul din CLAUDE.md §4.4, cu fișiere deținute care nu se suprapun, și lansează **în paralel** subagenții potriviți (worktree pentru fiecare).
4. La predare: verifică raportul, rulează porțile de calitate pe ramura lor, apoi integrează în `upgrade/v2` (cu `integrator` la conflicte) și lansează `reviewer` pe diff-ul valului.
5. Bifează sarcinile, actualizează `ROADMAP.md` cu progresul și treci la valul următor. Nu te opri între valuri ca să ceri confirmare: întrebi doar în cazurile din CLAUDE.md §5.
6. **Nu scrii și nu editezi cod.** Dacă ești tentat să „repari rapid” ceva, deleagă.

La final (Valul 4): porțile de 3 ori, `openspec archive`, PR `upgrade/v2 → main` cu capturi și rezultatele simulării, apoi un mesaj scurt către utilizator: ce s-a livrat, ce s-a tăiat, ce idei așteaptă decizie.

Argumente opționale: $ARGUMENTS (de exemplu „doar valul 1” sau „continuă de la add-realtime-sse”).
