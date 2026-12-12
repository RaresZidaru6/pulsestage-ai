## ADDED Requirements

### Requirement: Acțiuni de admin protejate
Sistemul SHALL cere un token valid pentru toate rutele `/api/admin/*` și `/api/staff/*` când `ADMIN_PIN` e configurat.

#### Scenario: Fără token
- **WHEN** un client fără token apelează `POST /api/admin/clock`
- **THEN** primește 401 cu `{ "error": { "code": "unauthorized" } }`

#### Scenario: Mod demo
- **WHEN** `ADMIN_PIN` e gol
- **THEN** rutele de admin merg fără token, iar `/api/health` raportează `admin_auth: false`

### Requirement: Rate limiting
Sistemul SHALL limita cererile per IP: `/api/help` 5/min, `/api/chat` 20/min, `/api/allocate` 60/min.

#### Scenario: Abuz la ajutor
- **WHEN** același IP trimite 6 cereri de ajutor într-un minut
- **THEN** a șasea primește 429, iar primele 5 sunt înregistrate

### Requirement: LLM cu fallback garantat
Apelurile LLM SHALL avea timeout ≤ 12 s și SHALL cădea pe răspunsul determinist la orice eroare.

#### Scenario: Timeout
- **WHEN** LLM-ul nu răspunde în 12 s
- **THEN** `/api/chat` răspunde 200 din fallback în ≤ 14 s
