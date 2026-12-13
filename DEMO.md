# Demo PulseStage AI

Ghid pentru prezentare: cele 4 scenarii pas cu pas, cu butoanele și endpoint-urile **din cod**, plan B și limitele. Totul rulează local, pe date simulate.

> **Stare la scriere:** noul panou (`/admin`) are funcțional doar tab-ul **Operațiuni**. Tab-urile Decision Log, Incidente, Ajutor, Simulare și Rapoarte sunt marcate „în curând”. Pentru ele, demo-ul folosește API-ul (`/docs`) sau panoul vechi. Scenariile se lansează din **paleta Ctrl+K**, nu din butoane vizibile în pagină.

---

## 1. Înainte de demo (checklist de prezentare)

Fă asta cu 30 de minute înainte, nu în ultimul minut.

1. **Rețea.** Hotspot de pe telefon sau router dedicat. Laptopul și telefonul trebuie să fie pe **aceeași rețea**. Rulează `ipconfig` și notează IPv4-ul adaptorului Wi-Fi (sau citește-l din mesajul de pornire).
2. **Pornire și verificare.**
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\start.ps1
   ```
   Apoi, într-un al doilea terminal: `Invoke-RestMethod http://localhost:8001/api/health`. Răspunsul trebuie să fie OK.
3. **PIN.** Dacă ai setat `ADMIN_PIN` în `backend/.env`, ai PIN-ul la îndemână. Dacă e gol, panoul se deschide direct (mod demo).
4. **Stare curată.** Ca să pornești de la zero, vezi secțiunea „Reset” de mai jos.
5. **Ecran.** Laptop pe ecran extins sau proiector. Telefonul pe `http://IP-LAN:5173`, cu aplicația deja încărcată (o dată, înainte de public).
6. **Liniște.** Notificările oprite pe laptop și pe telefon (Focus / Nu deranja). Luminozitate maximă pe telefon. Încărcător conectat.
7. **Rezervă.** Înregistrare video a celor 4 scenarii, pe disc, deschisă într-un tab separat.
8. **Tab-uri deschise dinainte:** `http://localhost:8001/admin`, `http://localhost:8001/docs`, `http://localhost:8001/staff`.
9. **Test final.** Rulează scenariul 1 o dată, apoi resetează.

**Reset (între repetiții):** cu `ADMIN_PIN` gol, în `http://localhost:8001/docs` rulează `POST /api/admin/reset` („Try it out” → „Execute”). Cu PIN setat, folosește PowerShell cu token (vezi scenariul 4). Repornirea serverului **nu** resetează starea, fiindcă datele sunt salvate.

---

## 2. Pornire

Din rădăcina repo-ului, în PowerShell (Windows 5.1 sau 7):

```powershell
npm.cmd run demo
```

Echivalent direct, dacă npm nu e disponibil:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\start.ps1
```

Opțiuni: `-Dev` (Vite în modul dezvoltare, cu reîncărcare) și `-CheckOnly` (doar verificări, nu pornește nimic). Pe Linux și macOS: `sh scripts/start.sh` (cu `--dev` sau `--check`).

Adrese, cu `IP` = IP-ul din LAN:

| Ce | Adresă |
|---|---|
| Aplicația participantului | `http://IP:5173` |
| Panoul organizatorului | `http://IP:8001/admin` |
| Panoul vechi (rezervă) | `http://IP:8001/admin/legacy` |
| Interfața de staff | `http://IP:8001/staff` |
| Documentația API | `http://IP:8001/docs` |

Pe laptop folosește `localhost` în loc de `IP`.

---

## 3. Scenariile

### Scenariul 1: aglomerație → recomandare → aprobare → notificare → Decision Log

**Ce spui:** „Participanții nu văd doar o hartă. Sistemul vede aglomerația, propune o măsură, iar eu decid.”

1. Pe laptop, deschide `http://localhost:8001/admin` (introdu PIN-ul, dacă e cazul).
2. Pe telefon, deschide aplicația, la secțiunea **Acum**. Ar trebui să vezi „Nicio alertă activă”.
3. Apasă **Ctrl+K** și scrie `saturat`. Alege **„Scenariu: Main Stage saturat”** și apasă Enter.
   - Efect real: Main Stage și Bar Central trec la 95%, respectiv 91%. Se publică imediat un incident public de aglomerație (vezi limitele).
4. Apasă **Ctrl+K**, scrie `ceas` și alege **„Avansează ceasul +5 min”**. Avansarea rulează regulile și generează recomandări.
   - Dacă nu apare nimic în „Recomandări de aprobat”, repetă pasul sau rulează `POST /api/admin/evaluate` din `/docs`.
5. În **Recomandări de aprobat** arată: titlul, pașii de playbook și „Anunțul către public”. Recomandarea cu eticheta „ultima instanță” este cea care ajustează programul artiștilor. Principiul e că programul se schimbă ultimul.
6. Editează anunțul dacă vrei. Apoi apasă **Aprobă** sau tasta **A** (recomandarea trebuie să fie selectată; **J/K** trec între recomandări, **R** respinge).
   - Nimic nu se aplică înainte de aprobare, cu excepția incidentului de la pasul 3 (vezi limitele).
7. Pe telefon, în **Acum**, apare alerta nouă („1 alertă activă”). Notificarea vine din aplicație, nu prin push.
8. **Decision Log:** în panou tab-ul este „în curând”. Arată-l prin API: în `/docs`, rulează `GET /api/admin/decisions`. Fiecare aprobare apare ca intrare nouă, cu cine a decis și ce efecte a avut.

Dacă la pasul 7 nu apare alerta, reîncarcă aplicația și spune asta. Nu presupune că mergea.

### Scenariul 2: alertă meteo și întârziere headliner

**Ce spui:** „Un eveniment din afară se transformă într-o informație clară pentru fiecare participant.”

1. Pe laptop, în `/admin`, apasă **Ctrl+K** și alege **„Scenariu: alertă meteo”**.
   - Efect real: Main Stage se închide temporar și se publică un incident critic.
2. Apasă **Ctrl+K** și alege **„Scenariu: întârziere headliner”**.
   - Efect real: artistul headliner de pe Main Stage primește o întârziere de 30 de minute, iar incidentul se publică.
3. Pe telefon, deschide **Program**. Concertul întârziat apare cu ora nouă și cu eticheta „Întârziat 30 min (ora contractată …)”.
4. Pe telefon, în **Acum**, apar alertele active.

**Ce NU afirmi** (nu e confirmat în cod): că ai primi o alertă personală doar pentru concertele tale salvate, cu ora corectă. În versiunea actuală, alerta este generală și ora nouă se vede în Program. Dacă juriul întreabă, spune exact asta.

### Scenariul 3: ajutor discret, triaj și ETA

**Ce spui:** „Cererea de ajutor e privată. Staff-ul o vede, iar participantul știe când ajunge ajutorul.”

1. Pe telefon, apasă **Ajutor discret** (în bara aplicației).
2. Alege tipul (medical, securitate sau altceva), apoi zona, și confirmă. Textul de confirmare spune că cererea e privată.
   - Aplicația arată un cod și un ETA cu cronometru. ETA-ul vine din calculul de dispecerat (`POST /api/help`).
3. Pe laptop, deschide `http://localhost:8001/staff` (login cu PIN-ul de staff, dacă e setat).
4. Trimite un raport rapid din interfața de staff (sau `POST /api/staff/report` din `/docs`, cu `text` și `zone_id`).
5. **Deduplicare:** regula din cod (`backend/services/ops/triage.py`) comasează același tip de incident cu aceeași zonă în 10 minute. Repetă raportul identic și verifică, în `GET /api/admin/state` sau în panoul vechi, că ai o singură intrare. **Verifică asta înainte de demo**, pentru că nu am confirmat încă comportamentul pe această cale.
6. Pentru echipa de ajutor: `GET /api/admin/help` (private, nu apar public). Sarcinile din deciziile aprobate se văd la `GET /api/staff/tasks`.

### Scenariul 4: simulare deterministă și raport descărcat

**Ce spui:** „Simularea nu e o promisiune. Compară ce s-ar întâmpla fără și cu PulseStage, cu același seed.”

1. Deschide `http://localhost:8001/docs`, la **POST /api/admin/simulate**, apasă **Try it out** și folosește corpul:
   ```json
   {"seed": 42, "duration_min": 150, "start": "saturated"}
   ```
   Apasă **Execute**. Valorile sunt implicite din cod. Seed-ul 42 e cel implicit, iar rezultatul e reproductibil cu același seed.
2. Citește răspunsul: `without` (fără PulseStage), `with` (cu PulseStage), `delta` (diferența) și `assumptions` (ipotezele). **Spune cifrele din ecran, nu din memorie.** Nu le copia în slide-uri până nu le-ai rulat pe mașina ta.
3. Descarcă raportul post-eveniment:
   - Fără PIN: deschide `http://localhost:8001/api/admin/report?format=md`. Fișierul se descarcă ca `raport-pulsestage.md`.
   - Cu PIN, în PowerShell:
     ```powershell
     $t = (Invoke-RestMethod -Method Post -Uri http://localhost:8001/api/admin/login -ContentType 'application/json' -Body '{"pin":"PIN-UL-TAU","role":"admin"}').token
     Invoke-WebRequest -Uri 'http://localhost:8001/api/admin/report?format=md' -Headers @{ Authorization = "Bearer $t" } -OutFile raport-pulsestage.md
     ```
     Înlocuiește `PIN-UL-TAU` cu PIN-ul real. Nu-l salva în fișiere din repo.
4. Arată raportul deschis în editor. Tab-ul „Rapoarte” din panou este „în curând”, deci descărcarea se face din API.

---

## 4. Plan B (dacă ceva nu merge)

| Problemă | Ce faci |
|---|---|
| Telefonul nu încarcă aplicația | Verifică că e pe aceeași rețea ca laptopul și că adresa are IP-ul corect. Dacă rețeaua nu ajută, folosește laptopul ca „telefon” (`http://localhost:5173`) și spune asta. |
| Wi-Fi-ul cade | Panoul și backend-ul merg local, fără internet. Aplicația de pe telefon **nu** are încă mod offline garantat (vezi limitele). Treci pe video-ul de rezervă. |
| Backend-ul nu pornește | `powershell -ExecutionPolicy Bypass -File scripts\start.ps1 -CheckOnly` îți spune ce lipsește (Python, Node, port ocupat). |
| Gemini nu răspunde | Chat-ul cade automat pe răspunsul determinist, construit din starea live. Nu e nevoie de cheie API. |
| Un scenariu nu apare pe ecran | Apasă din nou **Ctrl+K** sau reîncarcă pagina. Dacă tot nu apare, treci pe video-ul de rezervă. |

---

## 5. Limite oneste (spune-le înainte să te întrebe juriul)

- **Toate sursele sunt simulate.** Ocuparea vine din `data/*.json`, din simulator și din scenarii. Nu există senzori, scanări la porți, ticketing sau GPS reale.
- **Adopția nu e măsurată.** Nu știm câți participanți ar folosi aplicația și nici cât de repede. Agregatele au prag minim de 5 persoane, deci pot rămâne goale la un eveniment mic.
- **Acuratețea din demo e optimistă.** Datele sunt generate să se comporte bine. Pe un festival real, prognoza ar greși mai mult.
- **Pragurile sunt orientative.** Pragurile de saturare și de alocare sunt valori alese, nu validate pe date reale.
- **Harta e schematică.** E un desen vectorial al zonelor, nu o hartă geografică.
- **Scenariile publică direct.** Scenariile demo (saturare, alertă meteo, întârziere) publică incidente imediat, fără pasul de aprobare. Recomandările generate de reguli trec prin aprobare. Spune asta când prezinți pasul 1.
- **Notificarea e în aplicație**, nu push. Notificările push sunt o idee neimplementată.
- **Modul offline al aplicației participantului** nu este garantat în versiunea curentă.
- **AI-ul nu decide.** Formulează și explică, pe baza datelor. Pragurile și recomandările sunt reguli deterministe.
- **Starea e salvată local** (SQLite), nu într-un sistem de producție.

---

### Notificări push (opțional, nu e necesar pentru demo)

- Demo-ul **nu depinde de push**: anunțurile ajung prin SSE și polling, iar Plan B rămâne valid fără el.
- Push-ul se activează cu `PUSH_ENABLED=true` în `backend/.env` și doar dacă participantul alege explicit opțiunea (când e integrată în ecranul de setări).
- Pe telefon, push cere **HTTPS** (sau `localhost`). Pentru test pe telefon folosește un tunel HTTPS către portul 5173 sau 8001; pe HTTP simplu opțiunea nu apare și aplicația funcționează normal.
- Notificările pleacă doar pentru anunțurile publice aprobate de organizator, niciodată pentru cererile de ajutor sau triaj.

## 6. Rezultate măsurate

<!-- TODO: completează după o rulare reală a scenariului 4. Nu copia cifre din altă parte.
     Câmpuri: data rulării, seed, duration_min, start, valorile without / with / delta din răspunsul API,
     versiunea din commit, mașina (Windows 11, PowerShell 5.1 sau 7). -->

Nicio cifră nu e trecută aici încă. Se completează numai din răspunsul unei rulări reale.
