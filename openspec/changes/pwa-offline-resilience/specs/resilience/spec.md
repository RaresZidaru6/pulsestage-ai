## ADDED Requirements

### Requirement: Pornire offline
Aplicația participantului SHALL porni și SHALL afișa harta, programul și ultima stare fără rețea, după cel puțin o vizită online.

#### Scenario: Deschidere fără semnal
- **WHEN** telefonul e offline și utilizatorul deschide aplicația
- **THEN** se încarcă din cache în ≤ 2 s, cu bannerul „date de acum X min”

### Requirement: Fără date private în cache
Răspunsurile `/api/admin/*`, `/api/help` și `/api/chat` MUST NOT fi stocate de service worker.

#### Scenario: Inspecție cache
- **WHEN** testul listează intrările din Cache Storage
- **THEN** nu există URL-uri `/api/admin`, `/api/help` sau `/api/chat`

### Requirement: Ajutor fără semnal
Cererea de ajutor trimisă offline SHALL fi pusă în coadă, iar utilizatorul SHALL primi instrucțiuni alternative imediat.

#### Scenario: Offline
- **WHEN** utilizatorul trimite o cerere de ajutor fără rețea
- **THEN** vede instrucțiunile alternative (staff, 112), iar cererea pleacă automat la reconectare
