# PROJECT OVERVIEW

## Identity
- **Project:** National Election Intelligence, Party Results Management, Polling-Unit Reporting and Electoral Data Platform.
- **Working name:** REITS (Realtime Election Intelligence Tracking System; independent branding, no third-party branding copied).
- **Repository:** `C:\Users\Lenovo\Desktop\transparency` (greenfield).
- **Reference system:** an external election-intelligence reference site (behavioural reference only; no branding, markup, assets or copy reused).
- **Status:** Phase 1 — foundation and landing page implementation.

## Mission
Give citizens, parties, observers and newsrooms a verifiable, source-linked view of election results from polling-unit level upward, with private operational tools for agents and campaign teams, while keeping official INEC declarations authoritative.

## Non-negotiable boundaries
1. We are **independent of INEC and every political party**; INEC alone declares official results.
2. No e-voting, no voter manipulation, no impersonation, no disinformation.
3. Opinion polls are clearly separated from election-day results.
4. Every published statistic must carry a provenance record (source, retrieval time, licence).
5. No fabricated statistics, records, citations or users. Development fixtures are explicitly labelled and disabled in production.
6. No dead buttons: every control performs a real, tested action or is absent.
7. Never scan, load-test or attack any third-party or INEC system. Security tooling targets only our own environments.
8. No copied proprietary code, assets or data from the reference system.
9. No commits, pushes or deployments without explicit authorization.
10. Privacy by design (NDPA 2023), least privilege, auditability.

## Users
- **Citizen / public:** live and archived results, verification evidence, candidate information, methodology.
- **Civic agent:** polling-unit reporting, evidence capture, offline-first mobile workflow.
- **Party administrator:** private party collation, comparison against public results.
- **Situation-room operator:** review queue, escalation, agent status.
- **Newsroom / media:** source-linked datasets and press resources.
- **Administrator:** users, geography imports, election configuration, audit.

## Product modules
1. Public live results and collation (`/elections`).
2. Private situation room (`/situation-room`).
3. Civic agent network (`/volunteer`, `/coverage`).
4. Civic opinion polls (`/civicpolls`) — separate from results.
5. Projection lab (`/simulate`) — constitutional projection calculator.
6. Result verification (`/methodology`).
7. Newsroom data (`/for-media`).
8. Party results management (private).
9. Administration and audit.
10. Offline-first Flutter agent application.

## Architecture
- Modular monolith: Laravel 13 (PHP 8.3+), API-first under `/api/v1`, Inertia + React + TypeScript frontend, server-side session auth + Sanctum tokens for mobile.
- PostgreSQL + PostGIS, Redis (cache/queue/sessions), private S3-compatible storage (MinIO locally), Reverb websockets.
- Flutter/Dart + SQLite/Drift offline-first agent app with encrypted local storage and a resilient sync queue.
- Docker Compose for local infrastructure; no production deployment in this phase.
- Design: premium iOS-inspired glassmorphism, light and dark themes, responsive 320px–1920px, WCAG 2.2 AA targets.

## Integrity model
Every result value is traceable to a submission and evidence chain:
`polling unit → agent submission → evidence files (checksum, timestamp, geolocation) → verification checks → published aggregate`.
Verification checks: accreditation vs register, votes cast vs accredited, register vs published baseline, EC8A vs IReV, published totals re-added from polling units. Discrepancies are surfaced, never hidden.

## Delivery method
Page-by-page and feature-by-feature vertical slices: investigate → specify → implement across all layers → test → verify in browser → document → checkpoint. The user has authorized continuous automatic execution; approvals remain required for deployment or destructive actions.
