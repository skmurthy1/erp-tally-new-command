# Deploy log — Nexora Books

One entry per deployment of the `nexora-books` application. The static walkthrough site is a separate publication and is not logged here.

## Status: live — production on Hostinger (2026-11-29)

- Production host: Hostinger VPS, `189.72.183.121`, Ubuntu, running as `root`
  under pm2; app root `/root/nexora`. Coexists with an existing WordPress site
  behind Caddy in Docker (Caddy is the only public web server; nginx not used).
- Public URL today: <https://nexorasoftwares.online> (apex + `www`, Let's Encrypt
  via Caddy, cut over 2026-11-30). The sslip hostname still works as a fallback.
  `books.nexorabooks.tech` stays routed for when its DNS is added.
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

### 2026-11-30 — domain cutover

- Change: `nexorasoftwares.online` A `@` `2.57.91.91` → `189.72.183.121` (TTL 300), edited in Hostinger hPanel → DNS Zone; `www` was already a CNAME to the apex and followed automatically.
- Caddy: site block staged in the compose file and the live Caddyfile on 2026-11-29, reloaded after propagation; certificates issued for `nexorasoftwares.online` and `www.nexorasoftwares.online` (issuer Let's Encrypt, valid to 2027-02-27).
- Smoke: https://nexorasoftwares.online/login 200 + HSTS/nosniff/Referrer-Policy ✓ · http → 308 https ✓ · `www` 200 ✓ · CA login lands on `/ca` with the empty practice grid ✓
- Notes: early requests hit a stale CDN edge (hcdn headers); once the public resolver returned the VPS, all responses came from the app. Both sslip and `books.*` remain routed.

### 2026-11-30 — brand logo + build-trace fix

- Change: the owner's brand mark added to the login card (`login-logo`) and every topbar (`Brand` component). It is imported from `src/assets/logo.png` and emitted as a hashed `/_next/static/media/logo.*.png`; `src/app/icon.png` is the favicon. No `public/` directory.
- Build fix: the first attempt made Turbopack trace the per-release `data` symlink and abort the build ("Symlink data/nexora.db could not be resolved"). Releases now carry **no** `data` symlink; pm2 passes `NEXORA_DB_PATH=/root/nexora/data/nexora.db` (`deploy/ecosystem.config.js`), and the build uses a throwaway `$REL/.build/nexora.db`. `better-sqlite3` now waits 15 s for the WAL lock (19 build workers open the fresh file at once).
- Smoke: https://nexorasoftwares.online/login 200, logo 200 `image/png` 1990 B, `/icon.png` 200 · topbar logo + "Nexora Books" visible on `/ca` · running process holds `/root/nexora/data/nexora.db` (+WAL/SHM) · release has no `data` dir · DB left untouched (17 tables) · health 307 → login.
- Rollback: not needed; previous release kept by the pruner.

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