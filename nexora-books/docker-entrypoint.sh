#!/bin/sh
# Container entrypoint: prepare the SQLite volume, create the schema only in a
# brand-new empty database, then start Next on 0.0.0.0:3000 for the Coolify
# proxy (Traefik) to reach over the container network.
set -eu

DB="${NEXORA_DB_PATH:-/data/nexora.db}"
export NEXORA_DB_PATH="$DB"
mkdir -p "$(dirname "$DB")"

# Count application tables. A missing or zero-byte file counts as empty; an
# existing populated database is never touched (drizzle-kit push --force can
# drop columns, so it must not run against client books).
TABLES="$(node -e '
const D = require("better-sqlite3");
try {
  const d = new D(process.env.NEXORA_DB_PATH, { readonly: true, fileMustExist: true });
  const n = d.prepare("select count(*) as n from sqlite_master where type = \u0027table\u0027 and name not like \u0027sqlite_%\u0027 and name <> \u0027__drizzle_migrations\u0027").get().n;
  console.log(n);
  d.close();
} catch (e) {
  console.log(0);
}')"

if [ "${TABLES:-0}" -eq 0 ]; then
  echo "--- database $DB is empty: applying schema (seeding stays a manual step)"
  npx drizzle-kit push --force
else
  echo "--- database $DB present: ${TABLES} tables (left untouched)"
fi

exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3000
