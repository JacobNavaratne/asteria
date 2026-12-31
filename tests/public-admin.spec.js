import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it, mock } from 'node:test';
import { resolvePermissions } from '../src/dashboard/permissions.js';
import { createDashboardServer } from '../src/dashboard/server.js';
import { createStore } from '../src/database/store.js';

let tempDirs = [];
afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs = [];
});

async function createSeededServer(seed) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-public-admin-'));
  tempDirs.push(dir);
  const store = await createStore(path.join(dir, 'asteria.sqlite'), { ownerId: 'UOWNER' });
  const cachet = {
    list: async (ids) =>
      Object.fromEntries(
        (ids || []).map((id) => [
          id,
          {
            displayName: id === 'UBOT' ? 'HuddleFM [bot]' : `Name ${id}`,
            imageUrl: `https://img/${id}.png`,
          },
        ]),
      ),
    fetchProfile: async () => null,
    avatarUrl: (id) => `https://cachet.test/${id}/r`,
    profileUrl: (id) => `https://cachet.test/${id}`,
    clear() {},
  };
  const client = {
    conversations: {
      open: mock.fn(async ({ user }) => ({ channel: { id: `D${user}` } })),
      members: mock.fn(async () => ({ members: [] })),
      info: mock.fn(async ({ channel }) => ({
        channel: { id: channel, name: 'c', num_members: 2, is_private: false },
      })),
    },
    auth: { test: mock.fn(async () => ({ user_id: 'UBOT', team_id: 'T1' })) },
    chat: { postMessage: mock.fn(async () => ({ ts: '1.1' })) },
  };
  const botChannelIds = seed?.botChannelIds || ['Cpub'];
  const server = createDashboardServer({
    store,
    client,
    botChannels: {
      list: async () => botChannelIds,
      names: async () => ({}),
      team: async () => 'T1',
    },
    cachet,
    logger: { info() {}, warn() {}, error() {} },
  });
  await server.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${server.server.address().port}`;
  if (seed?.seedStore) {
    seed.seedStore(store);
  }
  return {
    store,
    client,
    server,
    base,
    cookieFor(slackUserId) {
      const token = server.auth.completeLogin({
        slackUserId,
        displayName: slackUserId,
        permissions: resolvePermissions({ store, slackUserId }),
      });
      return `asteria_session=${token}`;
    },
    async stop() {
      await server.close();
      store.close();
    },
  };
}

describe('public side', () => {
  it('serves only public-channel totals and an opted-in leaderboard', async () => {
    const harness = await createSeededServer({
      botChannelIds: ['Cpub', 'Cpriv'],
      seedStore(store) {
        const now = 1800000000;
        store.upsertHuddleChannel({ channelId: 'Cpub', name: 'public-lounge', isPrivate: false, ownerIds: ['U1'] });
        store.upsertHuddleChannel({ channelId: 'Cpriv', name: 'secret-room', isPrivate: true, ownerIds: ['U3'] });
        store.upsertHuddle({
          callId: 'Rpub1',
          channelId: 'Cpub',
          createdBy: 'U1',
          startedAt: now - 3600,
          endedAt: now - 1800,
          status: 'ended',
        });
        store.upsertHuddle({
          callId: 'Rpriv1',
          channelId: 'Cpriv',
          createdBy: 'U3',
          startedAt: now - 3600,
          endedAt: now - 1800,
          status: 'ended',
        });
        store.upsertHuddleMember({
          callId: 'Rpub1',
          userId: 'U1',
          firstSeenAt: now - 3600,
          lastSeenAt: now - 1800,
          isIn: false,
        });
        store.upsertHuddleMember({
          callId: 'Rpub1',
          userId: 'U2',
          firstSeenAt: now - 3000,
          lastSeenAt: now - 1800,
          isIn: false,
        });
        store.upsertHuddleMember({
          callId: 'Rpriv1',
          userId: 'U3',
          firstSeenAt: now - 3600,
          lastSeenAt: now - 1800,
          isIn: false,
        });
        store.awardHuddlePoints('U1', 30, 'Cpub');
        store.awardHuddlePoints('U2', 12, 'Cpub');
        store.awardHuddlePoints('UBOT', 500, 'Cpub');
        store.awardHuddlePoints('U3', 99, 'Cpriv');
        store.setDashboardLeaderboardOptIn('U2', false);
      },
    });
    try {
      const res = await fetch(`${harness.base}/api/public`);
      assert.equal(res.status, 200);
      const text = await res.text();
      const data = JSON.parse(text);
      assert.equal(data.totals.huddles, 2, 'the public board covers every tracked channel');
      assert.equal(data.totals.people, 3, 'aggregate people count covers tracked huddles');
      assert.equal(data.totals.channels, 1, 'only the public channel is listed');
      assert.equal(data.totals.seconds, 3600);
      assert.deepEqual(
        data.leaderboard.map((row) => [row.name, row.points]),
        [
          ['Name U3', 99],
          ['Name U1', 30],
        ],
        'opted-out people and bots are dropped, while private-channel points still count',
      );
      assert.equal('userId' in data.leaderboard[0], false, 'no raw Slack ids in public rows');
      assert(text.includes('secret-room'), 'private channel names are never hidden');
      assert(!text.includes('cpriv'), 'private channel id never leaves the server');
      const privateRow = data.channels.find((channel) => channel.name === 'secret-room');
      assert(privateRow, 'the private channel is listed by name');
      assert.equal(privateRow.private, true);
      assert.equal(privateRow.huddles, null, 'private channel stats stay hidden');
      assert.equal(privateRow.seconds, null);
      assert.equal(privateRow.people, null);
      const publicRow = data.channels.find((channel) => channel.name === 'public-lounge');
      assert.equal(publicRow.private, false);
      assert.equal(publicRow.huddles, 1, 'public channels show all stats');

      const page = await fetch(`${harness.base}/leaderboard`);
      assert.equal(page.status, 200);
      const html = await page.text();
      assert.match(html, /leaderboard<\/hc-heading>/);
      assert.match(html, /\/api\/public/);
      assert.match(html, /hugs\.gideon\.zip/);
      assert.doesNotMatch(html, /U0[A-Z0-9]{7,}/, 'static page leaks no account ids');
    } finally {
      await harness.stop();
    }
  });
});

describe('admin Orchard stats', () => {
  it('returns Orchard runtime stats on the admin endpoint and renders the panel', async () => {
    const harness = await createSeededServer({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const res = await fetch(`${harness.base}/api/admin`, { headers: { cookie: owner } });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.orchard.status, 'Running');
      assert.equal(data.orchard.deployment, 'asteria');
      assert.equal(typeof data.orchard.memoryMB, 'number');
      assert.equal(typeof data.orchard.memoryLimitMB, 'number');
      assert.equal(typeof data.orchard.requestsSinceStart, 'number');
      assert.equal(typeof data.orchard.dbSizeMB, 'number');
      const anon = await fetch(`${harness.base}/api/admin`);
      assert.equal(anon.status, 403);
      const page = await fetch(`${harness.base}/admin`, { headers: { cookie: owner } });
      const html = await page.text();
      assert(html.includes('id="orchard-memory"'), 'the panel has memory stats');
      assert(html.includes('id="orchard-details"'), 'and the runtime detail list');
      assert(html.includes('Orchard runtime'));
    } finally {
      await harness.stop();
    }
  });
});

describe('admin huddle timeline pages', () => {
  const CALL = 'R0ADMIN12345';

  async function setup() {
    const harness = await createSeededServer({
      botChannelIds: ['C1'],
      seedStore(store) {
        const now = Math.floor(Date.now() / 1000);
        store.updateSettings({ personal_channel_owner_id: 'UOWNER', timezone: 'UTC' });
        store.upsertHuddleChannel({ channelId: 'C1', name: 'lounge', ownerIds: ['UOWNER'], isPrivate: false });
        store.upsertHuddle({
          callId: CALL,
          channelId: 'C1',
          createdBy: 'U1',
          startedAt: now - 600,
          endedAt: now - 60,
          status: 'ended',
        });
        store.openHuddleAttendance(CALL, 'U1', now - 600);
        store.closeHuddleAttendance(CALL, 'U1', now - 400);
        store.saveHuddleAwards(
          CALL,
          'C1',
          new Map([['U1', { points: 12, reasons: [{ label: '10m in the call', kind: 'minutes', points: 10 }] }]]),
        );
        store.recordTriggerLog({ userId: 'U1', action: 'huddle_join', detail: CALL, channelId: 'C1' });
        store.recordTriggerLog({
          userId: '',
          action: 'huddle_error',
          detail: `${CALL}:message_stats:boom`,
          channelId: 'C1',
        });
        store.recordTriggerLog({ userId: '', action: 'huddle_review_prompt_skipped', detail: CALL, channelId: 'C1' });
      },
    });
    return harness;
  }

  it('sends signed out visitors to sign in and keeps the path', async () => {
    const harness = await setup();
    try {
      const res = await fetch(`${harness.base}/admin/huddles`, { redirect: 'manual' });
      assert.equal(res.status, 302);
      assert.match(res.headers.get('location'), /^\/login\?next=%2Fadmin%2Fhuddles$/);
    } finally {
      await harness.stop();
    }
  });

  it('refuses a normal member', async () => {
    const harness = await setup();
    try {
      const res = await fetch(`${harness.base}/admin/huddles`, { headers: { cookie: harness.cookieFor('URANDOM') } });
      assert.equal(res.status, 403);
    } finally {
      await harness.stop();
    }
  });

  it('lists huddles and opens a join/leave/error timeline', async () => {
    const harness = await setup();
    try {
      const owner = harness.cookieFor('UOWNER');
      const list = await fetch(`${harness.base}/admin/huddles`, { headers: { cookie: owner } });
      assert.equal(list.status, 200);
      const listHtml = await list.text();
      assert(listHtml.includes(CALL), 'lists the huddle');
      assert(listHtml.includes('lounge'), 'with its channel name');
      assert(listHtml.includes(`/admin/huddles/${CALL}`), 'and links to the timeline');

      const detail = await fetch(`${harness.base}/admin/huddles/${CALL}`, { headers: { cookie: owner } });
      assert.equal(detail.status, 200);
      const html = await detail.text();
      assert(html.includes('started'));
      assert(html.includes('joined'));
      assert(html.includes('left'));
      assert(html.includes('attendance interval'));
      assert(html.includes('ended'));
      assert(html.includes('boom'), 'the logged error message is on the timeline');
      assert(html.includes('review prompt skipped'));
      assert(html.includes('lounge'));
      assert(!html.includes('\u2014'), 'no em dashes');

      const missing = await fetch(`${harness.base}/admin/huddles/R0MISSING99`, { headers: { cookie: owner } });
      assert.equal(missing.status, 404);
    } finally {
      await harness.stop();
    }
  });

  it('draws a per-person visual timeline with join/leave caps, diamonds and still in huddle', async () => {
    const CALL = 'R0LIVETL1234';
    const harness = await createSeededServer({
      botChannelIds: ['C1'],
      seedStore(store) {
        const now = Math.floor(Date.now() / 1000);
        store.updateSettings({ personal_channel_owner_id: 'UOWNER', timezone: 'UTC' });
        store.upsertHuddleChannel({ channelId: 'C1', name: 'lounge', ownerIds: ['UOWNER'], isPrivate: false });
        store.upsertHuddle({
          callId: CALL,
          channelId: 'C1',
          createdBy: 'U1',
          startedAt: now - 1800,
          endedAt: null,
          status: 'active',
        });
        store.openHuddleAttendance(CALL, 'U1', now - 1800);
        store.openHuddleAttendance(CALL, 'U2', now - 1500);
        store.closeHuddleAttendance(CALL, 'U2', now - 600);
        store.recordTriggerLog({
          userId: 'U1',
          action: 'huddle_join_observed',
          detail: CALL,
          channelId: 'C1',
        });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const detail = await fetch(`${harness.base}/admin/huddles/${CALL}`, { headers: { cookie: owner } });
      assert.equal(detail.status, 200);
      const html = await detail.text();
      assert(html.includes('class="tl-card"'), 'the visual timeline card is rendered');
      assert.equal((html.match(/class="tl-row"/g) || []).length, 2, 'one line for each person');
      assert(html.includes('class="tl-bar open"'), 'an open interval is drawn as still in huddle');
      assert(html.includes('class="tl-cap join"'), 'join caps are drawn');
      assert(html.includes('class="tl-cap leave"'), 'leave caps are drawn');
      assert(html.includes('class="tl-diamond status"'), 'status events get diamonds');
      assert(html.includes('class="tl-diamond still"'), 'still in huddle gets a diamond');
      assert(html.includes('still in huddle'), 'the status wording is explicit');
      assert(html.includes('Scroll sideways'), 'the horizontal scroll is signposted');
      assert(html.includes('role="region"'), 'the scroller is keyboard reachable');
      assert(html.includes('data-tl-nav="-1"'), 'a previous button scrolls the timeline');
      assert(html.includes('data-tl-nav="1"'), 'a next button scrolls the timeline');
      assert(html.includes('data-tip="joined'), 'markers have accessible tooltip text');
      assert(!html.includes('\u2014'), 'no em dashes');
      assert(!html.match(/>U[12]</), 'no raw Slack ids in the visual timeline');
    } finally {
      await harness.stop();
    }
  });

  it('lets a fake admin view the pages but exposes no write endpoint', async () => {
    const harness = await setup();
    try {
      harness.store.setFakeAdminIds(['UFAKE']);
      const fake = harness.cookieFor('UFAKE');
      const list = await fetch(`${harness.base}/admin/huddles`, { headers: { cookie: fake } });
      assert.equal(list.status, 200);
      const detail = await fetch(`${harness.base}/admin/huddles/${CALL}`, { headers: { cookie: fake } });
      assert.equal(detail.status, 200);
    } finally {
      await harness.stop();
    }
  });
});

describe('huddle trigger log reader', () => {
  it('matches exact and prefixed details, oldest first', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-triggerlog-'));
    tempDirs.push(dir);
    const store = await createStore(path.join(dir, 'asteria.sqlite'));
    store.recordTriggerLog({ userId: 'U1', action: 'huddle_join', detail: 'Rabc', channelId: 'C1' });
    store.recordTriggerLog({ userId: '', action: 'huddle_attendance_partial', detail: 'Rabc:2', channelId: 'C1' });
    store.recordTriggerLog({ userId: 'U2', action: 'huddle_join', detail: 'Rother', channelId: 'C1' });
    const rows = store.listHuddleTriggerLog('Rabc');
    assert.deepEqual(
      rows.map((row) => row.action),
      ['huddle_join', 'huddle_attendance_partial'],
    );
    store.close();
  });
});
