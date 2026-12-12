# IDEAS: idei noi care cer aprobarea utilizatorului ÎNAINTE de implementare

Protocol: orchestratorul întreabă cu `AskUserQuestion` (maxim 4 întrebări odată, cu opțiunea recomandată prima). Ideile aprobate devin change-uri OpenSpec noi (`openspec/changes/<id>/`) și intră în valul indicat. Ideile respinse rămân aici, marcate „respins”.
Orchestratorul poate adăuga idei noi în listă (la fel, cu întrebare înainte de implementare).

| # | Idee | De ce | Cost | Val | Status |
|---|---|---|---|---|---|
| 1 | **Hartă vectorială proprie** (SVG desenat în cod, aliniat cu zonele din backend) ca hartă implicită; imaginea actuală rămâne opțiune „Hartă oficială” | Imagine curată, animabilă (heatmap, rute desenate), fără riscul de branding: imaginea actuală e harta Beach, Please! | M | 0→2 | **aprobat** → `add-vector-map` (Valul 2) |
| 2 | **Reîntâlnire cu grupul**: cod de grup din 6 caractere, fiecare membru alege zona, aplicația propune un punct de întâlnire liber | Stimulent de adopție din pitch (D); fără locație continuă | M | 0→2 | **aprobat** → `add-group-meetup` (Valul 2b) |
| 3 | **Coadă virtuală la food court**: bon digital, „te anunțăm când e rândul tău” | Skip-the-queue din pitch (D); reduce aglomerația la cozi | M | 0→2 | **aprobat** → `add-virtual-queue` (Valul 2b) |
| 4 | **Notificări Web Push** (VAPID, fără serviciu plătit) pentru alertele aprobate | Alerte și cu aplicația închisă. Pe telefon cere HTTPS (de exemplu un tunel), deci e riscant la demo | M | 0→3 | **aprobat** → `add-web-push` (Valul 3) |
| 5 | **Asistent vocal** în chat (Web Speech API, ro-RO, unde e suportat) | Mâini libere în mulțime; demo spectaculos | S | 0→2 | **aprobat** → `add-voice-assistant` (Valul 2) |
| 6 | **Versiune în engleză** (i18n, comutator RO/EN) | Festivaluri cu public internațional | S–M | 3 | **aprobat** → `add-i18n-en` (Valul 3) |
| 7 | **Anunțuri redactate de LLM** în tonul festivalului (cu fallback pe șabloane) | Economie de timp pentru organizator (pitch F) | S | 2 | **aprobat** → `add-ops-engine` 5.4 (Valul 2) |
| 8 | **A patra sursă demo: contoare BLE simulate** pe 2 zone, cu zgomot și întârziere | Arată fuziunea surselor (pitch B) mai convingător | S | 2 | **aprobat** → `add-ble-sim-source` (Valul 2b) |
| 9 | **Insignă „Explorer”** pentru cine urmează recomandările (fără premii reale) | Stimul de adopție; măsurabil în simulare ca „rata de respectare” | S | 3 | **aprobat** → `add-explorer-badge` (Valul 3) |
| 10 | **Pagina QR pentru juriu**: ecran mare cu codul QR al aplicației și starea live | Acces prin QR din pitch (K); juriul intră pe telefoanele lor | S | 3 | inclus în `demo-readiness` (nu necesită întrebare) |

Decizie utilizator 2026-12-13: toate ideile 1–9 aprobate („bagă toate ideile”).
