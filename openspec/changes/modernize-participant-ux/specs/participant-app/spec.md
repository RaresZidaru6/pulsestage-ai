## ADDED Requirements

### Requirement: Ecranul „Acum”
Aplicația SHALL avea un ecran implicit „Acum” care arată următorul concert salvat, cele mai libere zone și acțiunile rapide de alocare.

#### Scenario: Utilizator cu plan
- **WHEN** utilizatorul are concerte salvate
- **THEN** cardul „Urmează” arată artistul, scena, ora (cu întârzierea inclusă) și un countdown

#### Scenario: Acțiune rapidă
- **WHEN** utilizatorul atinge „Mâncare”
- **THEN** în ≤ 2 atingeri vede zona alocată pe capacitate și ruta pe hartă

### Requirement: Onboarding cu consimțământ
La prima deschidere, aplicația SHALL prezenta onboarding-ul și SHALL cere acordul explicit (opt-in) pentru contribuția anonimă la prognoză.

#### Scenario: Refuz
- **WHEN** utilizatorul nu bifează contribuția
- **THEN** planul nu este trimis la server, iar toate celelalte funcții merg

## MODIFIED Requirements

### Requirement: Alerte compacte
Aplicația SHALL afișa alertele într-o stivă animată: o alertă vizibilă, contor „+N”, swipe pentru închidere, vibrație scurtă la alertele critice (dacă e suportată și reduced-motion e inactiv).

#### Scenario: Mai multe alerte
- **WHEN** există 3 alerte active
- **THEN** se vede una, cu „+2”, iar atingerea contorului le arată pe toate

#### Scenario: Alertă critică nouă
- **WHEN** sosește o alertă critică
- **THEN** ea intră prima în stivă, cu animație spring, iar telefonul vibrează scurt
