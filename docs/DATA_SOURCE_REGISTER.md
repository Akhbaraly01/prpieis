# DATA SOURCE REGISTER

Every published value must trace to an entry here. Unregistered data must not be displayed.

**Last reviewed:** 2026-12-06.

## Authoritative election data
| ID | Dataset | Publisher | URL | Licence / terms | Use | Status |
|---|---|---|---|---|---|---|
| DS-001 | 2023 Presidential election national declaration | INEC | https://www.inec.gov.ng / https://inecelectionresults.ng | Public official results; cite INEC | Archived national totals and aggregate baseline | IMPLEMENTED — verified figures seeded (top four, valid/cast/registered/rejected, reporting units) |
| DS-002 | IReV polling-unit result sheets (EC8A) | INEC | https://www.inecelectionresults.ng | Public portal terms | Evidence comparison for verification checks | PLANNED — no bulk scraping; compare only against official sheets |
| DS-003 | Polling units, wards, LGAs, states | INEC | https://www.inec.gov.ng | Public directory | Geography hierarchy (176,846 PUs; 8,809 wards; 774 LGAs; 37 states + FCT) | IMPLEMENTED — full hierarchy imported via `reits:import-geography`; 0 orphans; per-ward captured totals reconciled |
| DS-004 | Registered voters per polling unit (2023 register baseline) | INEC (via CCIJ public dataset) | https://www.inec.gov.ng / `platform/data/inec-registered-voters/voter_info.csv` (see SOURCE.md there) | Public aggregate counts; no personal data | Per-polling-unit registered-voter denominators | IMPLEMENTED — `php artisan inec:sync-registered-voters` updates polling units, box-01 rows and ward rollups; Bauchi reconciles exactly to INEC 2,749,268 across 5,423 PUs (6 PUs carry 0 in the source register); file totals match INEC 2023 state totals for 35/37 states+FCT, with Akwa Ibom (-112,778) and Kogi (-56,583) source shortfalls reported by the command |
| DS-005 | Election timetable and 2027 calendar | INEC | https://www.inecnigeria.org/elections/2027-general-elections-update | Public official timetable | Election calendar and statuses | IMPLEMENTED — presidential 2027-01-16; governorship/state assembly 2027-02-06; off-cycle races respected |
| DS-006 | 2027 governorship official final candidate lists | INEC | https://www.inecnigeria.org/press/updated-final-list-of-candidates-for-2027-governorship-election | Public official publication; retain source URLs and retrieval date | Candidate names, parties, running mates for 28 governorship elections | IMPLEMENTED — 28 state PDFs saved under `data/inec-final-lists/`; 445 candidates imported; reconciliation report retained |
| DS-007 | 2027 presidential official final candidate list | INEC | Not yet imported | Public official publication | Presidential candidates | BLOCKED — no candidate rows until the official list is imported; no placeholders |
| DS-008 | Party register | INEC | https://www.inec.gov.ng | Public official register | Party acronyms, names and colours | IMPLEMENTED — 21 parties; official token `YP` mapped to canonical `YPP` rather than creating a party |

## Reference/context data
| ID | Dataset | Publisher | Use | Status |
|---|---|---|---|---|
| DS-010 | Nigeria state and LGA names | Public administrative record (INEC/NBS) | Geography seed | IMPLEMENTED — 37 states, 774 LGAs |
| DS-011 | Registered political parties | INEC | Party registry | IMPLEMENTED — 21 canonical parties; colours curated; no invented parties |
| DS-012 | Candidate names, running mates and photos | INEC official lists / licensed party publications | Candidate pages and photo library | NAMES/RUNNING MATES IMPLEMENTED for 2027 governorship; PHOTOS DEFERRED — no external asset downloads; `photo_path` stays null without a licence |
| DS-013 | Newsroom citations | Publisher websites | Media citations page | LINK-ONLY; quote with attribution and date |

## Prohibited
- Scraped third-party/INEC content, private data, or any dataset without a documented licence.
- Fabricated results, turnout, agent counts, candidates, citations or donors.
- Presenting opinion-poll output as election results.
- Importing `COURT ORDER` placeholders as people, or treating a party token that is not in the register as a new party.

## Development fixture policy
- Development seeds may contain clearly labelled fixture records only where real data cannot be verified yet; fixtures carry `is_demo = true`, render a persistent "Demo data" badge, and are blocked when `APP_DEMO_MODE=false`.
- Production deployment fails closed if unverified demo data is present.
- The 2027 presidential election intentionally has zero candidates until DS-007 is imported. The UI and submission validator fail closed with an honest empty state.

## 2027 governorship reconciliation evidence
- Inputs: 28 per-state official PDFs, saved INEC press page (`data/inec-final-lists/index.html`), curated dataset (`data/inec-final-lists/candidates-2027-official.json`), machine-readable report (`data/inec-final-lists/verification-report.json`).
- Report keys: `dataset_candidates`, `official_candidate_rows`, `found`, `missing`, `corrected`, `excluded_unverified_extras`, `placeholders`, `party_corrections`, `importable_candidates`, `all_official_rows_accounted_for`.
- Result: 450 dataset rows, 446 official rows, 445 found, 0 missing, 1 corrected, 4 unverified extras excluded, 1 placeholder, 1 party correction, 445 importable, all official rows accounted for.
- Excluded extras: Abia `Ogah Iroetugo Ndubuisi` (NDC); Adamawa `Abdulrahman Bashir Haske` (APM); Borno `Goni Bulama` (AA); Sokoto `Bello Hassan` (A).
- Kano NDC `COURT ORDER` placeholder retained but not imported; Kano has 19 DB candidates against 20 official rows.
- Plateau correction: `Jiga Isa Jarzuka` (APGA) → `Jega Isa Arzuka`.
- Delta `YP` → canonical `YPP` with `official_party: "YP"`.
- State-code aliases for import: `KE` (local Kebbi) matches curated `KB`; `RI` (local Rivers) matches curated `RV`. Matching is by normalized state name, not raw code.
- Importer: `php artisan inec:import-2027-candidates` (`--path`, `--fresh`, `--dry-run`); it verifies 28 states / 445 candidates and refuses to invent missing rows.

## REITS capture dataset (behavioural / information-architecture only)
- Captured: 1,599 distinct (LGA, race) directory pairs → unioned to exactly 8,809 wards across 774 LGAs; 8,809 polling-unit list pages → 176,846 polling units with per-ward `captured == pus_total` everywhere.
- State candidate files: 138/148 real 2027 state-level files captured; gubernatorial 450/450; assembly 10,020/10,020; total 15,366 real candidate rows (presidential captured separately via `/api/v1/results/national/13`, race 1504, 19 candidates).
- Stored under `data/reits-capture/` (raw + normalized). Used as a reference cross-check only; no third-party markup, assets or copy are reused in the platform.
- `data/reits-capture/candidates-2027.json` is unverified against INEC (`verification_status: unverified_against_inec`) and must not be imported blindly.
- Import tool: `php artisan reits:import-geography` (`app/Console/Commands/ImportReitsGeography.php`, backed by `app/Support/GeographyCaptureImporter.php`). Idempotent upsert; `--fresh` replaces synthetic geography and dependent result rows; `--dry-run` validates without writing.
- Verified import result: states 37, lgas 774, wards 8,809, polling_units 176,846; 0 orphan wards, 0 orphan polling units, 0 wards without polling units.
- `GeographyCompletionSeeder` delegates to `GeographyCaptureImporter` so fresh installs seed real geography.

## Provenance presentation rules
- Election pages must show dataset, publisher, reliability, retrieval date and source link.
- Candidate rows display only name, party, running mate and source-backed metadata; no unlicensed photo is shown.
- A value without a register entry or an official source is omitted, not estimated.
- INEC alone declares official results; platform submissions and reviews are evidence workflows, not declarations.
