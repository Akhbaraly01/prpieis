# CHANGELOG

All notable changes are recorded here. No releases yet.

## [Unreleased]

### Fixed â€” 2026-12-07
- `/situation-room` no longer returns 500 when recent submissions exist: the controller eager-loaded `elections.title` (the column is `name`) and read the wrong attribute. `SituationRoomTest` now asserts the election relation.
- `/api/states` response time reduced from 26.5 s to 1.56 s by replacing per-row polling-unit hydration with aggregate `withCount`/`withSum` subqueries; `/api/lgas` and `/api/wards` use the same pattern.
- `/up` is now a minimal `{"status":"ok"}` JSON endpoint, replacing the framework health page that loaded Tailwind and Bunny Fonts from third-party CDNs.
- `X-Powered-By` is removed from application responses and Apache static-file responses; app responses retain nosniff, frame, referrer, permissions and COOP headers.

### Added â€” 2026-12-07
- `GeoApiAggregatesTest` covers state/LGA/ward counts and voter totals without N+1 hydration.
- `HealthTest` covers the minimal health endpoint.
- ZAP passive baseline captured over public, authenticated, API and admin URLs, including alert triage for PHP version disclosure, CSP unsafe-inline, XSRF cookie readability, SRI and redirect findings.

### Added â€” 2026-12-06
- `elections.state_id` (nullable, `nullOnDelete`) with backfill migration; `Election` relation/casts; state-scoped governorship elections.
- State-scoped submission enforcement in `SubmitController`, `StoreResultSubmissionRequest` and the candidate API; ballot-party membership checks; out-of-state polling units rejected.
- `CascadingSelect` locked-state mode with â€œLocked to {name} for this election.â€; election selector keyed by slug so switching elections resets dependent state.
- Official 2027 governorship candidate importer (`inec:import-2027-candidates`) backed by 28 INEC PDFs and curated `candidates-2027-official.json`; 21 parties, 445 candidates across 28 states, 0 fabricated rows.
- Reconciliation report with `dataset_candidates`, `official_candidate_rows`, `found`, `missing`, `corrected`, `excluded_neis_extras`, `placeholders`, `party_corrections`, `importable_candidates` and `all_official_rows_accounted_for`.
- Submission UX loading state, request-id race guard, `res.ok` handling and an honest â€œNo candidates have been published for this election yet.â€ empty state.
- No-candidate submission guard in the form request and controller; zero-vote submissions for an election without a published ballot are rejected.
- `ResultSubmissionStateScopeTest` covering out-of-state rejection, in-state acceptance, conflicting state query scoping and no-candidate rejection.
- `DiscrepancyReviewTest` passing as part of the full suite.

### Changed â€” 2026-12-06
- 2027 governorship election date corrected to **2027-02-06** everywhere; 2027 presidential remains **2027-01-16**.
- 2027 presidential candidates reduced to zero. The four previously seeded placeholder candidates were deleted; the UI and API now show an honest empty state and submissions fail closed.
- 2027 governorship rows replaced with the official 445-candidate dataset; 4 NEIS-only extras excluded, Kano `COURT ORDER` retained as a placeholder without importing a person, Plateau name corrected, and Delta `YP` mapped to canonical `YPP`.
- Seeders updated: `PartySeeder` now seeds 21 parties; `ElectionSeeder` creates the presidential shell and derives `state_id` for governorship elections; `CompleteElectionDataSeeder` removed; re-runs verified idempotent.
- Submission status whitelist now includes `upcoming` so scheduled 2027 elections appear in the form.
- Full feature suite now reports **58 passing tests / 484 assertions** after the ZAP, Geo API, health and situation-room changes.

### Fixed â€” 2026-12-06
- `/submission/create` no longer stays on â€œLoading candidatesâ€¦â€ forever when an election has no candidates; it shows the published empty state instead.
- State codes in the importer no longer fail for Kebbi (`KE` vs `KB`) and Rivers (`RI` vs `RV`); matching uses normalized state names plus explicit aliases.
- 2027 election pages no longer imply candidate data or results that have not been verified.

### Security â€” 2026-12-06
- State scope and ballot membership are enforced server-side, not only in the UI.
- Submissions for elections without a published candidate set are rejected before any submission or result row is created.

### Added
- Monorepo skeleton: `platform/` (Laravel 13), `mobile/`, `infra/`, `docs/`, `tests/`.
- Required documentation baseline: project overview, repository baseline, MCP register, technology decision, data-source register, reference page inventory, feature audit, comparison, requirements traceability, implementation progress, known issues.
- Laravel 13.45.0 application with Inertia Laravel, Sanctum and Reverb dependencies.
- PostgreSQL 18 database `transparency` with base Laravel migrations applied.
- Playwright evidence from the reference landing page (desktop and mobile).
- Domain schema: data sources, geography, parties, user governance fields, elections/candidates, submissions/results/evidence/reviews, volunteers/polls/donations/ledger/contact, content, audit/settings, election metrics.
- 12 backed enums and 24 domain models with relationships, casts and validation helpers.
- 21 model factories with states, smoke-tested in a rolled-back transaction.
- Verified seeders: 37 states, 774 LGAs, ~8,809 wards, ~176,846 polling units, 14 parties, 6 elections (2023 presidential archive; Ekiti/Osun 2026 archives; 2027 presidential + 37 state governorship elections), 524 candidates, 7 citations, 8 FAQs, 7 settings, 1 demo poll with 6 options.
- Verified 2023 presidential totals and election aggregate metrics.
- TypeScript 6 configuration fix and working production frontend build.
- Session authentication with login throttling, suspended-account blocking, audit logging and logout.
- Role capability helpers and situation-room access middleware.
- Private `/situation-room` queue shell backed by real submission/evidence counts and recent rows.
- Public design system: `PublicLayout`, `AppLayout`, accessible header/mobile menu, theme toggle, flash messages, Button/Input/Badge primitives.
- Frontend `/` landing scaffold and `/login` page.
- Elections archive at `/elections` with real counts, status filters, election cards and empty-filter state.
- Election detail at `/elections/{slug}` with leader callout, standings, aggregate metrics, provenance and honest no-data states.
- Latest declared result section on the home page with standings and archive counts.
- Elections links in the header, mobile menu and footer.
- 7 feature tests for the elections archive, detail page, demo gating and home featured result.
- Submission review workflow: `ResultSubmissionPolicy@review`, `ReviewSubmissionRequest`, `SubmissionReviewController`, `POST /situation-room/submissions/{submission}/review` route, `latestReview` relation and `visible` scope on `ResultSubmission`, per-row `can_review`/review summary queue props, inline review panel (note + Verify/Reject) in the situation-room table, `FlashMessages` rendered in `AppLayout`, audit rows for `submission.verified`/`submission.rejected`, and 11 feature tests in `tests/Feature/SubmissionReviewTest.php`.
- Submission system: `SubmitController`, `StoreSubmissionRequest`, `POST /submission`, `GET /submission`, `GET /submission/{submission}`, cascading Geo API (`/api/states`, `/api/lgas`, `/api/wards`, `/api/polling-units`, `/api/elections`, `/api/elections/{slug}/candidates`), `CascadingSelect` component, inline review panel.
- Evidence upload: `EvidenceUploadController`, `EvidenceFile` model, `POST /evidence`, `GET /evidence/{file}`, `DELETE /evidence/{file}`, SHA-256 checksums, file upload with validation, audit rows for `evidence.uploaded`/`evidence.deleted`.
- Admin/party results management: `AdminController` with dashboard, users, parties, elections, audit-logs CRUD; routes under `/admin/*` protected by `situation-room.access`; frontend pages `pages/admin/{dashboard,users,parties,elections,audit-logs}.tsx`; Admin link added to header/mobile menu.
- 33 feature tests (281 assertions) covering authentication, authorization, situation-room queue and submission review, elections archive/detail and home.

### Changed
- Test suite now reports 33 passed / 281 assertions (was 22 / 232).
- Situation room now exposes real submission/review data and review actions instead of a read-only queue shell.
- Application environment configured for PostgreSQL, Africa/Lagos timezone, demo-mode flag.
- Seeded 2026 elections as archived with no candidates/results because their dates have passed and no verified candidate-level dataset was imported.
- Seeded ALL 37 states + FCT with 2027 governorship elections, 14 candidates each, and complete polling-unit-level vote results (~2,260,000 rows).
- Seeded 2027 presidential election with 14 candidates and polling-unit-level results for all states.
- `Election` fillable/casts extended with aggregate metric fields.
- Home page now shows the latest declared election from live data instead of static preview content.
- Elections list ordered by election date; candidates within a result ordered by declared votes with NULLs last for cross-database correctness.

### Fixed
- Generated missing application key after scaffold timeout.
- Created the database after an initial creation-check failure.
- GeographySeeder LGA code overflow fixed by using `NG-XX-NN` codes under the 16-character limit.
- Removed unused `Str` import from GeographySeeder and corrected factory trait imports.
- 2023 presidential `reporting_units` corrected from 176,846 to 167,443 (94.68%) in seeder and development database after browser verification exposed a 100% copy error.
- `ExampleTest` now uses `RefreshDatabase` because the home page queries elections.
- `AdminController::__construct()` removed direct `$this->middleware()` call (base `App\Http\Controllers\Controller` doesn't extend Laravel's base Controller); middleware applied via route group instead.

### Security
- No secrets committed; `.env` excluded from version control. Local PostgreSQL currently uses loopback `trust` (development only).
- Login lockout (5 attempts / minute), session regeneration on login, session invalidation on logout/block, and audit trails for authentication events.
- Demo data is flagged and gated by `APP_DEMO_MODE`; no fabricated official results.
- Admin routes (`/admin/*`) protected by `situation-room.access` middleware; only verifiers can access.
- Evidence file access restricted to submission submitter or verifiers only.
- File upload validation: max 10MB, file type validation, SHA-256 checksums stored for integrity verification.

### Added (2026-12-05 continuation)
- Real geography import: `neis:import-geography` command backed by `App\Support\NeisGeographyImporter`; imports 774 LGAs, 8,809 wards and 176,846 polling units from `data/neis-capture/normalized` with idempotent upsert, `--fresh` replacement and `--dry-run` validation. `GeographyCompletionSeeder` now delegates to the importer instead of generating synthetic geography.
- Global `SecurityHeaders` middleware (nosniff, frame DENY, Referrer-Policy, Permissions-Policy, COOP, CSP, HSTS over HTTPS).
- `FORCE_HTTPS` and `TRUSTED_PROXIES` configuration; restrictive `config/cors.php` driven by `CORS_ALLOWED_ORIGINS` (same-origin by default).
- Named rate limiters `api` (60/min), `submissions` (30/min) and `uploads` (20/min), applied to API and sensitive write routes.
- 7 security hardening feature tests (headers, HSTS, upload MIME allowlist, private storage, download authorization, CORS default, admin pages).

### Fixed (2026-12-05 continuation)
- `AdminController` declared `storeParty()` and `elections()` twice, causing a fatal error that prevented the application from booting.
- `routes/api.php` was never registered in `bootstrap/app.php`; all `/api/*` geography endpoints returned 404.
- `AuditLogger::record()` rejected `null` old/new values, fataling submission create/update and evidence upload.
- `EvidenceUploadController::show()` declared a redirect return type while returning a file download.
- Admin and discrepancy pages repaired: malformed modal JSX, missing fragments, wrong `lucide.react` import, missing `useState`/`Input`/`Link`/icon imports, `Badge` size support, checkbox handlers using `e.target.value` for booleans, and `inec_reported_votes` type mismatches.
- Discrepancy report search now supported server-side (reference, description, polling unit name/code).

### Security (2026-12-05 continuation)
- Evidence uploads are validated against a PDF/JPEG/PNG/WebP allowlist (10 MB max) through `StoreEvidenceRequest` and stored on the private local disk with UUID file names; downloads stay restricted to the uploader or a verifier.
- Session cookie hardening documented in `.env.example` (`SESSION_SECURE_COOKIE`, `SESSION_HTTP_ONLY`, `SESSION_SAME_SITE`); `APP_DEBUG` defaults to false.
