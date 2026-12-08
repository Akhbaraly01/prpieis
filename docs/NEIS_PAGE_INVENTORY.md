# NEIS PAGE INVENTORY

**Reference investigated:** https://neis.ng/media (Page 1) — 2026-12-04; remaining public pages swept 2026-12-05, Playwright, desktop 1366×768.
**Purpose:** behavioural and information-architecture research only. No markup, assets or copy are reused.

| ID | Route | Page | Access | Observed purpose | Our route | Status |
|---|---|---|---|---|---|---|
| P01 | `/media` | Landing / media | Public | Full marketing landing: hero, live result preview, modules, verification, archive, FAQ, funding | `/` | INVESTIGATION COMPLETE; implementation in progress |
| P02 | `/elections` | Elections | Public | Live/archived election results, filters, drill-down, sourcing | `/elections` | INVESTIGATED — presidential/governorship/senate/HOR/assembly/Lagos pages snapshotted; implementation in progress |
| P03 | `/situation-room` | Situation room | Private | Agent status, report queue, review workflow | `/situation-room` | INVESTIGATED (public marketing page; room behind auth) — our queue + inline review IMPLEMENTED |
| P04 | `/volunteer` | Civic agent network | Public form | Agent recruitment/coverage | `/volunteer` | INVESTIGATED — 4-step registration wizard observed |
| P05 | `/coverage` | Agent coverage | Public | Geographic coverage of civic agents | `/coverage` | INVESTIGATED |
| P06 | `/civicpolls` | Opinion polls | Public | Civic opinion polling, clearly non-official | `/civicpolls` | INVESTIGATED — page snapshotted; implementation planned |
| P07 | `/simulate` | Projection lab | Public | Constitutional projection calculator | `/simulate` | INVESTIGATED — projection page snapshotted; implementation planned |
| P08 | `/methodology` | Methodology | Public | Verification checks and data lineage | `/methodology` | INVESTIGATED — 11-section specification index observed |
| P09 | `/for-media` | Newsroom | Public | Datasets, press resources, citations | `/for-media` | INVESTIGATED |
| P10 | `/candidate-photos` | Candidate photos | Public | Candidate image library with provenance | `/candidate-photos` | INVESTIGATED — 6% coverage, 901/15,366 verified |
| P11 | `/login` | Sign in | Public | Account authentication | `/login` | INVESTIGATED + our /login IMPLEMENTED |
| P12 | `/donate` | Funding | Public | Donation/pledge + transparency ledger | `/donate` | INVESTIGATED |
| P13 | `/support` | Support/contact | Public | Contact and help | `/support` | INVESTIGATED |
| P14 | `/privacy` | Privacy | Public | Privacy notice (NDPA) | `/privacy` | INVESTIGATED |
| P15 | `/terms` | Terms | Public | Terms of use | `/terms` | INVESTIGATED |
| P16 | `/media` (ours) | Media citations | Public | Published citations and corrections policy | `/media` | PLANNED |
| P17 | `/admin` | Administration | Private | Users, geography, elections, audits | `/admin` | INVESTIGATED — 404 publicly; private |
| P18 | `/party` | Party results management | Private | Party-scoped collation and comparison | `/party` | INVESTIGATED — redirects to `/login` |

## 2026-12-05 sweep observations
- **`/volunteer`** (P04): 4-step wizard. Step 1 polls unit via cascading State → LGA → Ward → Polling Unit selects, manual PU-name fallback, optional geolocation verification. Also "Resume Verification / Check Status", agent login (`/agent/login`), links to coverage/candidate photos/privacy/terms/support.
- **`/coverage`** (P05): PU finder; national snapshot (176,846 PUs; fully/well/partial/not covered; 31.6% coverage at capture) with "up to three agents per PU" definition; state coverage percentages, zone view, priority gaps, mobilize links, methodology link. Explicit note that coverage is not official results.
- **`/methodology`** (P08): 11-section specification index — institutional charter/non-partisanship, canonical geography (37 units/774 LGAs/8,809 wards/176,846 PUs), 5-tier collation + consensus + forensic audits, field agent PWA/offline ingest, observer credibility, Civic Polls V2 anti-Sybil, Section 134 presidential simulator, Citizen Watch moderation, high-concurrency CQRS/DR, NDPA 2023 governance/corrections/open data, voter-register audit. Baseline 93,755,885 registered voters; 5 offices.
- **`/for-media`** (P09): unit results + EC8A sheet + IReV upload side-by-side, five checks (accreditation, votes cast, register figure, IReV comparison, published totals), summaries re-added from units, embeds/data tokens, newsroom access mailto.
- **`/candidate-photos`** (P10): race browser (President/Governor/Senate/Reps/Assembly), per-candidate portrait slots with verified counts, upload/flag flows, tamper-evident approval before locking a ballot, photo coverage 6% (901/15,366).
- **`/login`** (P11): three access points (Command Centre, Subscriber, Field Agent), email/password/agent-code fields, remember-me, `/reset-password`, install-app prompt, link back to public results.
- **`/donate`** (P12): live fund status (raised/target/supporters/%), preset + custom amounts, donor name/email/anonymity, Paystack checkout (card details never collected), public transparency ledger with search, cost-per-polling-unit framing.
- **`/support`** (P13): help search, quick-troubleshooting tiles (results, login, subscription, data/API/webhooks, general), FAQ accordion, email support; hotline "coming soon".
- **`/privacy`** (P14): NDPA 2023 charter with controller scope, lawful bases, product isolation, field-observer protection, ballot secrecy, retention, rights and redress (8 sections).
- **`/terms`** (P15): scope of use, prohibition of unofficial winner declaration, auditing/geolocation, liability (4 sections); INEC-only declaration notice.
- **`/situation-room`** (P03): public marketing page for a private campaign collation room; six parts (collation, my agents, EC8A photos, discrepancies, legal evidence, API/webhooks), three room tiers, enquiry CTA.
- **`/watch`** (extra, linked from methodology): Citizen Election Watch community board with state/LGA filters, newest/most-discussed/most-helpful sorting, posts with like/dislike/reply/report/share/save, saved discussions, email preferences.
- Additional routes observed: `/community`, `/civic`, `/projection`, `/reset-password`, `/agent/login`.
- `/admin` returns 404 to the public; `/party` redirects to `/login`.

## Reference navigation graph (observed)
- Header: logo → `/`; Donate → `/donate`; theme toggle; Live elections → `/elections`; mobile menu.
- Hero: `/elections`, `/situation-room`.
- Module cards: `/elections`, `/situation-room`, `/volunteer`, `/civicpolls`, `/simulate`, `/methodology`, `/for-media`.
- Archive: `/elections`, `/elections?election_id=3&race=governor`, `/elections?election_id=2&race=governor`.
- Footer: `/elections`, `/situation-room`, `/simulate`, `/civicpolls`, `/candidate-photos`, `/coverage`, `/volunteer`, `/methodology`, `/for-media`, `/media`, `/donate`, `/support`, `/privacy`, `/terms`.
- Auth entry: `/login` (from situation-room campaign card).

## Landing page section order (observed)
1. Sticky header with theme toggle.
2. Hero (headline, subcopy, dual CTAs).
3. Operating scale statistics.
4. Live election preview with candidate standings + coverage.
5. Media citations strip.
6. “Why this exists” statement.
7. Seven module cards.
8. Verification (five checks + geographic hierarchy + methodology links).
9. Campaign/private enquiry section.
10. Situation-room sample metrics.
11. Election archive cards.
12. Press quotes/audience sections.
13. Funding section.
14. FAQ accordion.
15. Footer (platform, trust, legal, social).
