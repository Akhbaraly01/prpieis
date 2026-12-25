# Deployment Runbook — REITS

**Target stack:** GitHub → Render (Docker) → Aiven PostgreSQL → Cloudflare (later)
**Audited:** 2026-12-09
**Application root in this repository:** `platform/`

This document records the verified deployment path for REITS (Realtime Election Intelligence Tracking System). It contains no secrets. Every credential lives
in the Render dashboard or in the operator's own shell.

---

## 1. What the application actually is

| Item | Value | Status |
|---|---|---|
| Framework | Laravel 13.45.0 | VERIFIED |
| Language runtime | PHP 8.5.4 locally, `^8.3` required | VERIFIED |
| Frontend | Inertia 3 + React 19 + TypeScript, Vite 7, Tailwind 4 | VERIFIED |
| Database | PostgreSQL 18.3 locally (pgsql driver) | VERIFIED |
| Session / cache / queue | `database` driver for all three | VERIFIED |
| Broadcast | `log` — no Reverb/Pusher config file present | VERIFIED |
| Queued jobs | none dispatched anywhere in `app/` | VERIFIED |
| Scheduled tasks | none (`routes/console.php` holds only the stock `inspire` command) | VERIFIED |
| File storage | `local` disk → `storage/app/private` (evidence uploads) | VERIFIED |
| Health endpoint | `GET /up` → `{"status":"ok"}` | VERIFIED |
| Entry point | `public/index.php`, Apache document root must be `public/` | VERIFIED |

**Consequence:** one container is enough. No worker service, no cron service,
no Redis, no websocket service. Adding any of them would be unnecessary cost.

---

## 2. Local verification baseline (2026-12-09)

| Check | Command | Result |
|---|---|---|
| Test suite | `./vendor/bin/phpunit --no-coverage` | **84 tests, 611 assertions, OK** |
| TypeScript | `npx tsc --noEmit` | **clean, exit 0** |
| Frontend build | `npm run build` | **built in 1m30s**, 2903 modules |
| Migrations | `php artisan migrate:status` | **33 migrations, all applied** |
| Cache warming | `config:cache`, `route:cache`, `view:cache`, `event:cache` | **all succeed** |

> Note: `php artisan test` and `php artisan serve` fail in the sandboxed shell
> used for this audit because Symfony's Windows environment-block limit is
> exceeded when a child process is spawned. `phpunit` and `php -S` run directly
> and are the authoritative results above. This is an environment limitation,
> not an application defect.

---

## 3. Database migration strategy

The local database is **1069 MB**, but that figure is almost entirely synthetic:

| Table | Rows | `is_demo = true` |
|---|---|---|
| `polling_unit_results` | 2,386,984 | 2,386,972 |
| `result_submissions` | 143,155 | 143,152 |
| `polling_unit_boxes` | 176,846 | 0 |
| `polling_units` | 176,846 | — |
| `election_candidates` | 15,380 | — |
| `elections` | 1,491 | 0 |
| `wards` / `lgas` / `states` | 8,809 / 783 / 37 | — |

Aiven Free-1 provides **1 GB** of storage. Restoring everything is both
impossible and wrong: it would publish 143k fabricated submissions as
production records.

**Agreed scope:** full reference data plus only `is_demo = false` operational
rows. Restored footprint measured at **107 MB**.

**Why not `pg_dump` the whole database?** The local server is PostgreSQL 18.3;
Aiven's free tier runs an older major version. Restoring an 18.x schema dump
would be an unsafe downgrade. Instead the schema is created by the
application's own `php artisan migrate`, which is version-portable, and only
row data is imported.

### Commands

```bash
# 1. Export locally (writes ~40 MB to .workbuddy-ai/backups/dataset)
bash deploy/export-dataset.sh

# 2. Import into Aiven (DB_URL never echoed, never written to disk)
export DB_URL='postgres://...@.../defaultdb?sslmode=require'
bash deploy/import-dataset.sh
```

`import-dataset.sh` refuses to run against a non-empty database unless
`ALLOW_NONEMPTY=1` is set, and never drops or truncates anything.

### Verified on a scratch database

The full export → migrate → import path was rehearsed against a local
`reits_restore_test` database:

| Table | Restored | Matches source |
|---|---|---|
| states | 37 | yes |
| lgas | 783 | yes |
| wards | 8,809 | yes |
| polling_units | 176,846 | yes |
| polling_unit_boxes | 176,846 | yes |
| elections | 1,491 | yes |
| election_candidates | 15,380 | yes |
| parties | 21 | yes |
| users | 11 | yes |
| role_permissions | 105 | yes |
| polling_unit_results | 12 | yes (verified only) |
| result_submissions | 3 | yes (verified only) |
| evidence_files | 3 | yes |

Orphan polling units (no parent ward): **0**. Database size: **107 MB**.

### Application smoke test against the restored dataset

Served with `APP_DEMO_MODE=false APP_ENV=production`:

| Route | Result |
|---|---|
| `/up` | 200 |
| `/` | 200 |
| `/elections` | 200 |
| `/elections/2027-benue-governorship-election` | 200 |
| `/states/BA` | 200 |
| `/lgas/NG-OS-01` | 200 |
| `/wards/AB-01-01` | 200 |
| `/polling-units/BA-16-04-014` | 200 |
| `/api/states` | 200 |
| `/login` | 200 |
| `/admin`, `/submission`, `/discrepancies`, `/situation-room` | 302 → `/login` (auth enforced) |

Security headers confirmed on every response: `X-Content-Type-Options`,
`X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and a full
`Content-Security-Policy`.

---

## 4. GitHub publication

Repository: `https://github.com/aliyuok01/prpieis.git` — **confirmed empty**
(no branches, no commits, `size: 0`, default branch `main`).

Local state: branch `master`, 3 commits, clean working tree, no secrets in
history (only `.env.example` was ever committed).

**Blocker:** this machine authenticates to GitHub as `Akhbaraly01`, which has
no write access to `aliyuok01/prpieis`:

```
remote: Permission to aliyuok01/prpieis.git denied to Akhbaraly01.
```

Resolve by adding `Akhbaraly01` as a collaborator with write access, or by
authenticating as `aliyuok01`. Then:

```bash
git push origin master:main
```

No force-push is needed or permitted: the remote is empty.

---

## 5. Render service

`render.yaml` at the repository root defines a single Docker web service:

- **Root directory:** `platform`
- **Dockerfile:** `platform/Dockerfile` (two stages: Node 22 builds Vite assets, PHP 8.5 + Apache serves)
- **Health check:** `/up`
- **Plan:** free (note: free instances sleep after inactivity and have ephemeral disk)

### Environment variables to set in the dashboard

| Key | Value | Notes |
|---|---|---|
| `APP_KEY` | `base64:...` | generate with `php artisan key:generate --show` |
| `APP_URL` | `https://<service>.onrender.com` | update after Cloudflare is added |
| `DB_URL` | Aiven service URI | the only database secret |
| `APP_SUPPORT_EMAIL` | real address | used in public copy |
| `RUN_MIGRATIONS` | `true` | pending migrations run on container start |
| `APP_DEMO_MODE` | `true` | Bauchi governorship scenario demo data is visible and labelled as synthetic |
| `RUN_BAUCHI_SCENARIO_SEEDER` | `true` | entrypoint runs the idempotent Bauchi scenario seeder on start (skips real box-01 units) |

Everything else is already pinned in `render.yaml`.

### Known limitation: uploads do not survive a deploy

`EvidenceUploadController` writes to the `local` disk, hardcoded. On a Render
free instance that filesystem is ephemeral. Accepted for the pre-launch phase;
resolve before real evidence collection begins, either with a paid Render
persistent disk or by moving the evidence disk to S3-compatible storage.

---

## 6. Cloudflare

No domain has been registered for this project yet. Until one exists, the
deployment lives on the `onrender.com` hostname and `APP_URL` stays on that
host. When a domain is available:

1. Add the site in Cloudflare, keep existing MX/SPF/DKIM/DMARC records intact.
2. Create `CNAME  @  →  <service>.onrender.com` (DNS-only while verifying, then proxied).
3. Add the custom domain in Render and complete ownership verification.
4. Set SSL/TLS mode to **Full (strict)**.
5. Update `APP_URL` and redeploy so cookies and generated URLs use the new host.
6. Set `SESSION_SECURE_COOKIE=true` (already default in `render.yaml`).

Do not change nameservers until every existing record has been inventoried.

---

## 7. Rollback and recovery

- **Local database backup:** `.workbuddy-ai/backups/transparency-local-*.dump`
  (`pg_restore` format, full 1069 MB database, created before any change).
- **Dataset export:** re-runnable at any time via `deploy/export-dataset.sh`.
- **Aiven:** enable the free daily backup if the plan allows; otherwise take a
  `pg_dump -Fc` of the service before each schema change.
- **Render:** every deploy is a git commit; roll back by reverting the commit
  and letting auto-deploy run.

---

## 8. Open items carried from the audit

| # | Item | Impact |
|---|---|---|
| 1 | GitHub write access for this machine | blocks publication |
| 2 | Aiven service URI | blocks database migration |
| 3 | Render account access | blocks first deploy |
| 4 | No domain registered | custom domain deferred |
| 5 | Ephemeral upload storage | evidence lost on redeploy |
| 6 | `role_permissions` imported but `roles` table empty | custom roles unused in production; role defaults intact |
| 7 | No CI workflow | checks remain local-only (KI-09) |
