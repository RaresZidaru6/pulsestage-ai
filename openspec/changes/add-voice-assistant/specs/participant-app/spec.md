## ADDED Requirements

### Requirement: Dictare vocală în chat
Chat-ul SHALL oferi dictare în ro-RO doar când browserul suportă Web Speech API și SHALL funcționa identic fără ea.

#### Scenario: Browser fără suport
- **WHEN** `SpeechRecognition` lipsește
- **THEN** butonul de microfon nu apare și nu apar erori în consolă

#### Scenario: Dictare reușită
- **WHEN** participantul apasă microfonul și vorbește
- **THEN** transcrierea apare în câmpul de mesaj și poate fi editată înainte de trimitere
