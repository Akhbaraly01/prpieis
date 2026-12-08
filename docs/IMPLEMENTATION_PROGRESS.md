# IMPLEMENTATION PROGRESS

**Last updated:** 2026-12-07 (ZAP baseline, Geo API performance, situation-room 500 fix, health endpoint hardening, full-suite refresh)

| Phase | Scope | Status |
|---|---|---|
| 1 | Foundation, geography, elections archive, auth/RBAC | IMPLEMENTED |
| 3 | Live result submission (agent reporting) | IMPLEMENTED â€” browser verified |
| 3 | Evidence upload (signed PO forms) | IMPLEMENTED â€” browser verified |
| 3 | Submission review (verifier workflow) | IMPLEMENTED â€” feature tested |
| 4 | 2027 governorship candidate data from INEC final lists | IMPLEMENTED â€” 28 states, 445 candidates |
| 4 | 2027 presidential candidate data | BLOCKED â€” official final list not imported; UI and API fail closed with an honest empty state |
| 5 | Party results management + admin | IMPLEMENTED |
| 6 | Security hardening and threat model | PARTIALLY VERIFIED â€” headers, rate limiting, CORS, upload hardening and HTTPS options implemented; ZAP passive baseline captured, active scan pending |
| 4 | Volunteer, coverage, polls, projections | NOT STARTED |
| 4 | Methodology, for-media, candidate photos | NOT STARTED |
| 5 | Donate, support, privacy, terms, media citations | NOT STARTED |
| 6 | Realtime, maps | NOT STARTED |
| 7 | Performance (k6) and ZAP baseline (own environment) | IN PROGRESS ï¿½?" ZAP passive alerts captured; k6 pending |
| 8 | Flutter offline app | NOT STARTED |
| 8 | Observability, CI, deployment docs | NOT STARTED |
| 9 | Final verification and checkpoint report | IN PROGRESS |

## Verified environment facts
- PHP 8.5.4; Laravel framework **13.45.0**; Inertia Laravel, Sanctum and Reverb installed.
- PostgreSQL **18.3**; database `transparency` owned by role `transparency`; **19 migrations** applied through `2026_12_06_000019`.
- PostGIS is not available locally; portable numeric latitude/longitude columns are used.
- Node v26.12.1; npm 11.11.0; React 19.3.1; Vite 7.3.8; TypeScript 6.0.3.
- `npx tsc --noEmit` passes; `npm run build` succeeds (2,880 modules).
- **58 passing feature tests / 484 assertions** in a 29.51 s full run on 2026-12-07. Includes the no-candidate guard, state-scope checks, Geo API aggregate coverage, health endpoint coverage and situation-room election relation coverage.
- Playwright verified the submission form on desktop: election selection, locked state, stateâ†’LGAâ†’wardâ†’PU cascade, candidate rendering, empty presidential state and navigation.

## Database (verified on 2026-12-06)
| Table | Rows | Notes |
|---|---|---|
| states | 37 | 36 states + FCT |
| lgas | 774 | Complete |
| wards | 8,809 | Complete |
| polling_units | 176,846 | Complete; 0 orphan wards/PUs |
| parties | 21 | A, AA, AAC, ADC, ADP, APC, APGA, APM, APP, BP, DLA, LP, NDC, NDP, NNPP, NRM, PDP, PRP, SDP, YPP, ZLP |
| elections | 32 | 3 archived (2023 presidential, Ekiti 2026, Osun 2026), 29 upcoming (2027 presidential + 28 state governorships) |
| election_candidates | 457 | 4 for 2023, 8 for 2026 Ekiti/Osun, **445 for 2027 governorship**, 0 for 2027 presidential |
| result_submissions | 1 | Browser E2E record; pending audit cleanup |
| polling_unit_results | 4 | Browser E2E record; pending audit cleanup |

- 2027 governorship rows: 28 elections dated **2027-02-06**, 445 candidates. FCT and the eight off-cycle states (Anambra, Bayelsa, Edo, Ekiti, Imo, Kogi, Ondo, Osun) correctly have no fabricated 2027 governorship election.
- 2027 presidential row: dated **2027-01-16**, status `upcoming`, zero candidates. No placeholder people are stored.
- No fabricated 2027 polling-unit results exist. Results enter the database only through submission/review (or a verified official import in a later phase).
- 2023 presidential totals remain the verified archive baseline: Tinubu 8,794,726; Atiku 6,984,520; Obi 6,101,533; Kwankwaso 1,496,687; valid 24,025,940; votes cast 24,965,218; registered 93,469,008; rejected 939,278; 167,443 reporting units (94.68%).

## Geography hierarchy
- `/api/states` was optimized from 26.5 s to 1.56 s by replacing per-row polling-unit hydration with aggregate counts/sums; `GeoApiAggregatesTest` covers state/LGA/ward totals.
- `GET /states/{state}`, `/lgas/{lga}`, `/wards/{ward}`, `/polling-units/{polling_unit}` render live counts and results.
- URL-safe codes: states `LA`, LGAs `LGA-506`, wards `AB-01-01`, PUs `AB-01-09-001`.
- Import: `php artisan neis:import-geography` (idempotent upsert, `--fresh`, `--dry-run`); `GeographyCompletionSeeder` delegates to it.
- Playwright verified state, LGA, ward and PU pages with real data.

## 2027 candidate provenance (implemented)
- Official reconciliation source: 28 INEC per-state governorship PDFs in `data/inec-final-lists/`, saved from the INEC 2027 press page.
- Curated import dataset: `data/inec-final-lists/candidates-2027-official.json`; report: `data/inec-final-lists/verification-report.json`.
- Reconciliation result: `dataset_candidates=450`, `official_candidate_rows=446`, `found=445`, `missing=0`, `corrected=1`, `excluded_neis_extras=4`, `placeholders=1`, `party_corrections=1`, `importable_candidates=445`, `all_official_rows_accounted_for=true`.
- Excluded NEIS extras absent from official PDFs: Abia `Ogah Iroetugo Ndubuisi` (NDC); Adamawa `Abdulrahman Bashir Haske` (APM); Borno `Goni Bulama` (AA); Sokoto `Bello Hassan` (A).
- Kano NDC row `COURT ORDER` is retained as a placeholder, never imported as a person; Kano therefore has 19 DB candidates against 20 official rows.
- Plateau correction: `Jiga Isa Jarzuka` (APGA) â†’ official `JEGA ISA ARZUKA`, curated `Jega Isa Arzuka`.
- Delta official token `YP` is stored as canonical `YPP` with `official_party: "YP"`; the non-existent `YP` party is not created.
- Local/curated state-code mismatch handled by normalized state name plus aliases `KB â†’ KE` (Kebbi) and `RV â†’ RI` (Rivers).
- Importer: `php artisan inec:import-2027-candidates` (`--path`, `--fresh`, `--dry-run`); it creates/updates parties, replace-upserts candidates, purges fabricated 2027 candidates, writes/verifies `elections.state_id` and asserts 445 candidates.
- Candidate photos and party logos are **not** downloaded from NEIS/external sources; `photo_path`/`logo_path` remain null unless a licensed asset is supplied.

## Presidential 2027 policy (implemented fail-closed behavior)
- The 2027 presidential candidate list has **not** been imported. The four previously seeded placeholders were deleted.
- `GET /api/elections/2027-presidential-election/candidates` returns `200 []`; the election header shows `0 candidate(s) registered`.
- `/submission/create` displays â€œNo candidates have been published for this election yet.â€ instead of a permanent loading state.
- `StoreResultSubmissionRequest` and `SubmitController` now reject submissions when an election has no published candidates (`election_slug` error). A meaningless zero-vote submission cannot be recorded.
- Do not seed invented presidential candidates; import only from an official INEC publication with the same reconciliation discipline.

## State-scoped elections and submissions (implemented)
- Migration `2026_12_06_000019_add_state_id_to_elections_table.php` adds nullable `elections.state_id` (`nullOnDelete`) and backfills governorship elections.
- `Election` exposes `state_id`, casts, `state()` relation; `scopeVisible` still gates demo data.
- `SubmitController@create` sends `state_code`/`state_name`; `store` and `StoreResultSubmissionRequest` reject a polling unit outside the election state and any party not on that ballot.
- `GeoApiController::electionCandidates` scopes by the election's `state_id`; a conflicting `?state=` query cannot widen a state election.
- `CascadingSelect` receives `lockedStateCode`; the state selector is disabled with â€œLocked to {name} for this election.â€ when the election is state-scoped.
- The election selector is keyed by slug so candidate/state state resets when switching elections.
- Feature tests in `tests/Feature/ResultSubmissionStateScopeTest.php` cover out-of-state rejection, in-state acceptance, conflicting query scoping, and no-candidate rejection.

## Submission system and browser verification
- `GET /submission/create` includes election selection, cascading stateâ†’LGAâ†’wardâ†’PU selection, per-candidate vote inputs, accredited/rejected totals, GPS, notes, and one-to-five signed PO form uploads.
- `POST /submission` persists the submission, one `PollingUnitResult` per ballot party, evidence files with SHA-256 checksums, and audit rows; validation checks total valid votes, accredited voters, rejected votes, duplicate submissions, state scope and ballot membership.
- `GET /submission` and `GET /submission/{submission}` provide history and detail; `GET /evidence/{file}` is limited to the uploader or a verifier.
- Playwright verified Lagos governorship: state locked to Lagos, cascade Lagos â†’ Ikeja â†’ ANIFOWOSHE/IKEJA â†’ AKINREMI / BALOGUN JUNCTION, and the full 17-candidate Lagos ballot rendered.
- Playwright verified 2027 presidential: no state lock, state selector enabled, honest empty-candidate message after selecting a PU, and 0 console errors.
- Candidate loading now has an explicit loading state, a request-id race guard, `res.ok` handling and an empty state; stale requests cannot overwrite a newer election selection.

## Situation room, review, discrepancies, admin
- Fixed a 500 on `/situation-room`: the controller eager-loaded the non-existent `elections.title` column and read `$submission->election?->title`; elections use `name`. `SituationRoomTest` now covers the election relation.
- `/situation-room` is protected by `auth`, `active` and `situation-room.access`; queue data is real.
- Review workflow: `ResultSubmissionPolicy@review`, `ReviewSubmissionRequest`, `SubmissionReviewController`; transactions lock the submission, block re-review and self-review, create `VerificationReview` rows, propagate verification status to `PollingUnitResult`, and audit `submission.verified`/`submission.rejected`.
- Discrepancy reporting: create/index/show/review E2E verified (`DR-WK584LXWX8`); audit actions and review notes persisted.
- Admin: dashboard, users, parties, elections and audit logs under `/admin/*` with `situation-room.access`; agent assignments page implemented.
- Header, mobile menu and footer expose implemented destinations; no dead admin links.

## Security hardening (implemented)
- Global `SecurityHeaders`: nosniff, frame DENY, Referrer-Policy, Permissions-Policy, COOP, CSP (Vite origins only in local), HSTS only over HTTPS.
- `FORCE_HTTPS` and `TRUSTED_PROXIES`; restrictive CORS via `CORS_ALLOWED_ORIGINS`.
- Named rate limiters: `api` 60/min, `submissions` 30/min, `uploads` 20/min; login lockout 5/min per email+IP.
- Evidence uploads: PDF/JPEG/PNG/WebP allowlist, 10 MB cap, private `local` disk, UUID names, SHA-256, uploader/verifier-only download.
- Session cookies documented for secure/http-only/same-site; `APP_DEBUG=false` in `.env.example`.
- ZAP passive baseline captured over public/authenticated URLs; `X-Powered-By` is removed by middleware and Apache `.htaccess`, and `/up` is now a minimal JSON endpoint instead of the framework health page with external CDN assets.
- **Not yet verified:** ZAP active scan, k6 load tests, full OWASP checklist, evidence-at-rest encryption, encrypted PII casts, DB-backed sessions and CSP nonce hardening. The ZAP PHP 8.5.4 CVE finding is an environment-level alert; production PHP must be patched and `expose_php=Off`.

## Test and build status
- Full feature suite: **58 passed / 484 assertions** (2026-12-07). Targeted no-candidate guard remains covered by the suite.
- `npx tsc --noEmit`: clean. `npm run build`: success.
- Browser checks: public pages, election archive/detail, geography pages, auth, situation room, submission create/index/show, evidence upload, admin pages, discrepancies.
- Known test-environment caveats: SQLite `:memory:` with `RefreshDatabase`; election factory defaults to demo and submission tests must set `is_demo=false`; `PollingUnitFactory` requires `ward_id`.

## Known gaps and next checkpoint
- Import the official 2027 presidential candidate list when published; keep zero placeholders until then.
- PU sub-units (registration areas / PU components) are not modelled.
- Senate, House of Representatives and State House of Assembly candidate imports need a race/district schema (`election_races`, `race_id`).
- Five-check verification pipeline, result aggregation PUâ†’wardâ†’LGAâ†’stateâ†’national, 2023 PU-level IReV data, realtime and maps remain to be built.
- ZAP baseline, k6 load tests, CI and observability remain pending.
- Clean up browser-audit users, E2E submissions/evidence and screenshots before the final checkpoint.
- Document all remaining work in the second-wave whole-system audit plan.

## Status vocabulary
NOT STARTED Â· INVESTIGATING Â· INVESTIGATION COMPLETE Â· DESIGN APPROVED Â· IMPLEMENTATION IN PROGRESS Â· IMPLEMENTED Â· TESTING IN PROGRESS Â· VERIFIED Â· PARTIALLY VERIFIED Â· BLOCKED Â· REJECTED Â· DEFERRED
