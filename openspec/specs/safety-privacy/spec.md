# safety-privacy Specification

## Purpose
Siguranța publicului (praguri de densitate, playbook, coridor de urgență, dispecerat) și protecția datelor participanților (date minime, anonimizare, retenție).

## Requirements

### Requirement: Praguri de densitate configurabile
Sistemul SHALL folosi praguri din `data/zones.json` (implicit: avertizare 2,5 și critic 3,0 pers/m²) și SHALL genera playbook-ul de intervenție la depășirea pragului critic.

#### Scenario: Playbook
- **WHEN** densitatea unei zone ≥ 3,0 pers/m²
- **THEN** apare o recomandare `playbook` critică cu pași concreți și cu coridorul de urgență menționat

### Requirement: Coridor de urgență
Rutele pentru public SHALL exclude legăturile marcate `emergency_corridor`; dispeceratul medical le POATE folosi și SHALL ocoli zonele critice.

#### Scenario: Rută publică
- **WHEN** se cere ruta de la punctul medical la poartă
- **THEN** ruta nu e legătura directă marcată coridor de urgență

### Requirement: Date minime și anonime
Sistemul MUST NOT colecta nume, telefoane, conturi sau coordonate GPS. Locația SHALL fi doar zona aleasă manual. Agregatele SHALL avea prag minim de 5. Datele de participant (planuri, cereri de ajutor) SHALL fi șterse automat după perioada de retenție configurată.

#### Scenario: Retenție
- **WHEN** trece perioada de retenție (implicit 24 h după încheierea evenimentului)
- **THEN** planurile și cererile de ajutor sunt șterse, iar agregatele rămân
