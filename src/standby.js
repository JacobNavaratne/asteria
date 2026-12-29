import { timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import {
  closeRemoteDatabase,
  remoteDatabaseConfigured,
  saveRemoteAsset,
  saveRemoteSnapshot,
} from './database/remote-store.js';

/**
 * The short-lived boot mode used during the move to Orchard.
 *
 * It serves only health and two token-protected upload endpoints so the live
 * SQLite snapshot and the Wrapped audio can be written into Orchard Postgres
 * before the real bot starts. It deliberately imports no bot code, connects
 * to no Slack socket and never opens or persists a store, so it cannot race
 * the Nest instance or overwrite the snapshot with an empty database.
 */
function authorized(req) {
  const expected = String(process.env.OPENCODE_USAGE_TOKEN || '');
  const header = String(req.headers.authorization || '');
  const supplied = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!expected || supplied.length !== expected.length) {
    return false;
  }
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(supplied));
  } catch {
    return false;
  }
}

async function readBody(req, limitBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limitBytes) {
      const error = new Error('Request body too large');
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(payload);
}

export async function runStandby({ port = Number(process.env.ASTERIA_DASHBOARD_PORT || 8787), host = '0.0.0.0' } = {}) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const route = url.pathname.replace(/\/+$/, '') || '/';
    try {
      if ((route === '/health' || route === '/healthz') && req.method === 'GET') {
        sendJson(res, 200, { ok: true, mode: 'standby', database: remoteDatabaseConfigured() });
        return;
      }
      if (route === '/api/admin/snapshot' && req.method === 'POST') {
        if (!authorized(req)) {
          sendJson(res, 401, { error: 'Unauthorised' });
          return;
        }
        if (!remoteDatabaseConfigured()) {
          sendJson(res, 500, { error: 'DATABASE_URL is not configured' });
          return;
        }
        const bytes = await readBody(req, 64 * 1024 * 1024);
        await saveRemoteSnapshot('sqlite', bytes);
        sendJson(res, 200, { ok: true, bytes: bytes.length });
        return;
      }
      if (route === '/api/admin/assets/wrapped.mp3' && req.method === 'POST') {
        if (!authorized(req)) {
          sendJson(res, 401, { error: 'Unauthorised' });
          return;
        }
        if (!remoteDatabaseConfigured()) {
          sendJson(res, 500, { error: 'DATABASE_URL is not configured' });
          return;
        }
        const bytes = await readBody(req, 24 * 1024 * 1024);
        await saveRemoteAsset('wrapped.mp3', 'audio/mpeg', bytes);
        sendJson(res, 200, { ok: true, bytes: bytes.length });
        return;
      }
      if (route === '/' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
        res.end('Asteria is preparing to start.\n');
        return;
      }
      sendJson(res, 404, { error: 'Not found' });
    } catch (error) {
      sendJson(res, error?.status === 413 ? 413 : 500, { error: error?.message || 'Standby request failed' });
    }
  });
  await new Promise((resolve) => server.listen(port, host, resolve));
  console.log(`[standby] listening on ${host}:${port}`);
  const stop = async () => {
    server.close();
    await closeRemoteDatabase();
    process.exit(0);
  };
  process.once('SIGTERM', () => void stop());
  process.once('SIGINT', () => void stop());
}
