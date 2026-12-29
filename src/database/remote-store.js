import { gunzipSync, gzipSync } from 'node:zlib';
import pg from 'pg';

/**
 * Orchard durability for the sql.js database.
 *
 * The bot keeps its whole SQLite database in memory and writes it to disk on
 * every change. An Orchard container has no persistent volume attached, so the
 * compressed snapshot is mirrored to Orchard's managed Postgres (which has
 * daily backups and checkpoints) and loaded back on boot. A local file is
 * still written as before, so local development and tests are unchanged.
 */

let pool = null;
let schemaReady = null;

export function remoteDatabaseConfigured() {
  return Boolean(String(process.env.DATABASE_URL || '').trim());
}

function getPool() {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 2,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    pool.on('error', (error) => {
      console.error('[remote-store] idle postgres client error', error?.message || error);
    });
  }
  return pool;
}

async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const client = await getPool().connect();
      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS orbit_snapshots (
            key TEXT PRIMARY KEY,
            data BYTEA NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS orbit_assets (
            name TEXT PRIMARY KEY,
            content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
            data BYTEA NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `);
      } finally {
        client.release();
      }
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

/** Load and decompress a snapshot, or null if none has been saved yet. */
export async function loadRemoteSnapshot(key = 'sqlite') {
  await ensureSchema();
  const result = await getPool().query('SELECT data FROM orbit_snapshots WHERE key = $1', [key]);
  if (!result.rows || result.rows.length === 0) {
    return null;
  }
  const raw = result.rows[0].data;
  return Buffer.isBuffer(raw) ? gunzipSync(raw) : Buffer.from(raw);
}

/** Compress and save a snapshot. */
export async function saveRemoteSnapshot(key, bytes) {
  await ensureSchema();
  const compressed = gzipSync(Buffer.from(bytes));
  await getPool().query(
    `
    INSERT INTO orbit_snapshots (key, data, updated_at)
    VALUES ($1, $2, NOW())
    ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
  `,
    [key, compressed],
  );
}

export async function saveRemoteAsset(name, contentType, bytes) {
  await ensureSchema();
  await getPool().query(
    `
    INSERT INTO orbit_assets (name, content_type, data, updated_at)
    VALUES ($1, $2, $3, NOW())
    ON CONFLICT (name) DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data, updated_at = NOW()
  `,
    [name, contentType || 'application/octet-stream', Buffer.from(bytes)],
  );
}

export async function loadRemoteAsset(name) {
  await ensureSchema();
  const result = await getPool().query('SELECT content_type, data FROM orbit_assets WHERE name = $1', [name]);
  if (!result.rows || result.rows.length === 0) {
    return null;
  }
  const row = result.rows[0];
  return {
    contentType: row.content_type || 'application/octet-stream',
    data: Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data),
  };
}

/** Size and round-trip latency of the Orchard Postgres snapshot database. */
export async function remoteDatabaseStats() {
  if (!remoteDatabaseConfigured()) {
    return null;
  }
  await ensureSchema();
  const startedAt = Date.now();
  await getPool().query('SELECT 1');
  const latencyMs = Date.now() - startedAt;
  const result = await getPool().query('SELECT pg_database_size(current_database()) AS bytes');
  return {
    sizeBytes: Number(result.rows?.[0]?.bytes) || 0,
    latencyMs,
  };
}

export async function closeRemoteDatabase() {
  if (pool) {
    const active = pool;
    pool = null;
    schemaReady = null;
    await active.end().catch(() => {});
  }
}
