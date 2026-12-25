# KNOWN ISSUES

**Last reviewed:** 2026-12-06.

| # | Issue | Impact | Workaround / plan | Status |
|---|---|---|---|---|
| KI-01 | Docker Desktop daemon not running | Compose stack (Redis/MinIO/Mailpit) unavailable | Use local PostgreSQL and file/log drivers for now; start Docker Desktop before integration tests | OPEN |
| KI-02 | PostGIS extension absent from local PostgreSQL 18 | No native geometry columns | Numeric latitude/longitude columns; optional PostGIS migration guarded by extension availability; document production requirement | OPEN |
| KI-03 | npm install exceeded 10-minute window once | Frontend deps were incomplete after first attempt | Re-ran install; `tsc` and production build now pass | RESOLVED |
| KI-04 | Composer create-project post-scripts were cut by timeout | APP_KEY initially empty; no SQLite file | Ran `key:generate` and migrations manually against PostgreSQL | RESOLVED |
| KI-05 | PostgreSQL local auth is `trust` for loopback | Weak local security | Development only; production must use scram + TLS; documented in security model | OPEN |
| KI-06 | Full ward/polling-unit directory not imported | Drill-down limited to aggregate counts and future imports | `reits:import-geography` now imports and verifies 37/774/8,809/176,846 with 0 orphans | RESOLVED |
| KI-07 | No payment provider credentials | Donations cannot charge cards | Record pledges/ledger entries; live payment explicitly deferred | DEFERRED |
| KI-08 | 2023 result figures required re-verification | Archived totals could not be published | Verified against INEC/IReV, Guardian and BBC reporting; seeded top-four totals plus aggregate metrics | RESOLVED |
| KI-09 | No CI runner configured yet | Automated checks are local only | Add GitHub Actions workflow; no deployment | OPEN |
| KI-10 | Flutter/Android SDK build environment not yet validated | Mobile app delivery risk | Validate `flutter doctor`; use web/API contract tests until then | OPEN |
| KI-11 | PowerShell strips quoting in `artisan tinker --execute` | Multi-statement JSON/string queries fail with `Undefined constant` | Use outer double quotes with inner single quotes, or a temporary tinker include file | OPEN |
| KI-12 | `election_candidates` unique index includes nullable `state_id` | PostgreSQL allows duplicate national candidate rows because NULLs differ | Seed with `updateOrCreate`; add partial unique index or enforce in application before write paths | OPEN |
| KI-13 | 2026 election candidates/results not imported | 2026 archive pages have no candidate-level data | Import only from verifiable official publications; keep empty states until then | OPEN |
| KI-14 | 2027 presidential official candidate list not imported | Presidential election has no ballot | Show honest zero-candidate state and reject submissions; import only from an official INEC publication with reconciliation | OPEN |
| KI-15 | PU sub-units (registration areas/components) not modelled | Cannot report below polling-unit level | Add optional `polling_unit_components` schema/source and UI in a later phase; do not invent rows | OPEN |
| KI-16 | No race/district schema for Senate/HOR/State Assembly | Cannot import non-governorship 2027 candidates cleanly | Add `election_races`/`race_id`/district schema before import; keep those races absent | OPEN |
| KI-17 | EC8A field coverage not exhaustively mapped | Some paper-form fields may be missing from `/submission/create` | Compare rendered form and submitted payload against INEC EC8A; add missing optional fields and validation | OPEN |
| KI-18 | E2E browser-audit artifacts remain in the database and filesystem | Audit user, one submission, four PU results and screenshots are not production data | Remove audit user/session, `SUB-8WACDQE2JB`, related results/evidence, snapshots and cookie jar after the audit | OPEN |
| KI-19 | Candidate photos/party logos are not licensed | Candidate pages use initials/fallbacks | Keep `photo_path`/`logo_path` null; ingest only explicitly licensed assets with provenance | DEFERRED |
| KI-20 | Candidate name matching is heuristic (normalized SN/name) | Potential false negative/positive on unusual official spellings | Keep reconciliation report and fail closed; replace with a robust official PDF parser later | OPEN |
| KI-21 | 2027 candidate import report only covers governorship | No equivalent reconciliation exists for other races | Extend the verification pipeline when official lists are imported | OPEN |
| KI-22 | `codebase-memory` index is stale | Semantic search may miss recent files | Re-index after the documentation/security pass | OPEN |
| KI-23 | ZAP and k6 audits not yet complete | Passive ZAP baseline captured; active scan and k6 load tests are not yet run | Run against `127.0.0.1:8000` only, never against third-party/INEC; active scan only with mutating routes excluded | OPEN |
| KI-24 | Full test suite count changed after adding the no-candidate guard | Progress/docs cited stale counts | Re-ran `php artisan test --compact`; now **58 tests / 484 assertions** and docs are updated | RESOLVED |
| KI-25 | ZAP reports PHP 8.5.4 with known CVEs and CSP `unsafe-inline` | High-risk PHP banner and medium CSP findings on the local baseline | Treat PHP CVE finding as environment-level: patch production PHP and set `expose_php=Off`; document CSP inline requirement from Vite/Inertia or add nonces in a later hardening pass | OPEN |
| KI-26 | Static files served by `php artisan serve` bypass Laravel middleware | `X-Content-Type-Options` missing on some static/error responses in dev | Apache `.htaccess` now sets headers; production Nginx/Apache must set equivalent headers for static assets | OPEN |
