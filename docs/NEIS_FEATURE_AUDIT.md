# NEIS FEATURE AUDIT

**Scope:** features observed on https://neis.ng/media (Page 1) and routes linked from it.
**Legend:** OBSERVED (verified in browser) · INFERRED (link/label only) · NOT OBSERVED.
**Rule:** we reimplement capabilities with original design and code; we never copy proprietary implementation or data.

| ID | Feature | Evidence | Status | Our requirement |
|---|---|---|---|---|
| F-001 | Sticky translucent header | Desktop + mobile screenshots | OBSERVED | REQ-NAV-01 |
| F-002 | Light/dark theme toggle with persistence | Snapshot + toggle present | OBSERVED | REQ-THEME-01 |
| F-003 | Responsive mobile menu | 390×844 screenshot, menu control | OBSERVED | REQ-NAV-02 |
| F-004 | Hero with dual CTAs | Snapshot | OBSERVED | REQ-HOME-01 |
| F-005 | Operating scale statistics (40K+, 176,846 PUs, 774 LGAs) | Snapshot | OBSERVED | REQ-HOME-02 |
| F-006 | Live election preview: race meta, reporting %, candidate standings, refresh time | Snapshot | OBSERVED | REQ-HOME-03 |
| F-007 | Coverage mini-panel | Snapshot | OBSERVED | REQ-HOME-04 |
| F-008 | Media citation strip (7 outlets) | Snapshot | OBSERVED | REQ-HOME-05 |
| F-009 | Seven module cards linking to product areas | Snapshot | OBSERVED | REQ-HOME-06 |
| F-010 | Five verification checks explained | Snapshot | OBSERVED | REQ-VERIFY-01 |
| F-011 | Geographic hierarchy PU→Ward→LGA→State→Declaration | Snapshot | OBSERVED | REQ-GEO-01 |
| F-012 | Private enquiry/sign-in entry | Snapshot | OBSERVED | REQ-PRIVATE-01 |
| F-013 | Situation-room sample metrics | Snapshot | OBSERVED | REQ-HOME-07 |
| F-014 | Election archive with statuses | Snapshot | OBSERVED | REQ-HOME-08 |
| F-015 | Funding target + ledger link | Snapshot | OBSERVED | REQ-FUND-01 |
| F-016 | FAQ accordion (4 items) | Snapshot | OBSERVED | REQ-HOME-09 |
| F-017 | Footer link groups + social links | Snapshot | OBSERVED | REQ-NAV-03 |
| F-018 | Elections listing and drill-down | Linked routes | INFERRED | REQ-ELECT-01 |
| F-019 | Situation room queue/review | Linked route | INFERRED | REQ-SIT-01 |
| F-020 | Volunteer applications | Linked route | INFERRED | REQ-AGENT-01 |
| F-021 | Opinion polls | Linked route | INFERRED | REQ-POLL-01 |
| F-022 | Section 134 projection calculator | FAQ text + linked route | INFERRED | REQ-PROJ-01 |
| F-023 | Candidate photo library | Footer link | INFERRED | REQ-MEDIA-02 |
| F-024 | Agent coverage map | Footer link | INFERRED | REQ-AGENT-02 |
| F-025 | Newsroom datasets | Linked route | INFERRED | REQ-MEDIA-01 |
| F-026 | Donation/payment | Linked route | INFERRED | REQ-FUND-02 |
| F-027 | Authentication | `/login` link | INFERRED | REQ-AUTH-01 |
| F-028 | Real-time updates | “Live” labels, refresh timestamp | INFERRED | REQ-RT-01 |
| F-029 | Offline agent capture | Not observable publicly | NOT OBSERVED | REQ-MOBILE-01 |
| F-030 | Party-private collation | Not observable publicly | NOT OBSERVED | REQ-PARTY-01 |

## Integrity observations
- Reference explicitly states independence from INEC/parties and that INEC declares official results.
- Reference labels a demo/sample situation-room metric; we must label any non-production fixture.
- Reference election cards mix concluded/pre-election states; status must be data-driven, never hard-coded.
- No dark-pattern or fake urgency observed on Page 1.
