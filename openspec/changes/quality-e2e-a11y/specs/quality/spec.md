## ADDED Requirements

### Requirement: Scenariile demo testate automat
Cele 4 scenarii din `DEMO.md` SHALL avea teste e2e care trec de 3 ori la rând.

#### Scenario: Rulare repetată
- **WHEN** `npx playwright test --repeat-each=3` rulează
- **THEN** toate testele trec

### Requirement: Accesibilitate
Interfețele SHALL avea zero încălcări axe de severitate serious sau critical.

#### Scenario: Audit
- **WHEN** testul axe rulează pe aplicație, dashboard și staff
- **THEN** raportul nu conține încălcări serious/critical
