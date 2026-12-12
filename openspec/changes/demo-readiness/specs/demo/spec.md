## ADDED Requirements

### Requirement: Pornire cu o singură comandă
Proiectul SHALL porni complet (backend + aplicație + dashboard) cu o singură comandă pe Windows.

#### Scenario: Laptop nou
- **WHEN** un membru al echipei rulează `scripts/start.ps1` după clonare
- **THEN** în < 5 min afișează URL-urile, inclusiv cel din LAN pentru telefon, și totul funcționează

### Requirement: Acces prin QR pentru juriu
Dashboard-ul SHALL avea un ecran de prezentare cu un cod QR generat local către aplicația participantului.

#### Scenario: Juriul scanează
- **WHEN** un membru al juriului scanează QR-ul în aceeași rețea
- **THEN** aplicația se deschide, iar contorul de participanți conectați crește
