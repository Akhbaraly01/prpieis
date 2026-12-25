# IMPLEMENTATION PLAN

**Last updated:** 2026-12-06
**Scope:** production-grade 37-state election intelligence platform (Laravel 13 + React/TypeScript/Inertia + Flutter + PostgreSQL)
**Status vocabulary:** NOT STARTED Â· INVESTIGATING Â· INVESTIGATION COMPLETE Â· DESIGN APPROVED Â· IMPLEMENTATION IN PROGRESS Â· IMPLEMENTED Â· TESTING IN PROGRESS Â· VERIFIED Â· PARTIALLY VERIFIED Â· BLOCKED Â· REJECTED Â· DEFERRED

## 1. Verified current state

### Foundation — VERIFIED
- Laravel 13.45, React 19, TypeScript 6, Vite 7, Tailwind 4, PostgreSQL 18; 19 migrations applied.
- Auth with session login, lockout (5/min per email+IP), RBAC, audit logging and active-user enforcement.
- Security headers, restrictive CORS, named rate limiters and private evidence uploads implemented.
- 58 passing feature tests / 484 assertions in the last full run; `tsc` and production build pass.
- ZAP passive baseline captured and health endpoint hardened; active scan and k6 remain pending.

### Geography — VERIFIED
- 37 states (36+FCT), 774 LGAs, 8,809 wards, 176,846 polling units.
- 0 orphan wards/PUs; per-ward captured totals reconcile; `reits:import-geography` is idempotent with `--fresh`/`--dry-run`.

### Elections and candidates — PARTIALLY VERIFIED
- 2023 presidential archive: national totals verified; 4 candidate rows; PU-level IReV archive not imported.
- 2026 Ekiti/Osun: elections and 8 candidate rows; candidate-level result data not imported.
- 2027: 28 governorship elections on **2027-02-06** with **445 official candidates**; presidential election on **2027-01-16** with **0 candidates** (official list not imported).
- 2027 governorship provenance: 28 INEC PDFs reconciled; 446 official rows accounted for; 4 unverified extras excluded; 1 court-order placeholder not imported; 445 imported.
- 2027 presidential: honest empty state; API returns `[]`; submissions rejected; no placeholder people.
- FCT and off-cycle states correctly have no fabricated 2027 governorship race.

### Submission/review — VERIFIED for the web workflow
- `/submission/create` has election, cascading geography, per-candidate votes, accredited/rejected totals, GPS/device/notes and signed-form uploads.
- State-scoped elections lock the state selector and reject out-of-state polling units server-side.
- Ballot-party membership, total valid votes, duplicate submissions and evidence validation are enforced.
- Review workflow blocks self-review and re-review, creates verification rows and propagates statuses.
- Browser E2E verified submission, evidence, review, discrepancy and admin pages.

### Gaps still to close
- Full EC8A field mapping; PU sub-units; Senate/HOR/State Assembly race schema.
- 2023 PU-level IReV archive and full candidate-result data; 2026 off-cycle candidate/result data.
- Five verification checks, result aggregation, realtime/maps, polls/projections, volunteer/coverage.
- ZAP, k6, CI, observability, deployment, Flutter.
- Cleanup of browser-audit data and E2E artifacts.

### 2026-12-10 update — VERIFIED locally
- Time-limited RBAC: `users.role_expires_at` and `user_permissions.expires_at` are indexed nullable timestamps. Expired role grants and expired permission overrides are ignored everywhere; explicit denies remain active until re-granted or cleared. Super-admin assignments cannot carry an expiry, the last active super admin cannot be demoted or revoked, and users cannot change their own access. The RBAC console exposes per-user role expiry, multi-select temporary grants/denies for one or many permissions, revoke-now and override clearing; denying a permission blocks it immediately even if the role grants it, until a super admin grants it again or clears the override. Suspend/restore now compares the `UserStatus` enum correctly.
- Bauchi 2027 governorship scenario seeder is registered in `DatabaseSeeder` (after `DemoResultSeeder`) and tests verify it locally: it seeds one labelled demo submission for every eligible Bauchi polling unit with registered voters in the INEC-derived register (5,417 of 5,423 units; 6 units carry 0 registered voters in the source register and are excluded, and units that already sent a real box-01 result keep their real submission), using each unit's actual registered-voter count so APC leads at polling-unit, ward, LGA and state level. Per-polling-unit registered voters are synced from the INEC-derived file by `inec:sync-registered-voters` (Bauchi reconciles exactly to INEC's 2,749,268; Akwa Ibom/Kogi source shortfalls are reported). Production runs the sync and then the seeder from the Docker entrypoint when `RUN_REGISTERED_VOTERS_SYNC=true` / `RUN_BAUCHI_SCENARIO_SEEDER=true` together with `APP_DEMO_MODE=true`; reruns skip when `DEMO-BAUCHI-*` scenario submissions already cover the eligible units and never delete real (`is_demo=false`) submissions/results.
- Responsive sweep applied to public and admin tables/forms (horizontal-scroll containers with minimum table widths on small screens).
- Verification after the RBAC change: `php artisan test` = 118 passed (897 assertions); `npx tsc --noEmit` passes; `npm run build` passes; local browser checks of `/admin/rbac` (filter-selection grant/deny/inherit, bulk, per-user multi-select grant/deny/clear, permission scopes), `/admin/dashboard`, `/admin/users`, parties/elections/candidates/settings/analytics and the homepage passed with no console errors on desktop and mobile, in light and dark modes. Admin dashboard/users were rebuilt to the console pattern (server workspace props, real attention queues, coverage, recent submissions/audit activity, working search/filter/pagination and guarded create/edit/suspend/delete user flows); role/user permission and scope writes flush cached decisions so changes apply on the next request. Field agents are placement-scoped at enrollment (PU/ward/LGA/state), assigned PU agents' signed EC8A submissions and evidence auto-verify into counting, ward/LGA/state agents file EC8B/EC8C/EC8D only for their area, and situation-room/admin submission queues are hierarchy-scoped. The interface uses a transparent iOS-style glass system (frosted cards/navigation, specular highlights, tactile 3D round buttons, ambient gradient orbs) in both light and dark modes, with a top-left workspace sidebar on every page and global responsive toasts; the homepage carries PRP realtime-tracking highlights with a live operations panel.
- Permission-scope enforcement audit (2026-12-10): `ScopeResolver::contextFor` was previously never called in production code, so saved scopes were decorative. Scopes now intersect real queries via `ScopeResolver::applyToQuery` (state/LGA/ward/polling-unit codes fail closed; `own` restricts to `submitted_by`; vendor/domain do not narrow geographically), wired into `AgentScope::scopeSubmissions` (admin submissions + situation room), the admin dashboard attention/recent queues, and admin analytics counts. Scope writes validate that the holder exists (user id or built-in/custom role slug) and that geography codes exist in `states`/`lgas`/`wards`/`polling_units`; the console now picks codes from cascading Geo API selects instead of free text. Read-page routes (dashboard, parties, elections, candidates, submissions, analytics, states, LGAs, geography) additionally accept the module view permission via the `role-permission` middleware, so custom roles and temporary per-user grants can reach pages their permissions entitle them to; built-in role access is unchanged and write routes remain permission-gated. Quick Access Actions in the RBAC console now support Grant/Deny/Clear for roles and users, including optional expiry/note on user grants; per-user permission lists are searchable; Create Role validates the slug client-side; deleting a custom role with holders now requires choosing a replacement role. Verification: `php artisan test` = 122 passed (930 assertions, including new `PermissionScopeEnforcementTest`); `npx tsc --noEmit` and `npm run build` pass; browser round-trips verified locally for quick deny→clear, scope save→revoke with real geography codes, create-role→delete, and filtered per-user overrides, with no console errors and no mobile overflow.
- Full-system audit + civic pages (2026-12-18): every internal link target was cross-checked against the route table (one dead link found and fixed: `/profile` in the console dropdown now renders a real account page with details update, password change with other-session logout, placement/role summary, and effective-permission chips). `WorkspaceResolver::adminHrefs` now understands `role:`/`permission:`/`role-permission:` gates so non-super-admin and custom roles see exactly the pages they can open (plus `/situation-room` when entitled), and the console gate whitelists `/profile`. The dead “Reports” nav entry (no such route) was removed. `AdminController@parties` now passes `filters` and applies search (page previously crashed on mount). `/admin/states` shows real ward/polling-unit/registered-voter totals instead of dashes. `/admin/geography` previously crashed (missing page file) and is now implemented (states table + paginated LGAs). EC8A–EC8D uploads are assignment-aware: agents see their enrolled State→LGA→Ward→Polling Unit pre-filled and locked (super admins/national roles pick freely via cascading Geo API selects), EC8B’s ward picker is populated and its required totals are sent, and store validation enforces mime allowlists, `reported ≤ total`, and ward↔LGA consistency (agent scope checks remain server-side). Field-length hardening: `max:` rules added to every previously unbounded string/password/description/slug field (login, profile password, admin user create/update, election descriptions, submission slugs/codes). EverythingNeed HOME/NEEDS/LEARN/ACCOUNT patterns were mapped to electoral equivalents and the transferable civic set is now fully implemented: public `/volunteer` (cascading placement + consent, throttled, length-capped), `/contact` (throttled inbox), and `/faq` (active FAQs by category + media citations), with admin `/admin/volunteers`, `/admin/contacts`, and `/admin/content` (FAQ/media CRUD) gated by new `volunteers.*`, `contact.*`, and `content.*` permissions granted to Admin/super-admin; commerce-specific benchmark areas (needs marketplace, learning courses, wallets/bookings) were deliberately not copied as they have no electoral function and would be decorative. Security verification: nosniff/frame/referrer/permissions/COOP/HSTS/CSP headers confirmed live, CSRF enforced, login lockout + session regeneration, throttles on submission/upload/volunteer/contact writes. Verification: `php artisan test` = 143 passed (1052 assertions, including new `ProfileTest`, `WorkspaceAccessTest`, `Ec8AssignmentTest`, `CivicPagesTest`); `npx tsc --noEmit` and `npm run build` pass; browser crawl of admin + public pages (dashboard, users, enrollment, RBAC, parties, elections, candidates, submissions, analytics, audit logs, settings, states, LGAs, geography, EC8 forms, agent assignments, hierarchy, submission create, evidence upload, profile, volunteer, contact, FAQ) passed with no console errors.
- Team delegation + EC8 totals persistence (2026-12-18): new `users.team.view` / `users.team.manage` permissions let a super admin delegate scoped team management to a State/LGA/Ward head permanently or until an expiry (via the existing RBAC user-grant endpoints, so expiry/cache-flush/audit behaviour is shared). Enrollment routes now accept these permissions in addition to `users.users.manage`; `EnrollmentController` enforces placement visibility on list/create/update/suspend/delete/credentials, and a new `HierarchyScope::canManage()` also excludes the actor themselves and anyone at or above their rank (fixing a real escalation bug where a ward head could suspend the LGA admin above them). EC8B–D totals are now persisted (`collation_forms.total_units`/`units_reported`, migration `2026_12_18_000001`) instead of validated-and-discarded, all EC8 forms accept optional capped notes, and the EC8A polling-unit prop is scope-capped (national list limited; agents get only their area) after the full-register prop exhausted memory in local dev. EC8E/national collation has no route, model, or requirement in the codebase and is documented as not-applicable rather than stubbed. Verification: `php artisan test` = 150 passed (1075 assertions, including new `TeamDelegationTest` and EC8B persistence assertions); `npx tsc --noEmit` passes; `npm run build` passes; browser re-checks of enrollment and EC8A rendering passed with no console errors.
- Legal and coverage pages (2026-12-19): `/privacy` (NDPA 2023 notice: controller, data collected, lawful basis, minimisation, retention, rights, redress, security), `/terms` (scope, no-unofficial-winner rule, acceptable conduct, auditing/GPS, evidence accuracy, liability) and `/coverage` (per-state polling-unit reporting coverage from the DB, demo-mode aware) are now implemented and linked from the footer; `REQUIREMENTS_TRACEABILITY.md` marks REQ-PRIVACY-01, REQ-TERMS-01, REQ-AGENT-01, REQ-AGENT-02, REQ-RBAC-01 and REQ-NAV-03 VERIFIED. Remaining PLANNED requirements are infrastructure-scale or data-feed items (Reverb realtime, MapLibre maps, Flutter offline reporting, INEC IReV archive, funding/donation rails, polls/simulator) that need external services, credentials or app-store builds rather than missing pages. Verification: `CivicPagesTest` 8 passed including the new privacy/terms/coverage assertions; `npx tsc --noEmit` passes.
- Exhaustive role verification (2026-12-19): new `RoleAccessMatrixTest` exercises all 10 built-in roles against every admin page (24 pages) and the RBAC API endpoints (310 assertions), plus profile availability for every role. All mismatches found were expectation errors in the test (hierarchy is intentionally open to any signed-in user; lga_admin/state_admin page access follows their listed roles/permissions), not production bugs. Combined with `TeamDelegationTest` (state/LGA/ward delegation scope, expiry, self/superior guards), `Ec8AssignmentTest` (prefill/lock, cross-area rejection, totals persistence), and the existing `AdminAuthorizationMatrixTest`/`TimeLimitedAccessTest`, every role’s access is now test-verified. Full suite: 154 passed (1414 assertions).
- Agent-tier end-to-end verification (2026-12-19): new `AgentTierWorkflowTest` (10 tests) proves each tier’s job — PU agent (EC8A prefill/lock, signed submission auto-verifies and counts, foreign-unit submission rejected), ward agent (EC8B prefill/lock, ward submission auto-counts), LGA agent (EC8C), state agent (EC8D), cross-area upload rejection for every tier, per-tier permission sets, and landing pages. `UserSeeder` now places the seeded tier logins in the Bauchi chain (state/LGA/ward/polling-unit) and adds a ward-agent (`super_agent`) login, so the demo accounts can actually perform their workflows instead of being unplaced (submission requests reject unplaced agents). Full suite: 164 passed (1511 assertions).
- EC8 tally capture + election scoping (2026-12-19): EC8A–E uploads now require the full tally copied from the signed form — ballot accounting (accredited, issued, unused, spoiled, rejected, valid), per-party candidate votes with optional polling-agent names, presiding/returning officer, announcement time, and GPS — validated server-side with the same rules as result submissions (party-on-ballot membership, votes sum to valid total, issued = unused + used), and persisted on `collation_forms` (migration `2026_12_19_000001`). EC8 pages offer only elections relevant to the agent’s placement (own-state + national; national officers see all), and stores reject out-of-scope elections server-side. New EC8E national collation form (super_admin/admin via `national_summary.upload_ec8e`) with nav entry. Verification: `Ec8TallyTest` (8 tests) + updated tier suites; full suite 172 passed (1541 assertions); `npx tsc --noEmit` and `npm run build` pass.
- Full recheck (2026-12-20): sidebar/access consistency proven by new `SidebarAccessConsistencyTest` + `HierarchyAccessTest` (11 tests). Fixes: `WorkspaceResolver::adminHrefs` now mirrors middleware exactly (separate role:/permission: gates AND together; ungated pages such as Hierarchy/Messages visible to every signed-in officer) and the console sidebar defers solely to server hrefs (frontend permission filter removed, which had hidden reachable pages such as Submissions/Geography for agents and Audit Logs for analysts); duplicate `/admin/states` route removed; enrollment geography feed moved to `/admin/enrollment/geography` (it was shadowed by the `/admin/geography` page route, breaking the ward→polling-unit cascade); hierarchy tree/directory and EC8-forms feed fail closed for unplaced non-national accounts, hierarchy wards are state-filtered (previously leaked nationwide), geography page props and discrepancy bell alerts are placement-scoped; login redirects via the per-role landing resolver (`config/workspace.php`) instead of the situation-room/home split; profile Settings link and public-site Console links are entitlement-aware; geography CRUD buttons enabled for `admin` as the routes allow; dead `ProviderLayout` removed. `UserSeeder` now seeds all 10 role logins (added administrator, party, analyst, situation-room) and `DEMO_CREDENTIALS.md` matches the verifier. Browser-verified with Playwright against all 10 demo logins (exact rendered sidebar sets, landings, hierarchy scoping, EC8 403/200 boundaries). k6 single-iteration validate: `/up` and `/login` 200 (avg 4.76s against the single-threaded dev server). ZAP 2.17 daemon reachable and context created, but spider fails to start in this environment — no baseline captured (see report). Full suite: 198 passed (1663 assertions); `npx tsc --noEmit` and `npm run build` pass.
- Branding + APC-leads recheck (2026-12-20/25): the system brand is **REITS (Realtime Election Intelligence Tracking System)** across config (app name, env examples, Render blueprint), logos (`reits.svg`), public/console copy and deployment docs. `CollationSeeder` keeps **APC leading every seeded election**: the four demo seeders (`DemoResultSeeder`, `BauchiGovernorshipScenarioSeeder`, `PollingUnitResultSeeder`, `CollationSeeder`) award the majority/first share to APC and create a clearly labelled demo APC contestant where an INEC ballot has none; `ElectionSeeder` declared-vote fixtures carry a demo-labelled APC candidate on top with the remaining candidates rotated down one place (sum preserved, `is_demo=true`). The local database was flipped in place (sum-preserving swaps/rotations in `polling_unit_results` incl. created demo APC candidates for 279 elections without one, `collation_forms.candidate_votes` rotations, and the two declared-vote elections). Official INEC party mapping (including real APM ballot rows) and historical dated notes above are unchanged. Race/district columns use the `reits_*` prefix (migrations `2026_12_21_000001` + `2026_12_22_000002`).
- Final recheck cycle (2026-12-21): previously-PLANNED traceability items implemented — computed five verification checks (`VerificationCheckService`: completeness, arithmetic, turnout plausibility, evidence, cross-source) persisted on review and displayed in the situation room before decisions; civic opinion polls (`/civicpolls`, one vote per poll per IP/UA fingerprint, banner-separated from results, demo poll seeded); Section 134 scenario calculator (`/simulate`, plurality + ≥25% in ≥25 of 37 units, scenario disclaimers); newsroom page (`/for-media`) with per-election CSV/JSON standings exports carrying citations; candidate photo library (`/candidate-photos`, approved photos with credit/licence/source, honest empty state); donation pledges (`/donate`, pledged-only records, no charge taken, public totals/recent list with anonymisation); GitHub Actions CI (tests + tsc + build). Security hardening in the same cycle: scoped authorization for submission show, evidence download, discrepancy index/show/update (incl. self-review block), and agent assignments (scoped managers can now actually create while the list is placement-scoped); enrollment chain completion for partial placements, PartyAdmin state requirement, supervisor-scope validation and re-wiring on reassignment, scoped enrollment geography feed; CSP per-request script nonces (no `unsafe-inline` for scripts), static-asset security headers in Apache and the dev router, pinned session cookie name, MapLibre worker shipped through Vite (map renders error-free), 44px touch hit areas. `composer update` cleared all 35 advisories (post-update audit clean); `npm audit` clean. Responsive visibility audit at 320–1440px across public and console pages (standings names wrap instead of truncating, wordmark uses the compact brand on phones, Elections filter fits 320px). New tests: `EnrollmentEndToEndTest`, `ScopedAccessTest`, `VerificationChecksTest`, `PlannedFeaturesTest`. Full suite: 216 passed (1892 assertions); `npx tsc --noEmit` and `npm run build` pass. Remaining PLANNED by design: Reverb realtime (polling fallback in use), Flutter mobile app (external build), deployment execution (needs approval), axe audit.

## 2. Architectural guardrails
- Modular monolith with service layer + repositories where it earns its keep; no premature microservices.
- API-first JSON endpoints for cascading geography/candidates and future mobile/realtime clients.
- Domain invariants enforced server-side; UI guards are convenience only.
- PostgreSQL source of truth; cache/queue/websockets optional and never required for correctness.
- Every displayed election value carries provenance and freshness; missing values are omitted, never estimated.
- State-scoped races use `elections.state_id`; future district races use explicit `election_races`.
- Demo fixtures are separate, labelled and blocked in production; no fake election results in production paths.
- Evidence and PII encrypted/restricted; signed forms are private; no third-party/INEC assets copied.
- Accessibility, mobile-first layout, keyboard/focus support and reduced-motion support are acceptance criteria.
- Zero-downtime-capable migrations and rollback notes for every schema change.

## 3. Phases and acceptance criteria

### Phase 1 — Foundation (VERIFIED)
Acceptance:
- Fresh install seeds geography, parties, elections and archive data without manual SQL.
- Auth/RBAC/audit protect private routes; health endpoint works; seeders idempotent.
- Production build passes; core public pages render without console errors.

### Phase 2 — Data platform (PARTIALLY VERIFIED)
Work:
1. Full 2023 archive: all presidential candidates and state-level results, then PU-level IReV rows where legally/operationally permitted.
2. 2026 Ekiti/Osun candidate and result import from official sources.
3. Official 2027 presidential list import when published, with the same reconciliation discipline.
4. Senate/HOR/State Assembly schema (`election_races`, `race_id`, district/constituency) before any import.
5. PU component/sub-unit schema only with an authoritative source.
6. Robust PDF/table parser with page/row provenance and fail-closed reconciliation.
7. Data-source register updated before ingestion; licences and retrieval dates recorded.

Acceptance:
- Every imported row traces to a registered source and a checksum/manifest.
- Reconciliation counts balance (`official rows = imported + excluded + placeholders + corrections`).
- No candidate/result rows from unverified-only or unverified data.
- Admin import preflight reports missing/duplicate/unmatched rows and refuses partial silent imports.
- Data coverage dashboard reports completeness by state/race and labels gaps.

### Phase 3 — Citizen experience (PARTIALLY VERIFIED)
Work:
1. Election archive/detail: complete candidate and result views, filters, provenance, freshness and status labels.
2. Geography drill-down: state→LGA→ward→PU with real result aggregation and empty/error states.
3. Candidates: official names/running mates; licensed photos or initials fallback; no scraped assets.
4. Compare candidates and parties with source-backed fields only.
5. Result explorer with PU→ward→LGA→state→national aggregation and download (CSV/JSON) with citations.
6. Search across elections, states/LGAs/wards/PUs, candidates and parties with accessible results.
7. Public methodology, corrections and changelog pages.
8. Accessibility audit (axe) and mobile verification for every public page.

Acceptance:
- No placeholder or fabricated value is visible; empty states explain what is missing and why.
- Every result shows source, freshness, verification status and reporting-unit coverage.
- Aggregation reconciles to the national baseline where applicable.
- Keyboard-only and screen-reader checks pass core journeys; no critical axe findings.

### Phase 4 — Reporting and verification (VERIFIED web; hardening pending)
Work:
1. Harden EC8A form: map every field, optional/required rules, party-agent fields where appropriate, and clear guidance.
2. Ensure submitted votes are persisted per ballot candidate and total valid/rejected/cast arithmetic is enforced.
3. Evidence pipeline: signed forms, checksum, previews, private access, retention and delete policy.
4. Five checks: completeness, arithmetic, turnout plausibility, evidence match and cross-source consistency.
5. Agent assignment/check-in and coverage tracking.
6. Offline queue in Flutter with encrypted local storage and idempotent sync.
7. SMS/USSD fallback only with a documented provider and consent.

Acceptance:
- A polling officer can complete the form on mobile, attach the signed EC8A, submit and receive a reference.
- Duplicate, out-of-state, unknown-party and no-candidate submissions fail closed.
- Reviewers can approve/reject with notes; statuses propagate; every action is audited.
- Offline submissions sync exactly once and never overwrite reviewed data.

### Phase 5 — Trust, participation and funding (PARTIALLY VERIFIED)
Work:
1. Volunteer application, consent, referral and verification workflow.
2. Coverage page from real assignment/reporting data.
3. Opinion polls with methodology, sample size and prominent non-result disclaimer.
4. Section 134 projection calculator with sourced formula, assumptions and scenario labels.
5. For-media data downloads, press kit and citation guidance.
6. Donation pledges/ledger; live payment only with a licensed provider and reconciliation.
7. Privacy notice, terms, data-subject request path, retention schedule and cookie/consent behavior.

Acceptance:
- Polls are visually and semantically separate from official results.
- Projection output is labelled as a scenario, never a prediction or result.
- Money movement is disabled unless provider credentials and reconciliation exist.
- Every form stores consent and exposes a deletion/export path where required.

### Phase 6 — Security and performance (IN PROGRESS)
Work:
1. Complete OWASP Top 10 review: auth/session, access control, injection, XSS/CSRF, SSRF, uploads, secrets, logging, business logic.
2. ZAP baseline against `127.0.0.1:8000` only; document findings and fixes.
3. k6 smoke/load/stress with latency/error thresholds; no tests against third-party/INEC.
4. Dependency audit (`composer audit`, `npm audit`), secret scan and lockfile review.
5. DB backup/restore drill, rate-limit verification, upload abuse tests and CSP tightening.
6. Optional DB-backed sessions/queues/websockets; production TLS/proxy documentation.
7. Audit-log tamper resistance and PII minimization review.

Acceptance:
- No high/critical unresolved security finding in the owned environment.
- ZAP baseline report retained; k6 thresholds met at documented load.
- Backups restore successfully; secrets never appear in logs or repository.
- Security claims are evidence-based, not aspirational.

### Phase 7 — Realtime, maps and operations (NOT STARTED)
Work:
1. Reverb events for verified/rejected submissions and coverage updates; polling fallback.
2. Accessible map with keyboard/list fallback and no color-only meaning.
3. Observability: structured logs, metrics, health/readiness, error tracking, alert thresholds.
4. CI: lint, types, tests, build, security scans; protected deployment workflow.
5. Deployment docs, migrations strategy, rollback, backups, retention and incident runbook.

Acceptance:
- WebSocket failure degrades to polling without data loss.
- Map is usable without a pointer and exposes the same facts as the list.
- CI fails on tests/type errors; deploy and rollback are documented and rehearsed (not executed without approval).

### Phase 8 — Flutter app (NOT STARTED)
Work: offline PU reporting, EC8A capture, encrypted queue, sync, conflict resolution, review, accessibility, device tests.
Acceptance: airplane-mode submission survives restart and syncs once; conflicts are surfaced, never auto-overwritten.

## 4. Second-wave whole-system audit
After the above phases, run an independent audit with a fresh requirement matrix. Verify:
1. Every route/page/button/action is implemented or explicitly disabled with a reason.
2. Every displayed number traces to a registered source or a labelled computation.
3. Every mutation enforces authorization, validation, idempotency and audit.
4. Every documented feature is reachable by its intended role and has an automated test.
5. Every empty/error/loading state is honest and actionable.
6. No demo data, placeholder person, orphan record or dead link remains.
7. Security, accessibility, responsiveness and performance meet the acceptance criteria above.
8. Operations can install, seed, import, back up, restore, deploy and roll back using only the docs.

Deliverables: audit report with VERIFIED/PARTIAL/BROKEN/MISSING per requirement, evidence links, screenshots/tests, risk register, remediation plan and a release/no-release recommendation.

## 5. Immediate order of work
1. Finish documentation refresh and re-run the full suite; update the recorded counts.
2. Map `/submission/create` against EC8A and close field/validation gaps.
3. Run dependency audits and ZAP baseline; fix findings.
4. Run k6 smoke/load against the local app; record thresholds.
5. Re-index `codebase-memory`; clean browser-audit data, E2E submission/evidence and screenshots.
6. Start Phase 2 data gaps (2023 full archive, 2026 off-cycle, race schema) and Phase 7 operations.
7. Execute the second-wave audit and produce the checkpoint report.
