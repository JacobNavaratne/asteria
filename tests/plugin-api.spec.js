import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it, mock } from 'node:test';

import { createDashboardServer } from '../src/dashboard/server.js';
import { createStore } from '../src/database/store.js';

const ALICE = 'UALICE0001';
const HIDDEN = 'UHIDDEN001';
const PUBLIC = 'C0PLUGPUB1';
const PRIVATE = 'C0PLUGPRV1';

let dir;
let store;
let server;
let base;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-plugin-api-'));
  store = await createStore(path.join(dir, 'asteria.sqlite'), { ownerId: 'UOWNER' });
  const now = Math.floor(Date.now() / 1000);
  store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
  store.upsertHuddleChannel({ channelId: PUBLIC, name: 'public-lounge', isPrivate: false, enabled: true });
  store.upsertHuddleChannel({ channelId: PRIVATE, name: 'secret-lounge', isPrivate: true, enabled: true });
  store.upsertHuddle({
    callId: 'RPLUG1',
    channelId: PUBLIC,
    channelName: 'public-lounge',
    createdBy: ALICE,
    startedAt: now - 3600,
    endedAt: now - 2400,
    threadRootTs: '1.1',
    status: 'ended',
  });
  store.upsertHuddle({
    callId: 'RPLUG2',
    channelId: PUBLIC,
    channelName: 'public-lounge',
    createdBy: 'UOTHER0001',
    startedAt: now - 600,
    endedAt: null,
    threadRootTs: '2.2',
    status: 'active',
  });
  store.upsertHuddle({
    callId: 'RPLUG3',
    channelId: PRIVATE,
    channelName: 'secret-lounge',
    createdBy: ALICE,
    startedAt: now - 7200,
    endedAt: now - 6000,
    threadRootTs: '3.3',
    status: 'ended',
  });
  for (const [callId, from, to] of [
    ['RPLUG1', now - 3600, now - 2400],
    ['RPLUG2', now - 600, now],
    ['RPLUG3', now - 7200, now - 6000],
  ]) {
    store.openHuddleAttendance(callId, ALICE, from);
    store.closeHuddleAttendance(callId, ALICE, to);
    store.upsertHuddleMember({
      callId,
      userId: ALICE,
      firstSeenAt: from,
      lastSeenAt: to,
      isIn: callId === 'RPLUG2',
    });
  }
  store.replaceHuddleAwards(
    'RPLUG1',
    PUBLIC,
    new Map([[ALICE, { points: 60, reasons: [{ kind: 'minutes', label: '60m in the call', points: 60 }] }]]),
  );
  store.replaceHuddleAwards(
    'RPLUG3',
    PRIVATE,
    new Map([[ALICE, { points: 20, reasons: [{ kind: 'minutes', label: '20m in the call', points: 20 }] }]]),
  );
  store.saveHuddleFmSession({
    huddleId: 'RPLUG1',
    channelId: PUBLIC,
    sessionId: 'RPLUG1:1',
    endedAt: now - 2500,
    listeningSeconds: 1200,
    watchingSeconds: 60,
    songsPlayed: 4,
    requestedSongs: 3,
    autoplaySongs: 1,
    uniqueArtists: 2,
    averageSongSeconds: 200,
    longestSongTitle: 'Long One',
    longestSongArtist: 'Band A',
    longestSongSeconds: 300,
    songs: [
      { position: 1, title: 'Long One', artist: 'Band A', requesterId: ALICE, autoplay: 0 },
      { position: 2, title: 'Second', artist: 'Band B', requesterId: ALICE, autoplay: 0 },
      { position: 3, title: 'Third', artist: 'Band A', requesterId: ALICE, autoplay: 0 },
      { position: 4, title: 'Sleepy', artist: 'Band C', requesterId: '', autoplay: 1 },
    ],
  });
  store.saveHuddleFmSession({
    huddleId: 'RPLUG3',
    channelId: PRIVATE,
    sessionId: 'RPLUG3:1',
    endedAt: now - 6200,
    listeningSeconds: 900,
    songsPlayed: 1,
    requestedSongs: 1,
    autoplaySongs: 0,
    uniqueArtists: 1,
    songs: [{ position: 1, title: 'Secret Song', artist: 'Band Z', requesterId: ALICE, autoplay: 0 }],
  });
  store.setDashboardLeaderboardOptIn(HIDDEN, false);

  const cachet = {
    list: async (ids) =>
      Object.fromEntries(
        (ids || []).map((id) => [
          id,
          { displayName: id === ALICE ? 'Alice' : `Name ${id}`, realName: '', imageUrl: '', slackUserId: id },
        ]),
      ),
    fetchProfile: async () => null,
    avatarUrl: (id) => `https://cachet.test/${id}/r`,
    profileUrl: (id) => `https://cachet.test/${id}`,
    clear() {},
  };
  server = createDashboardServer({
    store,
    client: { conversations: { info: mock.fn(async () => ({ channel: {} })) } },
    botChannels: {
      list: async () => [PUBLIC, PRIVATE],
      names: async () => ({}),
    },
    cachet,
    logger: { info() {}, warn() {}, error() {} },
  });
  await server.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${server.server.address().port}`;
});

after(async () => {
  await server?.close();
  await store?.close();
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

describe('Slick plugin API', () => {
  it('returns a public-safe user summary with CORS enabled', async () => {
    const res = await fetch(`${base}/api/plugin/user/${ALICE}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.hidden, false);
    assert.equal(data.user.points, 80);
    assert.equal(data.user.rank, 1);
    assert.equal(data.user.huddles, 2);
    assert.equal(data.user.seconds, 2400);
    assert.equal(data.user.huddlefm.songsAdded, 4);
    assert.equal(data.user.huddlefm.uniqueArtists, 3);
    assert.equal(data.user.huddlefm.topArtist.name, 'Band A');
    assert.equal(data.user.huddlefm.topArtist.count, 2);
    assert.equal(data.user.huddlefm.topSong.title, 'Long One');
  });

  it('hides opted-out users and bots', async () => {
    const res = await fetch(`${base}/api/plugin/user/${HIDDEN}`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.hidden, true);
    assert.equal(data.user, undefined);
  });

  it('returns public channel stats with live huddle and HuddleFM details', async () => {
    const res = await fetch(`${base}/api/plugin/channel/${PUBLIC}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.hidden, false);
    assert.equal(data.channel.name, 'public-lounge');
    assert.equal(data.channel.huddles, 2);
    assert.equal(data.channel.ended, 1);
    assert.equal(data.channel.active, 1);
    assert.equal(data.channel.people, 1);
    assert.equal(data.channel.seconds, 1200);
    assert.equal(data.channel.huddlefm.sessions, 1);
    assert.equal(data.channel.huddlefm.songsPlayed, 4);
    assert.equal(data.channel.huddlefm.requestedSongs, 3);
    assert.equal(data.channel.huddlefm.topArtist, 'Band A');
    assert.equal(data.channel.huddlefm.topSong.title, 'Long One');
    assert.equal(data.channel.leaderboard[0].name, 'Alice');
    assert.equal(data.channel.live.callId, 'RPLUG2');
    assert.equal(data.channel.live.people, 1);
  });

  it('keeps private and untracked channels hidden', async () => {
    const privateRes = await fetch(`${base}/api/plugin/channel/${PRIVATE}`);
    assert.equal(privateRes.status, 200);
    assert.equal((await privateRes.json()).hidden, true);
    const unknown = await fetch(`${base}/api/plugin/channel/CNOSUCH123`);
    assert.equal(unknown.status, 200);
    assert.equal((await unknown.json()).hidden, true);
  });

  it('answers CORS preflight without a session', async () => {
    const res = await fetch(`${base}/api/plugin/user/${ALICE}`, { method: 'OPTIONS' });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
  });
});
