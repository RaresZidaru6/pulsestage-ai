# organizer-ops Specification

## Purpose
Panoul organizatorului: situație live, prognoză, recomandări cu aprobare, Decision Log, triaj, simulare, rapoarte.

## Requirements

### Requirement: Coada de recomandări cu aprobare om-în-buclă
Panoul SHALL afișa recomandările `pending`, ordonate după prioritate, cu motivul, datele folosite și notificarea editabilă. Aprobarea SHALL aplica efectul și SHALL publica notificarea; respingerea SHALL fi doar înregistrată.

#### Scenario: Aprobare
- **WHEN** organizatorul aprobă o redirecționare
- **THEN** participanții primesc notificarea în ≤ 5 s, iar Decision Log-ul are o intrare nouă

### Requirement: Triaj din text liber
Panoul SHALL transforma un text liber într-un incident structurat (tip, severitate, zonă, acțiuni) și SHALL comasa duplicatele (același tip și aceeași zonă în 10 min).

#### Scenario: Duplicat
- **WHEN** două rapoarte descriu leșinul aceleiași persoane de lângă Techno Tent
- **THEN** rezultă un singur incident cu `reports: 2`

### Requirement: Rapoarte
Panoul SHALL genera un rezumat de tură și un raport post-eveniment (Markdown descărcabil) doar din date calculate de sistem.

#### Scenario: Raport
- **WHEN** organizatorul apasă „Descarcă raport”
- **THEN** primește un `.md` cu vârfuri de densitate, incidente, decizii, timp de reacție, acuratețe și simulare

### Requirement: Simulare fără vs cu PulseStage
Panoul SHALL rula o simulare deterministă (seed) și SHALL afișa metricile calculate, cu ipotezele lângă ele.

#### Scenario: Determinism
- **WHEN** simularea e rulată de două ori cu același seed
- **THEN** rezultatele sunt identice
