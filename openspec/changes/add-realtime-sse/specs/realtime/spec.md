## ADDED Requirements

### Requirement: Flux de evenimente în timp real
Sistemul SHALL publica evenimentele de stare prin SSE, separat pe audiența publică și pe cea de admin.

#### Scenario: Notificare instantă
- **WHEN** organizatorul aprobă o recomandare cu anunț
- **THEN** clienții publici conectați primesc `incident.published` în ≤ 1,5 s

#### Scenario: Eveniment privat
- **WHEN** se creează o cerere de ajutor
- **THEN** `help.created` ajunge doar în `/api/admin/stream`

### Requirement: Degradare controlată
Clientul SHALL trece pe polling dacă SSE eșuează de 3 ori și SHALL reveni la SSE când serverul e iar disponibil.

#### Scenario: Proxy care blochează SSE
- **WHEN** conexiunea SSE nu se poate deschide
- **THEN** datele se actualizează în continuare prin polling, iar indicatorul arată „Live (polling)”
