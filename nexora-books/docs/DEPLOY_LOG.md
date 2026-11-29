# Deploy log — Nexora Books

One entry per deployment of the `nexora-books` application. The static walkthrough site is a separate publication and is not logged here.

## Status: live — production on Hostinger (2026-11-29)

- Production host: Hostinger VPS, `189.72.183.121`, Ubuntu, running as `root`
  under pm2; app root `/root/nexora`. Coexists with an existing WordPress site
  behind Caddy in Docker (Caddy is the only public web server; nginx not used).
- Public URL today: <https://189-72-183-121.sslip.io> (Let's Encrypt via Caddy).
  `books.nexorabooks.tech` is routed in Caddy and will serve the same app once its
  DNS A record exists.
- Empty books by owner choice: 18-table schema, one CA administrator, no demo
  firms and no seeded super-login password in the image.
- The deploy kit is unchanged for Lightsail use; RUNBOOK §0 records the values
  and constraints that differ on this shared-Caddy box.

### 2026-11-29 — production (first deployment)

- Commit / tag: working tree at 820858c + deploy-kit fixes in the follow-up commit
- Host: Hostinger VPS, `189.72.183.121` (Ubuntu, 2 GB), app root `/root/nexora`
- URL: https://189-72-183-121.sslip.io
- Deployer: Qoder (owner-authorized, key-only SSH)
- Command: `DOMAIN=189-72-183-121.sslip.io SSH_TARGET=root@189.72.183.121 APP_ROOT=/root/nexora SKIP_NGINX=1 APP_BIND_HOST=172.17.0.1 ./deploy/ship.sh --bootstrap`
- Pre-deploy backup: n/a (empty books); post-deploy backup verified — `nexora-20261129-181751.db.gz`, `integrity_check=ok`, 18 tables, 1 user, restorable
- Smoke: login ✓ · CA Practice grid ✓ (0 firms, empty-books state) · HTTPS + HSTS/nosniff ✓ · port 3000 closed on public IP ✓ · WordPress 200 ✓ · tracker 200 ✓
- Credentials rotated: n/a — admin created with `scripts/create-ca-admin.ts` (random password, written to `first-admin.txt` mode 0600 on the server; owner must change it and delete that file)
- Rollback rehearsed: no (rollback path is `deploy/rollback.sh`; releases kept 3 deep)
- Notes: Caddy routes `sslip` and `books.nexorabooks.tech` to `host.docker.internal:3000`; app binds `172.17.0.1` only; hourly backup cron active (`0 * * * *`); pm2 boot unit enabled. `books.nexorabooks.tech` certificate pending DNS.

## Entry template

When a deployment happens, append:

```
### <date> — <environment: staging | production>
- Commit / tag: r1.0.0-rc1
- Host: <provider, region, instance, static IP>
- URL: https://<domain>
- Deployer: <name>
- Command: ./deploy/ship.sh [--bootstrap]
- Pre-deploy backup: <file + integrity result>
- Smoke: login ✓ · trial balance Dr=Cr ✓ · returns 2026-04 ✓ · HTTPS redirect ✓ · port 3000 closed ✓
- Credentials rotated: yes/no (method: CA reset flow | rotate-credentials.ts)
- Rollback rehearsed: yes/no
- Notes:
```

## First deploy checklist (from M6/M7)

1. O1 card approved (host + any spend, incl. renewal).
2. `./deploy/ship.sh --bootstrap` on a fresh Ubuntu 24.04 instance; certificate issued.
3. `./deploy/ship.sh` for the release; health check passes; symlink flips.
4. Seed or create the CA admin deliberately; rotate the seeded password; delete `seed-credentials.txt` on the server.
5. Acceptance script (`docs/ORDER_BRIEF.md` §4) run by the owner's CA (O4) on staging.
6. Pre-cutover backup verified; rollback rehearsed; then production.

None of these steps has been performed yet; they require the owner's AWS account and host.