## ADDED Requirements

### Requirement: Notificări Web Push pentru alerte aprobate
Sistemul SHALL trimite Web Push doar pentru anunțurile publice aprobate și doar abonaților care au ales explicit.

#### Scenario: Alertă aprobată
- **WHEN** organizatorul aprobă o recomandare cu anunț și există abonați
- **THEN** fiecare abonat primește o notificare cu titlul anunțului

#### Scenario: Eveniment privat
- **WHEN** se creează o cerere de ajutor
- **THEN** nu se trimite nicio notificare push

#### Scenario: Push indisponibil
- **WHEN** browserul nu suportă push sau pagina nu e pe HTTPS
- **THEN** opțiunea nu apare și aplicația funcționează normal
