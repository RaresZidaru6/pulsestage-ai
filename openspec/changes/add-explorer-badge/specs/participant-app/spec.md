## ADDED Requirements

### Requirement: Insignă Explorer locală
Aplicația SHALL acorda insigna „Explorer” local, pe baza recomandărilor urmate, fără a trimite date nominale la server.

#### Scenario: Deblocare
- **WHEN** participantul alege zona recomandată în 15 min de la recomandare
- **THEN** progresul insignei crește și, la prag, apare animația de deblocare

#### Scenario: Confidențialitate
- **WHEN** se inspectează traficul de rețea al aplicației
- **THEN** nu există nicio cerere care să trimită progresul insignei
