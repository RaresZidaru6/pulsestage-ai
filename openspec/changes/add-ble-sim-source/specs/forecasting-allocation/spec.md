## ADDED Requirements

### Requirement: Sursă BLE simulată
Prognoza SHALL putea fuziona o sursă `ble_sim` pe zonele configurate și SHALL marca sursa ca simulată.

#### Scenario: Determinism
- **WHEN** simularea rulează de două ori cu același seed
- **THEN** valorile `ble_sim` sunt identice

#### Scenario: Sursă căzută
- **WHEN** sursa `ble_sim` nu mai trimite date peste 5 min
- **THEN** prognoza o exclude, intervalul de încredere se lărgește și chip-ul sursei arată „inactiv”
