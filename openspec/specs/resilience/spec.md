# resilience Specification

## Purpose
Demo-ul și aplicația funcționează fără internet și când pică piese din sistem.

## Requirements

### Requirement: Fără dependențe de rețea externă
Panoul și aplicația MUST NOT încărca resurse de pe CDN-uri la runtime.

#### Scenario: Wi-Fi fără internet
- **WHEN** laptopul nu are acces la internet
- **THEN** toate interfețele se încarcă și funcționează (chat-ul pe fallback)

### Requirement: Ultima stare cu vechime
Aplicația SHALL păstra ultima stare primită și SHALL afișa vechimea ei când e offline.

#### Scenario: Telefon fără semnal
- **WHEN** API-ul nu răspunde
- **THEN** antetul arată „Offline · date acum X min”, iar harta și programul rămân utilizabile
