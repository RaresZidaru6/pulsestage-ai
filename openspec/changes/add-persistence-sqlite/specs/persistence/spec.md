## ADDED Requirements

### Requirement: Persistență locală
Sistemul SHALL păstra starea operațională (zone, incidente, recomandări, decizii, istoric, ceas) într-o bază SQLite locală, iar starea SHALL supraviețui repornirii serverului.

#### Scenario: Repornire
- **WHEN** serverul e repornit după 3 decizii aprobate
- **THEN** Decision Log-ul are tot cele 3 intrări, iar ceasul festivalului are aceeași valoare

### Requirement: Fallback în memorie
Sistemul SHALL putea rula cu `STORAGE=memory`, cu același comportament funcțional.

#### Scenario: Fișierul DB indisponibil
- **WHEN** `STORAGE=memory`
- **THEN** toate testele funcționale trec

### Requirement: Retenție limitată
Sistemul SHALL șterge planurile și cererile de ajutor mai vechi de `RETENTION_HOURS` (implicit 24).

#### Scenario: Curățare
- **WHEN** jobul de retenție rulează după expirare
- **THEN** tabelele `plans` și `help_requests` nu mai conțin înregistrările expirate, iar raportul agregat rămâne neschimbat

### Requirement: Jurnal de evenimente append-only
Fiecare schimbare relevantă SHALL fi scrisă în `events`, cu id crescător, pentru SSE și raport.

#### Scenario: Replay
- **WHEN** un client SSE se reconectează cu `Last-Event-ID: 120`
- **THEN** primește evenimentele cu id > 120 din audiența lui
