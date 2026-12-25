# REITS (Realtime Election Intelligence Tracking System) — Demo Credentials

Pre-seeded demo login for **every built-in role**. Use these to test
role-based access control, sidebar visibility and placement scoping.
APC candidates lead every seeded election (demo submissions, Bauchi
scenario, EC8 collation chain and declared-vote fixtures).

- **URL:** http://127.0.0.1:2027 (local dev server; production URL varies)
- **Login:** /login

The sidebar on every console page shows exactly the pages the signed-in
role can open (server-enforced via `workspace.adminHrefs`). Seeded tier
accounts are placed in the Bauchi chain (state → LGA → ward →
polling unit) so their EC8/submission workflows actually engage.

## Demo User Accounts

| Role (slug) | Email | Password | Scope | Landing page |
|---|---|---|---|---|
| Super Admin (`super_admin`) | `admin@transparency.local` | `admin123456` | National | `/admin/dashboard` |
| Administrator (`admin`) | `administrator@transparency.local` | `admin123456` | National | `/admin/dashboard` |
| Party Admin (`party_admin`) | `party@transparency.local` | `party123456` | Bauchi State | `/admin/dashboard` |
| Analyst Admin (`analyst_admin`) | `analyst@transparency.local` | `analyst123456` | National | `/admin/analytics` |
| State Admin (`state_admin`) | `state@transparency.local` | `state123456` | Bauchi State | `/admin/states` |
| LGA Admin (`lga_admin`) | `lga@transparency.local` | `lga123456` | Bauchi LGA | `/admin/lgas` |
| Situation Room Admin (`situation_room_admin`) | `situation@transparency.local` | `situation123456` | National | `/situation-room` |
| Ward Agent / Super Agent (`super_agent`) | `ward@transparency.local` | `ward123456` | Bauchi ward | `/submission/create` |
| Field Agent (`agent`) | `agent@transparency.local` | `agent123456` | Bauchi polling unit | `/submission/create` |
| Viewer (`viewer`) | `viewer@transparency.local` | `viewer123456` | Unplaced (read-only) | `/admin/dashboard` |

Additional per-state accounts exist in the local database
(`<state>.state@`, `<state>.lga@`, `<state>.ward@`, `<state>.pu@nigeriansvote.test`)
for all 37 states/FCT.

## What Each Role Can Do

### SUPER_ADMIN / ADMIN — National
- Everything: dashboard, hierarchy + contacts, messages, analytics,
  enrollment, users, RBAC console, parties/elections/candidates CRUD,
  submissions review, agent assignments, situation room, states/LGAs/
  wards/polling-units/geography (with CRUD), EC8A–EC8E uploads,
  audit logs, settings, volunteers/contacts/content.

### PARTY_ADMIN
- Dashboard, hierarchy, messages, parties, elections, candidates,
  submissions, analytics (view). Read-mostly oversight; no EC8 uploads,
  no user management.

### ANALYST_ADMIN
- Dashboard, hierarchy, messages, analytics (landing), parties,
  elections, candidates, submissions, situation room, states/LGAs/
  wards/polling-units/geography (view), audit logs. No writes to
  reference data, no user management.

### STATE_COORDINATOR role = STATE_ADMIN (`state_admin`, Bauchi)
- Own-state analytics/elections/candidates/submissions, situation room,
  states/LGAs/wards/polling-units/geography scoped to Bauchi,
  agent assignments, EC8D (state summary) for Bauchi only.
- Team delegation: a super admin can grant `users.team.view/manage`
  (optionally expiring) so the state head can enroll/manage only people
  inside Bauchi, never peers or superiors.

### LGA_SUPERVISOR role = LGA_ADMIN (`lga_admin`, Bauchi LGA)
- Own-LGA analytics/elections/candidates/submissions, situation room,
  LGAs/wards/polling-units/geography scoped to the LGA,
  agent assignments, EC8C (LGA summary) for that LGA only.

### SITUATION_ROOM_ADMIN
- Dashboard, hierarchy, messages, analytics, candidates, submissions,
  situation room (landing), polling-units/geography (view),
  agent assignments. No EC8 uploads, no reference-data writes.

### WARD_COLLATOR role = SUPER_AGENT (`super_agent`, Bauchi ward)
- Dashboard, hierarchy, messages, candidates, submissions (ward-scoped),
  situation room, polling-units/geography (ward-scoped),
  EC8A for units in the ward, EC8B (ward summary) for the assigned ward.
- Lands on `/submission/create` prefilled/locked to the ward.

### PU_AGENT role = AGENT (`agent`, Bauchi polling unit)
- Dashboard, hierarchy, messages, candidates, submissions (own unit),
  polling-units/geography (own area), EC8A for the assigned unit only.
- Lands on `/submission/create` prefilled/locked to the assigned
  state → LGA → ward → polling unit; foreign units are rejected
  server-side. Signed, correctly-tallied submissions auto-verify.

### DATA_ANALYST role ≈ VIEWER (`viewer`, read-only)
- Dashboard (landing), hierarchy (empty — unplaced), messages (empty),
  candidates, submissions. No writes anywhere; settings/EC8/analytics
  return 403 and do not appear in the sidebar.

## Command chain & contacts

Every officer can open **Hierarchy** from the sidebar to see their head
(with phone/WhatsApp/email) and everyone beneath them with contact
details, **Messages** to message only their direct reports and their
immediate head, and their placement chip (state/LGA/ward/polling unit)
in the sidebar. Unplaced non-national accounts fail closed (empty
tree, no foreign data).

## Security notes

- Passwords hashed with bcrypt; sessions HTTP-only, SameSite=Lax.
- CSRF on all state-changing endpoints; login throttled (5/min per
  email+IP); submission/upload rate limits apply.
- Every enrollment, RBAC change, EC8 upload and review is audit-logged.
- Demo accounts are for local/demo use only — change or remove them
  before any production deployment.
