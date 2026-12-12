## ADDED Requirements

### Requirement: Contoare manuale ca sursă de date
Staff-ul SHALL putea raporta ocuparea unei zone din telefon, iar raportul SHALL intra în fuziunea prognozei cu vechimea lui.

#### Scenario: Contor recent
- **WHEN** un agent raportează 85% la Bar Central
- **THEN** în panou, sursa „Contoare manuale staff” arată „activ · acum X s”, iar ocuparea observată se ajustează conform ponderii configurate

### Requirement: Sarcini din decizii
Deciziile aprobate care cer acțiune pe teren SHALL apărea ca sarcini pentru rolul și zona potrivite.

#### Scenario: Confirmare
- **WHEN** agentul apasă „Confirm” la sarcina „Mută-te la Main Stage”
- **THEN** Decision Log-ul arată ora confirmării și timpul de la aprobare

### Requirement: Raportare offline
Rapoartele SHALL fi puse în coadă local fără rețea și SHALL fi sincronizate o singură dată.

#### Scenario: Revenirea rețelei
- **WHEN** rețeaua revine cu 3 rapoarte în coadă
- **THEN** serverul primește exact 3 rapoarte (idempotență prin `client_report_id`)
