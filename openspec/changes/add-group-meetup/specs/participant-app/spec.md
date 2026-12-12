## ADDED Requirements

### Requirement: Reîntâlnire cu grupul
Aplicația SHALL permite crearea unui grup cu cod de 6 caractere și SHALL propune un punct de întâlnire nesaturat pe baza zonelor alese manual.

#### Scenario: Punct de întâlnire
- **WHEN** 3 membri aleg zone diferite
- **THEN** serverul propune zona necritică cu cel mai mic cost total de traseu

#### Scenario: Confidențialitate
- **WHEN** cineva citește `GET /api/groups/{code}`
- **THEN** răspunsul conține doar zone și număr de membri, fără identificatori de client

#### Scenario: Expirare
- **WHEN** au trecut 12 h de la crearea grupului
- **THEN** codul nu mai e valid și datele sunt șterse
