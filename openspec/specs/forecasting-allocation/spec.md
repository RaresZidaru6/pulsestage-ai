# forecasting-allocation Specification

## Purpose
Prognoza aglomerației și alocarea pe capacitate: deterministe, explicabile, calibrate continuu.

## Requirements

### Requirement: Prognoză explicabilă
Sistemul SHALL prognoza ocuparea fiecărei zone la +15/+30/+60 min combinând: ținta din program (atractivitatea artiștilor), priorul ediției anterioare, intențiile din aplicație (doar ≥ 5 planuri, extrapolate cu penetrarea) și efectul deciziilor aprobate. Fiecare punct SHALL avea interval și lista surselor folosite.

#### Scenario: Fără intenții
- **WHEN** nu există planuri
- **THEN** intervalul e mai larg decât cu intenții, iar sursa „intenții din aplicație” lipsește din listă

### Requirement: Calibrare continuă
Sistemul SHALL compara prognoza la +15 min cu valoarea reală când ceasul ajunge acolo, SHALL calcula eroarea medie absolută și SHALL corecta bias-ul pe zonă (limitat la ±10 p.p.).

#### Scenario: Acuratețe afișată
- **WHEN** ceasul avansează 30 min
- **THEN** panoul arată „eroare medie X p.p.” și numărul de comparații

### Requirement: Alocare pe capacitate
Sistemul SHALL aloca o zonă după scorul `încărcare estimată la +15 min (inclusiv alocările deja date în fereastra de 15 min) + 1,5 × minute de mers + variație per utilizator`, excluzând practic zonele peste pragul critic.

#### Scenario: Fără turmă
- **WHEN** o zonă primește multe alocări în aceeași fereastră
- **THEN** scorul ei crește și următorii utilizatori primesc alternativa

### Requirement: Timp până la pragul critic
Sistemul SHALL estima în câte minute (pas de 5, până la 90) zona atinge densitatea critică.

#### Scenario: Deja depășit
- **WHEN** densitatea curentă ≥ pragul critic
- **THEN** valoarea e 0 și UI-ul afișează „DEPĂȘIT”
