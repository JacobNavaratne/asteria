import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import { createDashboardServer } from '../src/dashboard/server.js';
import { wrappedYear } from '../src/dashboard/wrapped-data.js';
import { createStore } from '../src/database/store.js';

const OWNER = 'U0AEYDUCLKF';
const MEMBER = 'U0ALICE';
const CHANNEL = 'C0HFMTEST1';
const CALL = 'R0HFMTEST1';

let dir;
let store;
let server;
let base;
let ownerCookie;
let memberCookie;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-huddlefm-ui-'));
  store = await createStore(path.join(dir, 'asteria.sqlite'));
  store.updateSettings({ personal_channel_owner_id: OWNER });
  store.upsertHuddleChannel({ channelId: CHANNEL, name: 'tunes', isPrivate: false, enabled: true });
  // Seed in the current Wrapped year, which through January is the year that
  // just ended, so the Wrapped HuddleFM slide test is stable on New Year's Day.
  const now = Math.floor(Date.UTC(wrappedYear(), 5, 1, 20) / 1000);
  store.upsertHuddle({
    callId: CALL,
    channelId: CHANNEL,
    createdBy: MEMBER,
    startedAt: now - 3600,
    endedAt: now - 1800,
    threadRootTs: '1799000000.000000',
    status: 'ended',
  });
  store.saveHuddleAwards(CALL, CHANNEL, new Map([[MEMBER, { points: 30, reasons: [] }]]));
  store.upsertHuddleMember({
    callId: CALL,
    userId: MEMBER,
    firstSeenAt: now - 3600,
    lastSeenAt: now - 1800,
    isIn: false,
  });
  store.openHuddleAttendance(CALL, MEMBER, now - 3600);
  store.closeHuddleAttendance(CALL, MEMBER, now - 1800);
  store.saveHuddleFmSession({
    huddleId: CALL,
    channelId: CHANNEL,
    sessionId: `${CALL}:1`,
    messageTs: '1799000100.000001',
    endedAt: 1799000100,
    reason: 'paused timeout',
    hostUserId: 'U0HOST',
    listeningSeconds: 1800,
    songsPlayed: 2,
    requestedSongs: 1,
    autoplaySongs: 1,
    autoplayPercent: 50,
    uniqueArtists: 2,
    averageSongSeconds: 200,
    longestSongTitle: 'Long One',
    longestSongArtist: 'Band A',
    longestSongSeconds: 320,
    songs: [
      { position: 1, title: 'Long One', artist: 'Band A', requesterId: MEMBER, autoplay: 0 },
      { position: 2, title: 'Sleepy', artist: 'Band B', requesterId: '', autoplay: 1 },
    ],
  });
  store.saveHuddleFmSession({
    huddleId: CALL,
    channelId: CHANNEL,
    sessionId: `${CALL}:2`,
    messageTs: '1799000200.000001',
    endedAt: 1799000200,
    reason: 'idle timeout',
    hostUserId: MEMBER,
    listeningSeconds: 900,
    songsPlayed: 1,
    requestedSongs: 1,
    autoplaySongs: 0,
    autoplayPercent: 0,
    uniqueArtists: 1,
    averageSongSeconds: 180,
    longestSongTitle: 'Another One',
    longestSongArtist: 'Band C',
    longestSongSeconds: 180,
    songs: [{ position: 1, title: 'Another One', artist: 'Band C', requesterId: MEMBER, autoplay: 0 }],
  });
  const cachet = {
    list: async (ids) =>
      Object.fromEntries(
        (ids || []).map((id) => [
          id,
          { displayName: id === MEMBER ? 'Alice' : `name-${id}`, realName: '', imageUrl: '', slackUserId: id },
        ]),
      ),
    fetchProfile: async () => null,
    avatarUrl: (id) => `https://cachet.hackclub.com/users/${id}/r`,
    profileUrl: (id) => `https://cachet.hackclub.com/users/${id}`,
    clear() {},
  };
  const flaron = {
    fetchChannel: async (id) => ({ channelId: id, name: 'tunes', members: 3, isPrivate: false }),
    list: async () => ({}),
    avatarUrl: (id) => `https://cachet.hackclub.com/users/${id}/r`,
    profileUrl: (id) => `https://cachet.hackclub.com/users/${id}`,
    clear() {},
  };
  server = createDashboardServer({
    store,
    client: {},
    botChannels: { list: async () => [CHANNEL], names: async () => ({}) },
    cachet,
    flaron,
    logger: { info() {}, warn() {}, error() {} },
  });
  await server.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${server.server.address().port}`;
  const cookie = (id, permissions) =>
    `asteria_session=${server.auth.completeLogin({ slackUserId: id, displayName: id, permissions })}`;
  ownerCookie = cookie(OWNER, { role: 'owner', isOwner: true, isManager: false, managedChannelIds: null });
  memberCookie = cookie(MEMBER, { role: 'user', isOwner: false, isManager: false, managedChannelIds: [] });
});

after(async () => {
  await server?.close();
  await store?.close();
  if (dir) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('HuddleFM stats UI', () => {
  it('shows the parsed sessions on the huddle page', async () => {
    const res = await fetch(`${base}/${CALL}`, { headers: { cookie: memberCookie } });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /HuddleFM/);
    assert.match(html, /2 HuddleFM sessions/);
    assert.match(html, /Listening time/);
    assert.match(html, /45m 0s/);
    assert.match(html, /Songs added/);
    assert.match(html, /Most songs added/);
    assert.match(html, /Alice/);
    assert.match(html, /2 songs/);
    assert.match(html, /Band A/);
    assert.match(html, /paused timeout/);
    assert.match(html, /idle timeout/);
    assert.equal(html.includes('<@'), false, 'the page never pings anyone');
  });

  it('serves the dashboard HuddleFM leaderboards only to signed in people', async () => {
    assert.equal((await fetch(`${base}/api/huddlefm`)).status, 401);
    const res = await fetch(`${base}/api/huddlefm`, { headers: { cookie: ownerCookie } });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.totals.sessions, 2);
    assert.equal(data.totals.songsPlayed, 3);
    assert.equal(data.totals.requestedSongs, 2);
    assert.equal(data.totals.autoplaySongs, 1);
    assert.equal(data.requesters[0].userId, MEMBER);
    assert.equal(data.requesters[0].name, 'Alice');
    assert.equal(data.requesters[0].songs, 2);
    assert.equal(data.artists[0].artist, 'Band A');
    assert(data.songs.some((song) => song.title === 'Long One'));
    assert.equal(data.hosts[0].hostUserId, 'U0HOST');
    assert.equal(data.topHuddles[0].callId, CALL);
    assert.equal(data.topHuddles[0].channelName, 'tunes');
  });

  it('renders the HuddleFM section on the dashboard shell', async () => {
    const res = await fetch(`${base}/dashboard`, { headers: { cookie: ownerCookie } });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="huddlefm-section"/);
    assert.match(html, /id="hfm-requesters"/);
    assert.match(html, /\/api\/huddlefm/);
  });

  it('shows HuddleFM sessions in the admin huddle detail', async () => {
    const res = await fetch(`${base}/admin/huddles/${CALL}`, { headers: { cookie: ownerCookie } });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /HuddleFM/);
    assert.match(html, /2 sessions · 3 songs/);
    assert.match(html, /Most songs added/);
    assert.match(html, /Alice/);
    assert.match(html, /paused timeout/);
    assert.match(html, /idle timeout/);
    assert.match(html, /Band A/);
    assert.equal(html.includes('\u2014'), false, 'no em dashes');
  });

  it('adds a personal HuddleFM slide to Wrapped for songs you added', async () => {
    const res = await fetch(`${base}/wrapped`, { headers: { cookie: memberCookie } });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /data-id="huddlefm"/);
    assert.match(html, /songs added/);
    assert.match(html, /Band A/);
    assert.match(html, /2 songs/, 'both requested songs are counted in the wrapped report');
  });
});
