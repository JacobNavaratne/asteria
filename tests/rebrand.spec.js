import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { isLegacyHost, legacyRedirectTarget } from '../src/dashboard/rebrand.js';
import { createDashboardServer } from '../src/dashboard/server.js';
import { createStore } from '../src/database/store.js';

describe('old host notice', () => {
  it('recognises the old orbit hosts', () => {
    assert.equal(isLegacyHost('orbit.navaratne.uk'), true);
    assert.equal(isLegacyHost('ORBIT.navaratne.uk:443'), true);
    assert.equal(isLegacyHost('orbit.jacobn.xyz'), true);
    assert.equal(isLegacyHost('asteria.navaratne.uk'), false, 'asteria is the main host now');
  });

  it('leaves the main host and unknown hosts alone', () => {
    assert.equal(isLegacyHost('asteria.navaratne.uk'), false);
    assert.equal(isLegacyHost('localhost:8787'), false);
    assert.equal(isLegacyHost(''), false);
    assert.equal(isLegacyHost(undefined), false);
  });

  it('redirects old hosts to asteria keeping path and query', () => {
    assert.equal(
      legacyRedirectTarget({ path: '/R0C8JLTL3QW', search: '?from=slack' }),
      'https://asteria.navaratne.uk/R0C8JLTL3QW?from=slack',
    );
  });
});

describe('redirecting the old host', () => {
  let store;
  let server;
  let base;

  after(() => {
    server?.close();
    store?.close();
  });

  it('redirects orbit to asteria and serves asteria as the main site', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-rebrand-'));
    store = await createStore(path.join(dir, 'asteria.sqlite'));
    server = createDashboardServer({
      store,
      client: {},
      botChannels: { list: async () => [] },
      logger: { info() {}, warn() {}, error() {} },
    });
    await server.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${server.server.address().port}`;

    // fetch() treats Host as a forbidden header, so a raw request is the only
    // way to exercise host based routing in a test.
    const old = await request(base, '/some/path?x=1', 'orbit.navaratne.uk');
    assert.equal(old.status, 301);
    assert.equal(old.headers.location, 'https://asteria.navaratne.uk/some/path?x=1');

    const main = await request(base, '/', 'asteria.navaratne.uk');
    assert.equal(main.status, 200);
    assert(main.body.includes('Asteria') || main.body.includes('asteria'));

    const health = await request(base, '/health', 'asteria.navaratne.uk');
    assert.equal(health.status, 200);
    assert.equal(JSON.parse(health.body).ok, true);

    const stats = await request(base, '/api/stats', 'asteria.navaratne.uk');
    assert.equal(stats.status, 401, 'the api needs a session');
  });
});

function request(base, route, host) {
  const { hostname, port } = new URL(base);
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname, port, path: route, headers: { host } }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}
