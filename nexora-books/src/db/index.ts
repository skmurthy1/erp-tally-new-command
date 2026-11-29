import { mkdirSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

// The database is the one piece of state a deploy must never touch. Default is
// <cwd>/data/nexora.db; NEXORA_DB_PATH lets the host point at a shared volume
// outside the release directory (see deploy/RUNBOOK.md).
const dbPath = process.env.NEXORA_DB_PATH ?? path.join(process.cwd(), 'data', 'nexora.db');
mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });

const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle(sqlite, { schema });
export { sqlite, schema, dbPath };