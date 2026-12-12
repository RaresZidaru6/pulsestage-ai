## ADDED Requirements

### Requirement: Replay vizual al simulării
Dashboard-ul SHALL reda animat evoluția densității pe zone în ambele rulări, sincronizat, din datele calculate de simulare.

#### Scenario: Scrub
- **WHEN** organizatorul trage bara de timp la 22:00
- **THEN** ambele hărți arată densitățile calculate pentru 22:00, iar contoarele arată valorile acumulate până atunci

### Requirement: Sensibilitate la adopție
Dashboard-ul SHALL arăta cum variază efectul cu penetrarea aplicației, pe baza unor rulări reale ale simulării.

#### Scenario: Penetrare mică
- **WHEN** penetrarea e setată la 10%
- **THEN** diferența afișată e cea calculată (fără valori interpolate inventate)
