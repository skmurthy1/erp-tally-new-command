# Handover vault — draft

- **Status:** DRAFT. Handover is gated on G6 (production), which is blocked on owner decision O1. Everything knowable from this machine is here; fields that need a host say **PENDING** rather than guessing.
- **Credentials are recorded by name only.** No password is written in this file or any tracked file.

## 1. Product

| Item | Value |
|---|---|
| Name | Nexora Books R1 |
| Repository path | `D:/coder/ERP TALLY NEW COMMAND/nexora-books` |
| Branch / tag | `release/r1.0` / `r1.0.0-rc1` |
| Runtime | Node 24 (Ubuntu 24.04), pm2 fork ×1, nginx |
| Database | SQLite file, path from `NEXORA_DB_PATH` (default `data/nexora.db`) |
| Static walkthrough (separate, demo only) | published separately; URL recorded at M8 — not the product |

## 2. Access (names only)

| Credential | Where it lives | Notes |
|---|---|---|
| CA admin login | Email in the CA console; password generated at seed time into `seed-credentials.txt` (gitignored, local only) | Rotate before any real data; delete the file from the server |
| Firm logins (demo) | Same seed file | Demo only; do not ship to a real practice |
| SSH key | Owner's machine (`~/.ssh/Nexora.pem` in the runbook example) | Path set in `deploy/config.sh` |
| AWS credentials | Owner's IAM user | Not on this machine |
| GSTN credentials | **None exist, by design** | The CA files returns on the portal |

## 3. Host and network (pending O1)

| Field | Value |
|---|---|
| Host / provider | **PENDING** — Lightsail Mumbai recommended (`deploy/RUNBOOK.md`) |
| Static IP | **PENDING** |
| App URL | **PENDING** (`https://books.<owner-domain>` in the runbook) |
| DNS | **PENDING** — A record to the static IP |
| TLS | **PENDING** — Let's Encrypt via certbot, or Lightsail managed TLS; renewal automatic; expiry to be recorded at first deploy |
| Direct port access | Intentionally closed: app binds `127.0.0.1:3000`; nginx is the only listener |

## 4. Operations

| Item | State |
|---|---|
| Backups | Hourly `VACUUM INTO` + gzip + integrity check, 7-day rotation, installed by `bootstrap-server.sh`; **schedule not yet running anywhere** until O1 |
| Off-box copy | Optional S3 bucket, configured in `deploy/config.sh` |
| Disk snapshots | Recommended weekly ×4 (Lightsail) |
| Restore | `nexora-restore.sh` on the server; `scripts/restore-drill.mjs` locally (drill passed 2026-11-29, see `RESTORE_DRILL.md`) |
| Monitoring | pm2 logs, `deploy/ship.sh --status`, Lightsail metrics + HTTPS health check to be enabled |
| Log rotation | To be enabled if the box is kept long-term |
| CI | `.github/workflows/nexora-books.yml` at repo root; first run pending the branch being pushed |
| Renewal dates / costs | **PENDING O1**; runbook estimate ≈ $12/month for the Lightsail path, ≈ $90–180 for the RDS/ECS path |

## 5. Documents

| Document | Purpose |
|---|---|
| `MILESTONES.md` | Gates, milestones, owner decisions |
| `docs/ORDER_BRIEF.md` | What was ordered + acceptance script |
| `docs/R1_SCOPE_FREEZE.md` | In scope / R2 exclusions |
| `docs/ARCHITECTURE.md` | System shape, modules, routes |
| `docs/DECISIONS.md` | Decision record incl. accepted risks |
| `docs/TEST_REPORT.md` | 185 tests, harnesses, responsive, limiter evidence |
| `docs/SECURITY_AUDIT.md` | AuthZ matrix, headers, scans, findings |
| `docs/RESTORE_DRILL.md` | Executed drill with counts |
| `docs/DEPLOY_LOG.md` | Deployment entries (none yet) |
| `deploy/RUNBOOK.md` | Step-by-step server runbook |

## 6. Owner action list

1. **O1** — choose the host and approve any spend (T3 card). Nothing can be deployed, scheduled or measured without it.
2. **O2** — accept the R2 exclusions in `R1_SCOPE_FREEZE.md`.
3. **O3** — confirm the demo SPA and walkthrough stay labelled demo, not product.
4. **O4** — name the CA who will sign the GST outputs at staging acceptance.
5. Provide the domain name and DNS control (A record).
6. Push the release branch to GitHub so CI runs; run `gitleaks` there before tagging in the remote.
7. After first deploy: rotate the seeded CA password through the CA reset flow, delete `seed-credentials.txt` on the server, and record the first `DEPLOY_LOG.md` entry.