## ADDED Requirements

### Requirement: Tokens și teme
Interfața SHALL folosi exclusiv design tokens pentru culori, tipografie, spațiere, raze, umbre și mișcare, cu temele Day și Night.

#### Scenario: Comutare temă
- **WHEN** utilizatorul alege Night
- **THEN** toate ecranele folosesc paleta Night fără reîncărcare, iar alegerea e reținută local

### Requirement: Mișcare accesibilă
Toate animațiile SHALL respecta `prefers-reduced-motion`.

#### Scenario: Reduced motion
- **WHEN** sistemul are reduced motion activ
- **THEN** tranzițiile devin fade ≤ 120 ms sau dispar, iar pulsul și shimmer-ul sunt oprite

### Requirement: Fără resurse externe
Fonturile, iconițele și ilustrațiile SHALL fi incluse în build, fără CDN.

#### Scenario: Offline
- **WHEN** aplicația rulează fără internet
- **THEN** fonturile și ilustrațiile se afișează corect
