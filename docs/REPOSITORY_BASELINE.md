# REPOSITORY BASELINE

**Captured:** 2026-12-04
**Path:** `C:\Users\Lenovo\Desktop\transparency`
**Shell:** Windows PowerShell 5.1 (win32)

## Initial state (verified)
- The directory contained exactly one entry: `.playwright-mcp/` (browser evidence from the reference-system investigation).
- No source code, no `package.json`, no `composer.json`, no database, no CI configuration.
- `git rev-parse --is-inside-work-tree` → exit 128, "not a git repository". The project was **not** a git repository.

## Decision
This is a **greenfield build**. A new monorepo was initialized with an empty git repository (no commits created). All application code is original work; the reference system is used only for behavioural and information-architecture research.

## Verified toolchain
| Tool | Version | Notes |
|---|---|---|
| PHP | 8.5.4 (ZTS, VC22 x64) | Meets Laravel 13 requirement (PHP ≥ 8.3) |
| Composer | 2.9.7 | PHP binary `C:\xampp\php\php.exe` |
| Node.js | v26.12.1 | |
| npm | 11.11.0 | |
| Git | 2.53.0.windows.2 | |
| Docker | 29.9.2 client | Daemon not running at baseline |
| Flutter | 3.50.1 stable | Dart 3.14.0 |
| Python | 3.14.3 / pip 26.0.1 | |
| .NET | not installed | Not required for the chosen stack |

## Services
- PostgreSQL/PostGIS, Redis and MinIO are provisioned through Docker Compose. Docker Desktop was not running at baseline; a local fallback (SQLite) may be used for tests while the compose stack remains the canonical development target.
- No pre-existing database or credentials were present or reused.

## Evidence retained
- `.playwright-mcp/page-2026-12-04T03-27-45-087Z.yml` — reference accessibility snapshot.
- `.playwright-mcp/page-2026-12-04T03-28-16-409Z.png` — desktop 1366×768.
- `.playwright-mcp/page-2026-12-04T03-28-28-782Z.png` — mobile 390×844.

## Constraints carried into the build
- PowerShell is the host shell; scripts must be PowerShell-compatible.
- No secrets, API keys or credentials were found in the workspace, and none may be committed.
- The reference site must never be attacked, scraped at scale, or subjected to load tests.
