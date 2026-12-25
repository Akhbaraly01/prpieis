# REQUIREMENTS TRACEABILITY

Format: `REQ-ID | requirement | implementation | tests | status`

**Last reviewed:** 2026-12-18.

| ID | Requirement | Implementation | Tests | Status |
|---|---|---|---|---|
| REQ-NAV-01 | Accessible sticky header with logo, primary nav, theme toggle | `resources/js/components/site/Header.tsx` | Browser + axe pending | IMPLEMENTED |
| REQ-NAV-02 | Mobile menu with focus trap and escape | Header + `MobileMenu` | Browser | IMPLEMENTED |
| REQ-NAV-03 | Footer link groups with no dead links | `Footer.tsx` | Link audit | VERIFIED |
| REQ-THEME-01 | Light/dark theme, persisted, system default | ThemeProvider | Browser | IMPLEMENTED |
| REQ-HOME-01 | Hero with value proposition + working CTAs | `/` page | Browser | IMPLEMENTED |
| REQ-HOME-02 | Scale stats from verified config/data | `HomeController` | Feature | IMPLEMENTED |
| REQ-HOME-03 | Latest/featured election preview with standings + status | `HomeController` + `home.tsx` | Feature + browser | IMPLEMENTED |
| REQ-HOME-04 | Coverage summary | `home.tsx` national coverage | Browser | IMPLEMENTED |
| REQ-HOME-05 | Media citations with links and dates | `media_citations` table | Feature | PARTIALLY VERIFIED |
| REQ-HOME-06 | Module cards with working destinations | `/` + routes | Link audit | PARTIALLY VERIFIED |
| REQ-HOME-07 | Situation-room preview metrics (real or hidden) | queue metrics | Feature | IMPLEMENTED |
| REQ-HOME-08 | Election archive with data-driven statuses | `ElectionController@index` + `elections/index.tsx` | Feature + browser | VERIFIED |
| REQ-HOME-09 | FAQ accessible accordion | `FaqAccordion` | axe + unit pending | IMPLEMENTED |
| REQ-GEO-01 | Hierarchy state→LGA→ward→PU with counts | schema/services, `GeoApiController`, geography pages | Feature + DB + browser | VERIFIED |
| REQ-GEO-02 | Import official geography without invented rows | `reits:import-geography`, `GeographyCaptureImporter` | DB counts + per-ward reconciliation | VERIFIED |
| REQ-VERIFY-01 | Five verification checks computed and displayed | `VerificationCheckService` (completeness, arithmetic, turnout, evidence, cross-source) computed at review, persisted on `verification_reviews.checks`, displayed in situation room | `VerificationChecksTest` + browser | VERIFIED |
| REQ-ELECT-01 | Elections listing, filters, drill-down, provenance | `ElectionController`, archive/detail pages | Feature + browser | VERIFIED |
| REQ-ELECT-02 | 2027 governorship candidates from official INEC lists | `inec:import-2027-candidates` + curated dataset | Reconciliation report + DB assertions | VERIFIED |
| REQ-ELECT-03 | No invented 2027 presidential candidates; honest empty state | zero candidate rows; empty-state UI; API `[]` | Feature + browser | VERIFIED |
| REQ-RESULT-01 | Result aggregation with source and freshness | `ResultAggregator` (live/declared basis, per-row data source + reported_at, reported units) | `ResultAggregatorTest` + browser | VERIFIED |
| REQ-EVIDENCE-01 | Evidence upload with checksum, GPS consent, signed access | evidence pipeline | feature + security | IMPLEMENTED |
| REQ-AUTH-01 | Session login + lockout + audit | auth controllers | Feature + browser | VERIFIED |
| REQ-RBAC-01 | Role-based authorization for private modules | policies + middleware | Policy/feature tests | VERIFIED |
| REQ-SIT-01 | Situation room queue and review actions | `/situation-room` + `SubmissionReviewController` | Feature | VERIFIED |
| REQ-SIT-02 | Live result submission from polling units | `SubmitController`, `StoreResultSubmissionRequest`, cascading geo API | Feature + browser | VERIFIED |
| REQ-SIT-03 | Evidence upload with signed PO forms | `EvidenceUploadController`, `EvidenceFile` | Feature + security | VERIFIED |
| REQ-SIT-04 | State-scoped submissions reject out-of-state polling units | `elections.state_id`, request/controller guards, locked state UI | `ResultSubmissionStateScopeTest` | VERIFIED |
| REQ-SIT-05 | Elections without a published ballot cannot receive submissions | no-candidate guard in request/controller | `ResultSubmissionStateScopeTest` | VERIFIED |
| REQ-SIT-06 | Candidate loading has explicit success/empty/error states | `submission/create.tsx` loading state + race guard | Browser | VERIFIED |
| REQ-AGENT-01 | Volunteer application with consent + validation | `/volunteer` | feature + browser | VERIFIED |
| REQ-AGENT-02 | Coverage page | `/coverage` | feature | VERIFIED |
| REQ-POLL-01 | Opinion polls separated from results + disclaimers | `/civicpolls`, `PollController` (one vote per poll per fingerprint, open/closed windows) | `PlannedFeaturesTest` + browser | VERIFIED |
| REQ-PROJ-01 | Section 134 calculator with sourced formula | `/simulate` (plurality + ≥25% in ≥25 of 37 units, scenario-labelled) | feature + browser | VERIFIED |
| REQ-MEDIA-01 | Newsroom data/press resources | `/for-media` + `ElectionExportController` CSV/JSON standings with citation | `PlannedFeaturesTest` + browser | VERIFIED |
| REQ-MEDIA-02 | Candidate photo library with provenance | `/candidate-photos` (approved photos with credit/licence/source; initials fallback) | `PlannedFeaturesTest` + browser | VERIFIED |
| REQ-FUND-01 | Funding ledger transparency | `/donate` totals + recent pledges (pledged vs reconciled-paid separated) | `PlannedFeaturesTest` + browser | VERIFIED |
| REQ-FUND-02 | Pledge/donation flow (no live charge without credentials) | `DonationController` stores `pledged` only, paid_at always null | `PlannedFeaturesTest` | VERIFIED |
| REQ-PRIVACY-01 | Privacy notice and data-subject request path | `/privacy` | content audit | VERIFIED |
| REQ-TERMS-01 | Terms of use | `/terms` | content audit | VERIFIED |
| REQ-PARTY-01 | Party-scoped private results management | `AdminController`, `Party`, `/admin/parties` | Feature | IMPLEMENTED |
| REQ-ADMIN-01 | Admin users/elections/audit management | `AdminController`, admin pages | Feature + browser | IMPLEMENTED |
| REQ-ADMIN-02 | Agent assignment management | `AgentAssignment` + `/admin/agent-assignments` | Browser | IMPLEMENTED |
| REQ-RT-01 | Real-time result events with fallback | Reverb + Echo | integration | PLANNED |
| REQ-MAP-01 | Accessible map with list fallback | MapLibre (worker shipped via Vite, CSP allowances) + standings list fallback on the same page | browser (axe audit still pending) | PARTIALLY VERIFIED |
| REQ-MOBILE-01 | Offline-first mobile reporting with encrypted storage | Flutter/Drift | integration | PLANNED |
| REQ-SEC-01 | OWASP-aligned hardening, headers, rate limits, audit | middleware/config/upload guards | Feature security tests + ZAP | PARTIALLY VERIFIED |
| REQ-TEST-01 | Unit/feature/E2E/a11y/performance/security coverage | test suites | Full suite 51/405; k6/ZAP active scan pending | PARTIALLY VERIFIED |
| REQ-DOCS-01 | Complete required documentation set | `docs/` | Review | IN PROGRESS |
| REQ-DEPLOY-01 | Reproducible deployment with rollback (not executed) | Docker/CI docs | Review | PLANNED |

## Evidence notes
- Full feature suite on 2026-12-07: **58 passed / 484 assertions**.
- Targeted `ResultSubmissionStateScopeTest` remains covered by the suite (including the no-candidate guard); `GeoApiAggregatesTest` and `HealthTest` were added.
- Browser checks: public pages, election archive/detail, geography hierarchy, auth, situation room, submission create/index/show, evidence upload, admin pages, discrepancies, and the 2027 presidential empty state.
- Planned items remain explicitly incomplete; no fabricated candidate, result or turnout data is used as a substitute.
