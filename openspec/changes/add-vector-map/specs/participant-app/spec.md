## ADDED Requirements

### Requirement: Hartă vectorială implicită
Aplicația participantului SHALL afișa implicit o hartă SVG proprie, aliniată cu zonele din backend, și SHALL păstra imaginea oficială ca opțiune.

#### Scenario: Zonă din backend fără formă
- **WHEN** rulează testul de geometrie pe `data/zones.json`
- **THEN** fiecare `zone.id` are o formă în `vectorMap.ts`, altfel testul pică

#### Scenario: Comutare la harta oficială
- **WHEN** participantul alege „Hartă oficială”
- **THEN** apare imaginea existentă, iar alegerea se păstrează local

#### Scenario: Reduced motion
- **WHEN** `prefers-reduced-motion: reduce` e activ
- **THEN** ruta apare desenată instant, fără animație
