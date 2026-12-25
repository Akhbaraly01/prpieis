# MCP CAPABILITY REGISTER

**Validated:** 2026-12-04
**Method:** one real, non-destructive call per server (no assumptions from configuration alone).

| # | Server | Status | Evidence | Intended use | Restrictions |
|---|--------|--------|----------|--------------|--------------|
| 1 | api-anything | AVAILABLE | `list_sites` returned 140+ public sites; writes disabled | Public reference data where a curated operation exists (e.g. docs, standards) | Read-only; no write actions; respect site terms |
| 2 | codebase-memory | AVAILABLE | Server reachable; no repository indexed yet | Structural graph, symbol search, architecture views once the repo is indexed | Index only local project source |
| 3 | context7 | AVAILABLE | `/laravel/docs` resolved; Laravel 13 requirements retrieved | Version-specific library/framework documentation | Documentation lookup only |
| 4 | filesystem | AVAILABLE | Workspace read/write confirmed | Controlled file operations inside the project root | Project root only |
| 5 | ghidra | AVAILABLE | `list_instances` succeeded; zero instances running | Native binary analysis if ever required for our own artifacts | Not needed for the web platform |
| 6 | k6 | AVAILABLE | `info` → v2.3.0 dev; cloud login absent | Load-test scripts for **our own** local/staging environments | Never target third-party or INEC systems |
| 7 | playwright | AVAILABLE | Browser launched; NEIS `/media` inspected; screenshots and accessibility tree captured | Browser verification, responsive/theme/a11y testing, E2E | Authorized targets only |
| 8 | rea | AVAILABLE | `inspect_analysis_settings` succeeded | Reverse-engineering research on local artifacts if required | Local artifacts only; not needed yet |
| 9 | serena | AVAILABLE | `initial_instructions` succeeded; session `8891043b` | Semantic code navigation during implementation | Source navigation only |
| 10 | zap | AVAILABLE | `zap_zap_info` → ZAP 2.17.0 (tools prefixed `zap_zap_*`) | Baseline security scans of **our own** local app | Loopback/authorized environments only |
| 11 | mobile-mcp | AVAILABLE (discovered) | Present in the tool inventory | Optional real-device checks for the Flutter app | Device state changes only with intent; no remote allocation without approval |

## Notes
- ZAP tool names use the `zap_zap_*` prefix; the shorter `zap_*` form is not registered.
- `api-anything` is deliberately read-only on this installation; any data acquisition must respect licensing and the data-source register.
- No MCP server was used to access authenticated third-party/INEC systems, and none will be.
