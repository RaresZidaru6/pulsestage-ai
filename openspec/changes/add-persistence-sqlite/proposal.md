# Proposal: add-persistence-sqlite

## Why
Starea e în memorie: la repornire se pierd incidentele, deciziile și istoricul, deci și raportul post-eveniment și calibrarea. Pitch-ul promite Decision Log, istoric pentru prior, retenție limitată și raport, iar toate cer persistență. SQLite e un singur fișier, fără server, merge pe Windows și e suficient.

## What Changes
- `backend/db/` cu SQLModel peste SQLite (WAL activat): tabele `zones`, `zone_snapshots`, `artists`, `incidents`, `plans`, `recommendations`, `decisions`, `help_requests`, `forecast_log`, `events` (append-only), `meta` (versiunea schemei, ceasul festivalului).
- `SqliteStore` implementează protocolul `StateStore` din `harden-backend-structure`; se alege cu `STORAGE=sqlite` (implicit) sau `memory` (fallback, feature flag).
- Seed din `data/*.json` la prima pornire și la `POST /api/admin/reset` (șterge și reîncarcă tot, într-o tranzacție).
- Migrații simple, versionate (`db/migrations/NNN_*.py`, aplicate la pornire în funcție de `meta.schema_version`).
- Retenție: job la pornire și la fiecare oră: șterge `plans` și `help_requests` mai vechi de `RETENTION_HOURS`; agregatele rămân.
- Export: `GET /api/admin/export` → arhivă JSON cu toate tabelele (fără date personale), pentru raport și pentru ediția următoare. Importul ei ca prior (`data/prior.json`) e o sarcină separată.
- `events` alimentează SSE (replay de la `Last-Event-ID`), raportul și replay-ul simulării.

## Ce NU se schimbă
Contractele JSON, comportamentul endpoint-urilor, fișierele seed din `data/` (rămân sursa inițială).

## Impact
Fișiere noi: `backend/db/**`. Conectarea la routere (secțiunea 4) se face în Valul 2, împreună cu integratorul. Dependențe noi: `sqlmodel`.
