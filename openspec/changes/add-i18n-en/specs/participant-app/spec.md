## ADDED Requirements

### Requirement: Versiune în engleză
Aplicația participantului SHALL oferi comutare RO/EN, cu româna implicită și toate textele traduse.

#### Scenario: Comutare
- **WHEN** participantul alege EN
- **THEN** toate textele UI apar în engleză, iar alegerea se păstrează la reîncărcare

#### Scenario: Cheie lipsă
- **WHEN** o cheie din `ro.ts` lipsește în `en.ts`
- **THEN** testul de completitudine pică
