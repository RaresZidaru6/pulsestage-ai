## ADDED Requirements

### Requirement: Recomandări deterministe cu deduplicare
Motorul SHALL genera recomandări doar din reguli cu praguri și MUST NOT crea o a doua recomandare `pending` cu același `(zone_id, type)`.

#### Scenario: Reevaluare repetată
- **WHEN** `POST /api/admin/evaluate` e apelat de 3 ori la rând
- **THEN** perechile `(zone_id, type)` din recomandările pending sunt unice

### Requirement: Efectul deciziilor
O decizie aprobată SHALL modifica prognoza și evoluția zonei pe durata efectului.

#### Scenario: Playbook aprobat
- **WHEN** playbook-ul pentru Main Stage (95%) e aprobat și ceasul avansează 15 min
- **THEN** ocuparea scade sub 90%, iar efectul apare în Decision Log

### Requirement: Recalibrarea ratei de respectare
Sistemul SHALL estima rata de respectare a redirecționărilor din diferența dintre ocuparea observată și prognoza fără decizie și SHALL o afișa organizatorului.

#### Scenario: Estimare afișată
- **WHEN** există cel puțin o redirecționare aprobată și 15 min trecute
- **THEN** panoul afișează „rată de respectare estimată X%” cu numărul de observații
