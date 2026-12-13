# Structura prezentării PulseStage AI

Track **LIVE & FESTIVALS**, Hackstage București 2026. Structura are 8 slide-uri și ține în 5 minute de prezentare plus 3 minute de demo. Demo-ul e după slide-ul 3 și se ghidează cu [DEMO.md](../DEMO.md).

Regula de bază, din `CLAUDE.md` §1 și §3: **regulile decid, LLM-ul explică**, iar **niciun om nu e scos din buclă**. Fiecare slide trebuie să spună același lucru.

---

## Slide 1: Titlu

- **PulseStage AI**: prognoza aglomerației și decizii aprobate de organizator.
- Un rând: „Dorințele participanților devin prognoză, iar organizatorul aprobă ce se întâmplă.”

## Slide 2: Problema

- La un festival, organizatorul vede aglomerația abia când e deja prea mare.
- Participanții aleg zona după zvonuri, iar toți merg în același loc „liber”.
- Întârzierile și alertele ajung târziu, iar cererile de ajutor se pierd în zgomot.

Nu inventa cifre pentru problemă. Dacă ai o sursă, citeaz-o pe slide. Dacă nu, spune „am observat”, nu „studiile arată”.

## Slide 3: Bucla

Afișează lanțul complet, pe un singur rând:

```
participant → plan (anonim) → agregat → prognoză → recomandare → APROBARE organizator → notificare participanți → impact măsurat
```

- **Anonim:** fără conturi și fără GPS. Planurile se trimit doar cu acord.
- **Prag:** agregatele au minim 5 persoane.
- **Aprobare:** nimic nu se aplică fără clic de la organizator.
- Trei interfețe: aplicația participantului, panoul organizatorului, interfața de staff.

## Slide 4: Demo (transpunere)

Nu e un slide de text. Apare doar ca titlu, iar apoi intri în demo (vezi [DEMO.md](../DEMO.md)).

Cele 4 momente, în ordinea din DEMO:
1. Aglomerație → recomandare → aprobare → notificare → Decision Log.
2. Alertă meteo și întârziere headliner, cu ora nouă în program.
3. Ajutor discret, triaj cu deduplicare și ETA.
4. Simulare deterministă și raport descărcat.

## Slide 5: Rezultat măsurat

- Cifrele vin **numai** dintr-o rulare reală a simulării: seed, dată și versiune trecute pe slide.
- Fără rulare, slide-ul spune „în curs de măsurare”. Nu pune cifre din altă parte.
- <!-- TODO: completează după rularea scenariului 4 din DEMO.md (seed, duration_min, without / with / delta). -->

## Slide 6: Limite oneste

Acesta e slide-ul obligatoriu. Îl prezinți cu voce tare, nu îl ascunzi în anexă.

- **Surse simulate.** Datele vin din seed și din simulator. Nu există senzori, scanări la porți, ticketing sau GPS reale.
- **Adopție necunoscută.** Nu știm câți participanți ar folosi aplicația. Agregatele au prag minim de 5 persoane și pot rămâne goale.
- **Acuratețe optimistă în demo.** Datele sunt generate să se comporte bine. Pe un festival real, prognoza ar greși mai mult.
- **Praguri orientative.** Pragurile de saturare și de alocare sunt alese, nu validate pe date reale.
- **Harta e schematică.** E un desen al zonelor, nu o hartă geografică.
- **Scenariile demo publică direct** incidente, fără aprobare. Recomandările trec prin aprobare.
- **Notificare în aplicație**, nu push, și fără mod offline garantat încă.

Formulare recomandată pentru juriu: „Am construit bucla și o demonstrăm pe date simulate. Nu am dovedit încă efectul pe un festival real.”

## Slide 7: Ce urmează

- Sursă reală de date: scanări la porți și contoare staff, cu calibrare continuă.
- Prognoză din planurile agregate, cu intervale și vechime afișate.
- Mod offline garantat pentru aplicația participantului.
- Lista completă și prioritățile sunt în `openspec/ROADMAP.md`.

Nu promite termene și nu promite adoptare.

## Slide 8: Întrebări

- Trimite juriul la `README.md` pentru arhitectură și la `DEMO.md` pentru limite.
- Dacă o întrebare cere o cifră pe care nu o ai măsurată, spune că nu o ai.

---

## Note pentru prezentator

- Repetă scenariile din `DEMO.md` de 3 ori înainte de prezentare.
- Când o funcție nu e confirmată, spune asta direct. Un „nu știm încă” câștigă mai mult decât o cifră inventată.
- Ține minte: aprobarea e clicul tău. Dacă juriul întreabă cine decide, răspunsul e organizatorul.
