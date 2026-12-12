## ADDED Requirements

### Requirement: Coadă virtuală la food court
Aplicația SHALL emite bonuri digitale anonime pentru zonele de mâncare și SHALL anunța participantul când îi vine rândul.

#### Scenario: Bon și ETA
- **WHEN** participantul ia un bon
- **THEN** vede numărul, poziția și un ETA cu interval

#### Scenario: Chemare
- **WHEN** staff-ul apasă „Următorul” și bonul ajunge primul
- **THEN** clientul primește `queue.called` cu numărul bonului și vede un toast

#### Scenario: Confidențialitate
- **WHEN** evenimentul `queue.called` e publicat
- **THEN** nu conține tokenul secret al bonului
