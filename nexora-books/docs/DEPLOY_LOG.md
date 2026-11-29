# Deploy log — Nexora Books

One entry per deployment of the `nexora-books` application. The static walkthrough site is a separate publication and is not logged here.

## Status: no deployments yet

- No host has been chosen (owner decision **O1**), so no staging or production deployment has been performed.
- The deploy kit is complete and reviewed as a kit only: `deploy/RUNBOOK.md`, `ship.sh`, `bootstrap-server.sh`, `remote-deploy.sh`, `rollback.sh`, `backup.sh`, `restore.sh`, `nginx-nexora.conf`, `ecosystem.config.js`.
- Local previews (`npm run dev`) and the production build on this machine were used for verification; neither is a deployment.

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