## ADDED Requirements

### Requirement: Centru de comandă pe un singur ecran
Dashboard-ul SHALL afișa simultan, fără scroll la 1440×900: starea zonelor, prognoza, coada de recomandări și controlul timpului.

#### Scenario: Prima privire
- **WHEN** organizatorul deschide `/admin`
- **THEN** vede zonele critice evidențiate și recomandările pending fără nicio acțiune suplimentară

### Requirement: Decizie din tastatură
Dashboard-ul SHALL permite navigarea și decizia asupra recomandărilor doar din tastatură.

#### Scenario: Aprobare rapidă
- **WHEN** organizatorul apasă `J` apoi `A`
- **THEN** recomandarea selectată e aprobată și Decision Log-ul se actualizează

### Requirement: Panoul legacy păstrat
Sistemul SHALL servi în continuare panoul vechi la `/admin/legacy`.

#### Scenario: Rezervă
- **WHEN** build-ul noului dashboard lipsește
- **THEN** `/admin` servește panoul legacy
