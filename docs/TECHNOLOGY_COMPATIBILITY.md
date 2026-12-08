# TECHNOLOGY COMPATIBILITY & DECISION RECORD

**Date:** 2026-12-04

## Requirements
- Server-rendered, SEO-friendly public pages with rich interactivity.
- Versioned, documented API for the web client and the offline-first mobile app.
- Strong relational integrity, geospatial queries, queues, websockets, object storage.
- Offline-first field reporting with encrypted local storage and conflict handling.
- Premium glassmorphic UI with light/dark themes and WCAG 2.2 AA targets.
- Testability at unit, feature, API, E2E, accessibility, performance and security levels.

## Candidate evaluation
| Criterion (weight) | Laravel 13 + React/Inertia | NestJS + React | Django + React | Spring Boot + React |
|---|---|---|---|---|
| Fit for relational electoral data & rapid vertical slices (25) | 5 | 4 | 4 | 3 |
| Auth, queues, events, broadcasting, storage built in (20) | 5 | 3 | 4 | 4 |
| Typed frontend integration & SSR/SEO (15) | 4 | 4 | 3 | 3 |
| Team/tooling readiness in this environment (15) | 5 (PHP 8.5, Composer) | 4 (Node 26) | 3 (no venv baseline) | 1 (.NET absent) |
| Offline/mobile API contract support (10) | 4 | 5 | 4 | 5 |
| Geospatial + Postgres ecosystem (10) | 4 | 4 | 5 | 4 |
| Security maturity & auditability (5) | 4 | 4 | 4 | 5 |
| **Weighted score** | **4.60** | **3.85** | **3.80** | **3.10** |

**Decision:** Laravel 13 modular monolith (`platform/`) + React 19/TypeScript via Inertia v2 + Vite; Flutter app (`mobile/`) for offline field work. Rationale: fastest route to complete vertical slices with first-party auth, queues, events, broadcasting, storage and scheduler, while meeting the API-first and offline requirements.

## Verified compatibility
- Laravel 13 requires PHP ≥ 8.3; host PHP is 8.5.4. Laravel 13 released 2026-03-17; security fixes through 2028-03-17 (source: Context7 `/laravel/docs`).
- Laravel Reverb requires Laravel Echo ≥ v1.16.0 on the client for Reverb broadcasting (source: Context7 `/laravel/docs`).
- Node 26.12.1 and npm 11.11.0 support Vite 7/8 and React 19.
- Flutter 3.50.1 / Dart 3.14.0 support Drift, flutter_secure_storage and SQLite.
- PostgreSQL/PostGIS via `postgis/postgis` Docker image; Redis 7; MinIO for S3-compatible storage.
- Docker Desktop daemon was not running at baseline; compose files are provided, and SQLite is used only where a database is required before the daemon is available (tests/dev fallback). Production target remains PostgreSQL/PostGIS.

## Risks & mitigations
- **Docker unavailable locally:** keep migrations portable (no raw PostGIS-only SQL in base migrations), provide compose, document startup; CI uses service containers.
- **Windows/PowerShell tooling:** scripts written for PowerShell; avoid Unix-only commands.
- **PHP 8.5 novelty:** pin dependencies via lockfile; run full test suite; Laravel 13 supports PHP 8.3+.
- **No external payment credentials:** donation flow records pledges/ledger entries; live payment integration is deferred and explicitly flagged.
- **Reference data licensing:** every dataset must be registered with source and licence before publication.
