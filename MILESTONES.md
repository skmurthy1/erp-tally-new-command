# Nexora Books R1 — Production Release Plan

- **Order:** NB-R1-PROD · **Goal:** Nexora Books R1 (keyboard-first GST ERP) live in production
- **Owner of plan:** Director · **Date:** 2026-11-27 · **Status:** RELEASE CANDIDATE — machine-side gates M0–M5 closed on 2026-11-29 (`r1.0.0-rc1`); production blocked on owner decisions O1–O4
- **Canonical build:** `nexora-books/` (Next.js 16 App Router · SQLite via better-sqlite3 + Drizzle · Vitest)
- **Website class:** INTERACTIVE web app (desktop-primary, keyboard-first). Responsive gate 320→1440 still applies (Charter C4); any exception must be signed in DECISIONS.md.
- **Credits at plan time:** 1,431 remaining (1,000 plan quota + 431 add-on). Gate check at every milestone; halt below 15% (C3).

## 1. Current state (2026-11-29, release candidate)

| Fact | Evidence |
|---|---|
| R1 feature set built and committed | release commit `d0f0683`, branch `release/r1.0`, tag `r1.0.0-rc1`; 185 Vitest cases in 9 files; five DB harnesses green (53/53, 68/68, 30/30, 45/45, returns Δ0) |
| Auth: email+password, scrypt, DB-backed sessions, httpOnly cookie, **login throttling** | `src/lib/server/session.ts`, `password.ts`, `rateLimit.ts` (9 tests; live run refused attempt 6 with "Try again in 15 minutes") |
| DB: SQLite file, **baseline migration + configurable path** | `drizzle/0000_*.sql` (17 tables), `NEXORA_DB_PATH` with default `data/nexora.db`, `DB_SCHEMA.sql` dumped from the live DB |
| Deploy/CI artifacts present | `.github/workflows/nexora-books.yml`; `deploy/` Lightsail kit (ship, bootstrap, nginx, pm2, backup, restore, rollback, runbook); `.env.example` (names only) |
| Gate artifacts present | `nexora-books/docs/`: ORDER_BRIEF, R1_SCOPE_FREEZE, ARCHITECTURE, DECISIONS, TEST_REPORT, SECURITY_AUDIT, RESTORE_DRILL, DEPLOY_LOG, HANDOVER_VAULT; API contract in `API_CONTRACT.yaml` |
| Credential hygiene | login page carries no hint; `seed-credentials.txt` gitignored and untracked; rotation-script limitation recorded (D7); no GSTN credential exists |
| Restore drill executed | 2026-11-29: integrity ok, 0 FK violations, 17/17 row counts identical, postings Dr=Cr=₹3,18,940, 315,392 B → 36,474 B gz (`docs/RESTORE_DRILL.md`) |
| Responsive gate measured | 30/30 cells (10 screens × 320/768/1440), 0 console errors, 0 failed requests |
| Still host-dependent | staging/production deploy, backup cron on the server, CA sign-off of GST outputs (O4) — see §6 |
| Known R1 seams | RCM/LUT hardcoded `false` (`returnsService.ts:136`); debit notes not linked to invoices (`gstReturns.ts:81`); no stock-journal screen (R2) |

### Gate status

| Gate | State |
|---|---|
| G1 Scope | Docs prepared; owner signature O2/O3 pending |
| G2 Code | Tag exists locally (not pushed); clean tree at tag; from-tag `npm ci → build → test` verified |
| G3 Quality | Green — see `docs/TEST_REPORT.md`; CI first run pending push |
| G4 Security | 0 critical / 0 high; mediums accepted in `docs/DECISIONS.md` (D2, D7, D8); gitleaks pending remote |
| G5 Staging | **Blocked on O1** |
| G6 Production | **Blocked on O1** |
| G7 Handover | Draft in `docs/HANDOVER_VAULT.md`; completes after G6 |

## 2. Gates

**G1** Scope freeze → **G2** Code freeze → **G3** Quality → **G4** Security → **G5** Staging acceptance → **G6** Production (owner T3 card) → **G7** Handover

No milestone starts before its predecessor gate passes. Every milestone reports credits at its boundary.

## 3. Milestones

### M0 — Scope freeze & acceptance script
- **Owner:** Director, with Principal Architect + QA lead
- **Deliverables:** `ORDER_BRIEF.md`; `R1_SCOPE_FREEZE.md` (in-scope list + signed R2 exclusions); written acceptance script (seed → login → post vouchers → Day Book/Ledgers → GST reports → returns snapshot → backup/restore)
- **Depends on:** owner decisions O2, O3, O4
- **Acceptance criteria:** owner signs scope and exclusions; acceptance script is repeatable by a second person; any post-freeze addition requires written re-scope (T2, Director) and owner visibility
- **Est. effort:** 2 engineer-days

### M1 — Code freeze & provenance
- **Owner:** Principal Architect
- **Deliverables:** branch `release/r1.0` + tag `r1.0.0-rc1`; legacy SPA changes parked on their own branch (investigate before touching — they may be the owner's in-progress work, do not discard); `.gitignore` verified for `data/nexora.db`, `seed-credentials.txt`; secret scan of repo + tag history (free tooling: gitleaks)
- **Depends on:** G1
- **Acceptance criteria:** clean tree at tag; from a fresh clone `npm ci && npm run build && npm test` all pass; tag pushed; zero secrets in tag history
- **Est. effort:** 1–2 engineer-days

### M2 — Architecture & contracts
- **Owner:** Principal Architect + Head of Data
- **Deliverables:** `ARCHITECTURE.md`; `DB_SCHEMA.sql` (generated from `schema.ts`, verified against a `db:push` DB); `API_CONTRACT.yaml` (every route under `src/app/api`); `.env.example` (env **names** only — DB path is currently hardcoded and must become configurable); `DECISIONS.md` opened
- **Depends on:** G2 (tag exists so docs pin a SHA)
- **Acceptance criteria:** docs committed and readable by the next Waker; route inventory complete (checked against build output); zero secret values in any artifact
- **Est. effort:** 2–3 engineer-days

### M3 — Quality gate
- **Owner:** Head of Quality/Security/Cloud (QA-SecOps)
- **Deliverables:** `TEST_REPORT.md` at tag SHA (176 Vitest cases + all five `scripts/check-*` harness outputs, 53 report assertions / 68 import checks); add missing `typecheck` script (`tsc --noEmit`) and wire it into the gate; responsive check of core ERP screens at 320/768/1440 (no horizontal scroll, no hover-only affordances); basic CI (free GitHub Actions: typecheck + test + build)
- **Depends on:** G2
- **Acceptance criteria:** all suites green **at the tag**; report committed with counts + SHA + tool versions; responsive gate pass, or a recorded exception signed by the owner; no console errors in core flows
- **Est. effort:** 2–4 engineer-days

### M4 — Security gate
- **Owner:** QA-SecOps (lead), Principal Architect (auth review)
- **Deliverables:** `SECURITY_AUDIT.md` covering:
  - scrypt parameters and session cookie flags in production (HttpOnly / Secure / SameSite)
  - login rate limiting (add if absent)
  - authorization matrix: role checks (5 roles) on **every** API route — audit, don't assume
  - audit hash-chain integrity; backup endpoint access control
  - `npm audit`; secret scan of repo **and build artifact**
  - credential hygiene: `seed-credentials.txt` absent from production artifact; login page carries no credential hints in production build
- **Depends on:** G2
- **Acceptance criteria:** 0 critical / 0 high open; mediums accepted in writing in DECISIONS.md; artifact scan clean
- **Est. effort:** 2–4 engineer-days

### M5 — Data & backup readiness
- **Owner:** Head of Data
- **Deliverables:** migration baseline (initial Drizzle migration committed, or a written backup-first push procedure); `DB_PATH` (or equivalent) made configurable; automated backup job (logical JSON bundle, daily, with retention); executed restore drill
- **Depends on:** M2 schema dump; host decision O1 for scheduling
- **Acceptance criteria:** `RESTORE_DRILL.md` records a real timestamp, restored row counts, and verification query results; no destructive step without a verified backup (C7); backup schedule installed on the production host before M7
- **Est. effort:** 2–3 engineer-days

### M6 — Staging deploy & acceptance run
- **Owner:** QA-SecOps + Director (gate)
- **Deliverables:** zero-or-near-zero-cost staging instance (SQLite requires persistent disk; any spend triggers an approval card **before** provisioning); one `DEPLOY_LOG.md` entry; acceptance script run end-to-end on staging
- **Depends on:** M3, M4, M5; O1 hosting decision
- **Acceptance criteria:** acceptance script passes on a fresh seeded DB at the staging URL; credentials rotated via `rotate-credentials.ts`; no credential hints; backup/restore smoke-tested on staging; owner's CA tester (O4) signs GST outputs
- **Est. effort:** 2–3 engineer-days

### M7 — Production cutover (T3 — owner card)
- **Owner:** Director raises the card; QA-SecOps executes
- **Deliverables:** one approval card with WHAT / WHY / COST (incl. renewal) / FREE option considered / IF-NO; pre-cutover backup verified; rollback procedure rehearsed on staging; production `DEPLOY_LOG.md` entry
- **Depends on:** G5; recorded owner approval
- **Acceptance criteria:** owner approval on file; deploy from the tag, not a working tree; post-deploy smoke pass; credentials rotated after cutover; backup verified post-deploy; DECISIONS.md updated with the card outcome
- **Est. effort:** 1 engineer-day + owner wait time

### M8 — Handover & close
- **Owner:** Director
- **Deliverables:** `HANDOVER_VAULT.md` (URLs, credentials by name only, host, DNS, SSL expiry, backup schedule, monitoring, renewal dates and costs, owner action list); CREDITS.md line for the order; final gate summary
- **Depends on:** G6
- **Acceptance criteria:** every artifact exists and is readable; owner action list acknowledged; order marked delivered only after all of the above
- **Est. effort:** 1–2 engineer-days

**Total estimate:** ~14–20 engineer-days across two parallel lanes (M3 ∥ M4), ≈ 2.5–3.5 working weeks wall-clock, excluding owner approval waits.

## 4. Dependency graph

```
M0 ─→ M1 ─→ M2 ─→ ┬─→ M3 ─┐
                   └─→ M4 ─┴─→ M6 ─→ M7 ─→ M8
             M5 ────────────┘
        (M5 needs M2 schema + O1 host for scheduling)
```

## 5. Risk register

| # | Risk | L | I | Mitigation | Owner |
|---|---|---|---|---|---|
| R1 | Uncommitted legacy-SPA changes in the tree get lost or leak into the release | M | H | M1 parks them on their own branch; release builds only from the tag; no destructive git ops without review | Architect |
| R2 | No migrations — Drizzle `push` against a live DB can drift/destroy | H | H | M5 baseline migration + backup-first procedure; restore drill before cutover | Head of Data |
| R3 | Single SQLite file on one node — disk loss = total data loss; no horizontal scale | M | H | daily automated backups + tested restore; host must offer persistent disk (O1) | Head of Data / QA-SecOps |
| R4 | Seeded credentials / default-password exposure in production | M | H | M4 artifact scan; login-page hint removed from production build; rotate before and after cutover; note: rotate script writes no audit rows — use the CA reset flow in production or record the limitation | QA-SecOps |
| R5 | No CI — regressions slip between gates | H | M | M3 adds free GitHub Actions (typecheck + test + build) | QA-SecOps |
| R6 | Scope creep toward R2 (stock journal, e-invoice/e-way, GSTR-2B, RCM/LUT) mid-release | H | M | G1 scope freeze; re-scope requires T2 + owner visibility; every request logged in DECISIONS.md | Director |
| R7 | AuthZ gaps — role enforcement on API routes unverified; no login rate limiting | M | H | M4 authorization matrix + rate limit | QA-SecOps |
| R8 | Demo surfaces (Vite SPA with OTP `123456`, mock payment gateway; demo site walkthrough) mistaken for the R1 product | M | M | O3 decision: R1 ships `nexora-books` only; demo content clearly labelled as demo | Director |
| R9 | GST filing-output correctness disputes at acceptance | M | H | acceptance script pins expected outputs from the test suite; a CA (O4) signs outputs at M6 before the production card | Director |
| R10 | Credit burn during the release | L | M | credit check at every gate; halt <15% or `isQuotaExceeded`; two attempts per stage, then escalate | Director |

## 6. Decisions required from the owner

| # | Decision | Tier | Blocks |
|---|---|---|---|
| O1 | Production host & any spend. Options: existing owner server (₹0 if one exists), a free tier with persistent disk, or a small VPS (exact quote at card time, incl. renewal). SQLite needs a persistent volume — serverless-only hosts are disqualified. | T3 | M5 scheduling, M6, M7 |
| O2 | Confirm the R2 exclusions are acceptable for R1 launch: RCM/LUT, debit-note-to-invoice linkage, stock-journal screen, e-invoice/e-way bill, GSTR-2B matching. | T2 (owner visibility) | M0 |
| O3 | Retire or clearly label the legacy Vite SPA prototype + demo site. Recommendation: R1 ships `nexora-books` only; demo stays demo-labelled. | T2 | M0 |
| O4 | Name the CA who signs GST outputs at M6 (client-side acceptance). | — | M0 |

## 7. Out of scope for R1 (needs written re-scope to enter)

GSTR-2B matching · Rule 42/43 reversals · IRN/e-invoice · e-way bill · bill-wise ledgers · TDS · payroll · cost centres · multi-currency · approval workflow · stock-journal entry screen · RCM/LUT activation.
