import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { DateTime } from 'luxon';
import { resolvePermissions } from '../src/dashboard/permissions.js';
import { createDashboardServer } from '../src/dashboard/server.js';
import {
  buildWrappedReport,
  longestDailyStreak,
  mergeSpans,
  provenSpansFor,
  wrappedYear,
  wrappedYearBounds,
} from '../src/dashboard/wrapped-data.js';
import { createStore } from '../src/database/store.js';

const OWNER = 'U0AEYDUCLKF';
const FRIEND = 'U0FRIEND001';
const SECOND = 'U0FRIEND002';
const BOT = 'U0BPZ4HM78S';
const QUIET = 'U0NOHUDDLES1';
const CHANNEL = 'C0WRAPPED01';
// Huddles here, but no row in huddle_channels: the name can only come from Slack.
const UNSTORED = 'C0WRAPPED02';

const base = Math.floor(Date.parse('2026-03-10T20:00:00Z') / 1000);
const DAY = 86400;

function fixture() {
  const huddles = [
    {
      call_id: 'R1',
      channel_id: CHANNEL,
      channel_name: 'pub',
      created_by: OWNER,
      started_at: base,
      ended_at: base + 3600,
    },
    {
      call_id: 'R2',
      channel_id: CHANNEL,
      channel_name: 'pub',
      created_by: OWNER,
      started_at: base + DAY,
      ended_at: base + DAY + 1800,
    },
    {
      call_id: 'R3',
      channel_id: CHANNEL,
      channel_name: 'pub',
      created_by: FRIEND,
      started_at: base + 2 * DAY,
      ended_at: base + 2 * DAY + 43200,
    },
  ];
  const members = [
    { call_id: 'R1', user_id: OWNER, first_seen_at: base + 300, last_seen_at: base + 2100 },
    { call_id: 'R1', user_id: FRIEND, first_seen_at: base + 600, last_seen_at: base + 2400 },
    { call_id: 'R1', user_id: BOT, first_seen_at: base + 600, last_seen_at: base + 2400 },
    { call_id: 'R2', user_id: OWNER, first_seen_at: base + DAY, last_seen_at: base + DAY + 1800 },
    { call_id: 'R3', user_id: OWNER, first_seen_at: base + 2 * DAY, last_seen_at: base + 2 * DAY + 1200 },
    { call_id: 'R3', user_id: SECOND, first_seen_at: base + 2 * DAY, last_seen_at: base + 2 * DAY + 1200 },
  ];
  const attendance = [
    { call_id: 'R1', user_id: OWNER, joined_at: base + 300, left_at: base + 2100, inferred: 0 },
    { call_id: 'R1', user_id: FRIEND, joined_at: base + 600, left_at: base + 2400, inferred: 0 },
    { call_id: 'R1', user_id: BOT, joined_at: base + 600, left_at: base + 2400, inferred: 0 },
    { call_id: 'R2', user_id: OWNER, joined_at: base + DAY, left_at: base + DAY + 1800, inferred: 0 },
    { call_id: 'R3', user_id: OWNER, joined_at: base + 2 * DAY, left_at: base + 2 * DAY + 1200, inferred: 0 },
    { call_id: 'R3', user_id: SECOND, joined_at: base + 2 * DAY, left_at: base + 2 * DAY + 1200, inferred: 0 },
    // A ceiling, not a measurement. Counting it would add ten minutes of fiction.
    { call_id: 'R1', user_id: OWNER, joined_at: base + 3000, left_at: base + 3600, inferred: 1 },
  ];
  const awards = [
    {
      call_id: 'R1',
      user_id: OWNER,
      points: 35,
      reasons: [
        { kind: 'minutes', label: '25m in the call', points: 25 },
        { kind: 'starter', label: 'started the huddle', points: 5 },
        { kind: 'rank', label: 'rank 1', points: 5 },
      ],
    },
  ];
  const recaps = [
    {
      body: '  The shortbread incident.  ',
      channel_id: CHANNEL,
      channel_name: 'pub',
      created_at: '2026-03-11 21:00:00',
    },
  ];
  return { huddles, members, attendance, awards, recaps };
}

describe('wrapped data', () => {
  it('merges touching and overlapping spans', () => {
    assert.deepEqual(
      mergeSpans([
        { from: 10, to: 20 },
        { from: 20, to: 30 },
        { from: 5, to: 12 },
      ]),
      [{ from: 5, to: 30 }],
    );
  });

  it('counts proven attendance only, clipped to the huddle', () => {
    const huddle = { started_at: 1000, ended_at: 2000 };
    const attendance = [
      { user_id: OWNER, joined_at: 900, left_at: 1600, inferred: 0 },
      { user_id: OWNER, joined_at: 2400, left_at: 2600, inferred: 0 },
      { user_id: OWNER, joined_at: 1200, left_at: 1900, inferred: 1 },
    ];
    assert.deepEqual(provenSpansFor({ huddle, attendanceRows: attendance, userId: OWNER }), [{ from: 1000, to: 1600 }]);
  });

  it('falls back to first and last seen when there is no attendance row', () => {
    const huddle = { started_at: 1000, ended_at: 2000 };
    const member = { first_seen_at: 1100, last_seen_at: 1900 };
    assert.deepEqual(provenSpansFor({ huddle, attendanceRows: [], member, userId: OWNER }), [{ from: 1100, to: 1900 }]);
  });

  it('builds the story from rows', () => {
    const report = buildWrappedReport({
      userId: OWNER,
      ...fixture(),
      timezone: 'UTC',
      year: 2026,
      rank: { rank: 4, ranked: 10, points: 99 },
    });
    assert.equal(report.empty, false);
    assert.equal(report.totals.huddles, 3);
    assert.equal(report.totals.started, 2);
    assert.equal(report.totals.channels, 1);
    // 30 minutes + 30 minutes + 20 minutes. The inferred row is ignored.
    assert.equal(report.totals.seconds, 4800);
    assert.equal(report.clock.peakHour, 20);
    assert.equal(report.clock.peakWeekday, 1, 'the 10th of March 2026 is a Tuesday');
    assert.equal(report.clock.activeHours, 1);
    assert.equal(report.clock.busiestDay.date, '2026-03-10');
    assert.deepEqual(report.clock.streak, { length: 3, from: '2026-03-10', to: '2026-03-12' });
    // The 12 hour placeholder is not a record, so the 30 minute call wins.
    assert.equal(report.longest.seconds, 1800);
    assert.equal(report.longest.channelName, 'pub');
    assert.equal(report.totals.people, 3, 'bots are removed at the page, not here');
    const closestBuddy = report.buddies.find((buddy) => buddy.userId === FRIEND);
    assert.equal(closestBuddy.seconds, 1500, 'shared time is measured by overlap');
    const secondBuddy = report.buddies.find((buddy) => buddy.userId === SECOND);
    assert.equal(secondBuddy.seconds, 1200);
    assert.equal(report.recaps[0].body, 'The shortbread incident.');
    assert.equal(report.recaps[0].channelName, 'pub');
    assert.equal(report.recaps[0].date, '11 Mar');
    assert.equal(report.points.total, 35);
    assert.deepEqual(report.points.breakdown.map((group) => group.kind).sort(), ['minutes', 'rank', 'starter']);
    assert.equal(report.points.messageAwards, 0);
    assert.equal(report.rank.rank, 4);
    assert.equal(report.months.seconds.length, 12);
    assert.equal(
      report.months.seconds.reduce((sum, seconds) => sum + seconds, 0),
      report.totals.seconds,
      'the year strip accounts for every proven second',
    );
    assert.equal(report.months.peakMonth, 2, 'March');
    assert.equal(report.months.peakMonthName, 'March');
    assert.equal(report.months.active, 1);
    assert.equal(report.average.seconds, 1600, 'the placeholder huddle is excluded');
    assert.equal(report.average.people, 2);
    assert.equal(report.lateNight, 0);
    assert.equal(report.earlyBird, 0);
    assert.equal(report.sameStarts, null, 'one shared start is a coincidence');
    assert.equal(report.recapsWritten, 1);
  });

  it('adds late nights, streaks and a repeat co-starter', () => {
    const night = Math.floor(Date.parse('2026-05-01T23:10:00Z') / 1000);
    const huddles = [0, 1, 2].map((day) => ({
      call_id: `N${day}`,
      channel_id: CHANNEL,
      channel_name: 'pub',
      created_by: OWNER,
      started_at: night + day * DAY,
      ended_at: night + day * DAY + 1800,
    }));
    const members = huddles.flatMap((huddle) => [
      { call_id: huddle.call_id, user_id: OWNER, first_seen_at: huddle.started_at, last_seen_at: huddle.ended_at },
      { call_id: huddle.call_id, user_id: FRIEND, first_seen_at: huddle.started_at, last_seen_at: huddle.ended_at },
    ]);
    const attendance = huddles.flatMap((huddle) => [
      { call_id: huddle.call_id, user_id: OWNER, joined_at: huddle.started_at, left_at: huddle.ended_at, inferred: 0 },
      { call_id: huddle.call_id, user_id: FRIEND, joined_at: huddle.started_at, left_at: huddle.ended_at, inferred: 0 },
    ]);
    const report = buildWrappedReport({
      userId: OWNER,
      huddles,
      members,
      attendance,
      timezone: 'UTC',
      year: 2026,
    });
    assert.equal(report.lateNight, 3);
    assert.equal(report.clock.streak.length, 3);
    assert.deepEqual(report.sameStarts, { userId: FRIEND, count: 3 });
    assert.equal(report.average.seconds, 1800);
    assert.equal(report.months.peakMonthName, 'May');
  });

  it('is about the year in its title and no other', () => {
    const { huddles, members, attendance, awards, recaps } = fixture();
    const lastYear = Math.floor(Date.parse('2025-11-02T20:00:00Z') / 1000);
    const report = buildWrappedReport({
      userId: OWNER,
      huddles: [
        ...huddles,
        {
          call_id: 'OLD',
          channel_id: CHANNEL,
          channel_name: 'pub',
          created_by: OWNER,
          started_at: lastYear,
          ended_at: lastYear + 7200,
        },
      ],
      members: [...members, { call_id: 'OLD', user_id: OWNER, first_seen_at: lastYear, last_seen_at: lastYear + 7200 }],
      attendance: [
        ...attendance,
        { call_id: 'OLD', user_id: OWNER, joined_at: lastYear, left_at: lastYear + 7200, inferred: 0 },
      ],
      awards: [...awards, { huddle_id: 'OLD', user_id: OWNER, points: 500, reasons: [] }],
      recaps: [...recaps, { body: 'Last year.', channel_id: CHANNEL, created_at: '2025-11-02 21:00:00' }],
      timezone: 'UTC',
      year: 2026,
    });
    assert.equal(report.totals.huddles, 3);
    assert.equal(report.totals.seconds, 4800);
    assert.equal(report.points.total, 35);
    assert(!report.recaps.some((recap) => recap.body === 'Last year.'));

    const before = buildWrappedReport({
      userId: OWNER,
      huddles: [
        { call_id: 'OLD', channel_id: CHANNEL, created_by: OWNER, started_at: lastYear, ended_at: lastYear + 7200 },
      ],
      attendance: [{ call_id: 'OLD', user_id: OWNER, joined_at: lastYear, left_at: lastYear + 7200, inferred: 0 }],
      timezone: 'UTC',
      year: 2025,
    });
    assert.equal(before.totals.huddles, 1);
  });

  it('keeps showing the year that just ended through January', () => {
    const at = (iso, zone = 'UTC') => wrappedYear(DateTime.fromISO(iso, { zone: 'utc' }), zone);
    assert.equal(at('2026-12-31T23:59:00Z'), 2026);
    assert.equal(at('2027-01-01T00:01:00Z'), 2026);
    assert.equal(at('2027-01-31T23:00:00Z'), 2026);
    assert.equal(at('2027-02-01T00:01:00Z'), 2027);
    // Still New Year's Eve in Los Angeles, already January in Auckland.
    assert.equal(at('2027-02-01T03:00:00Z', 'America/Los_Angeles'), 2026);
    assert.equal(at('2026-12-31T12:00:00Z', 'Pacific/Auckland'), 2026);
    assert.equal(at('2026-06-15T12:00:00Z'), 2026);
    assert.equal(at('2027-01-01T00:01:00Z', 'not/a-zone'), 2026);

    const bounds = wrappedYearBounds(2026, 'UTC');
    assert.equal(bounds.from, Date.parse('2026-01-01T00:00:00Z') / 1000);
    assert.equal(bounds.to, Date.parse('2027-01-01T00:00:00Z') / 1000);
  });

  it('handles a year with nothing in it', () => {
    const report = buildWrappedReport({
      userId: QUIET,
      huddles: [],
      members: [],
      attendance: [],
      awards: [],
      recaps: [],
      timezone: 'UTC',
      year: 2026,
    });
    assert.equal(report.empty, true);
    assert.equal(report.totals.huddles, 0);
    assert.equal(report.longest, null);
    assert.equal(report.rank, null);
    assert.deepEqual(report.clock.streak, { length: 0, from: '', to: '' });
  });

  it("keeps a New Year's Eve huddle in December, not January of the same story", () => {
    const start = Math.floor(Date.parse('2026-12-31T23:30:00Z') / 1000);
    const report = buildWrappedReport({
      userId: OWNER,
      year: 2026,
      timezone: 'UTC',
      huddles: [
        {
          call_id: 'NYE',
          channel_id: CHANNEL,
          channel_name: 'pub',
          created_by: OWNER,
          started_at: start,
          ended_at: start + 5400,
        },
      ],
      members: [{ call_id: 'NYE', user_id: OWNER, first_seen_at: start, last_seen_at: start + 5400 }],
      attendance: [{ call_id: 'NYE', user_id: OWNER, joined_at: start, left_at: start + 5400, inferred: 0 }],
    });
    assert.equal(report.months.seconds[11], 5400, 'the whole huddle is December');
    assert.equal(report.months.seconds[0], 0, 'none of it is January');
  });

  it('ranks on the year in the title, not on all time', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-wrapped-rank-'));
    const store = await createStore(path.join(dir, 'asteria.sqlite'));
    try {
      const award = (callId, userId, points, startedAt) => {
        store.upsertHuddle({
          callId,
          channelId: CHANNEL,
          createdBy: userId,
          startedAt,
          endedAt: startedAt + 600,
          status: 'ended',
        });
        store.upsertHuddleMember({ callId, userId, firstSeenAt: startedAt, lastSeenAt: startedAt + 600, isIn: false });
        store.saveHuddleAwards(
          callId,
          CHANNEL,
          new Map([[userId, { points, reasons: [{ kind: 'minutes', label: 'time', points }] }]]),
        );
      };
      const in2025 = Math.floor(Date.parse('2025-06-01T12:00:00Z') / 1000);
      const in2026 = Math.floor(Date.parse('2026-06-01T12:00:00Z') / 1000);
      // OWNER won 2025 by a mile and barely turned up in 2026.
      award('A25', OWNER, 500, in2025);
      award('A26', OWNER, 10, in2026);
      award('B26', FRIEND, 340, in2026);

      const bounds = wrappedYearBounds(2026, 'UTC');
      assert.deepEqual(store.getWrappedData(OWNER, bounds).rank, { rank: 2, ranked: 2, points: 10 });
      assert.deepEqual(store.getWrappedData(FRIEND, bounds).rank, { rank: 1, ranked: 2, points: 340 });
      assert.deepEqual(store.getWrappedData(OWNER, wrappedYearBounds(2025, 'UTC')).rank, {
        rank: 1,
        ranked: 1,
        points: 500,
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('measures a streak across a month boundary', () => {
    const days = new Map([
      ['2026-01-30', 1],
      ['2026-01-31', 1],
      ['2026-02-01', 1],
      ['2026-02-03', 1],
    ]);
    assert.deepEqual(longestDailyStreak(days), { length: 3, from: '2026-01-30', to: '2026-02-01' });
  });
});

describe('wrapped page', () => {
  // The page shows the current Wrapped year, so its huddles are seeded in
  // that year, whenever this happens to be run.
  const base = Math.floor(Date.UTC(wrappedYear(), 2, 10, 20) / 1000);
  let store;
  let server;
  let baseUrl;
  const cookies = {};
  let paths = [];

  const profiles = {
    [OWNER]: {
      slackUserId: OWNER,
      displayName: 'Jacob Macaroni',
      realName: 'Jacob Navaratne',
      imageUrl: 'https://ch/users/jacob.png',
    },
    [FRIEND]: {
      slackUserId: FRIEND,
      displayName: 'Freddie',
      realName: 'Freddie Moore',
      imageUrl: 'https://ch/users/freddie.png',
    },
    [SECOND]: {
      slackUserId: SECOND,
      displayName: 'Eloise',
      realName: 'Eloise D',
      imageUrl: 'https://ch/users/eloise.png',
    },
    [BOT]: { slackUserId: BOT, displayName: 'HuddleFM [bot]', realName: '', imageUrl: 'https://ch/users/bot.png' },
  };
  const cachet = {
    fetchProfile: async (id) => profiles[id] || null,
    list: async (ids) => Object.fromEntries(ids.filter((id) => profiles[id]).map((id) => [id, profiles[id]])),
    avatarUrl: (id) => `https://ch/users/${id}/r`,
    profileUrl: (id) => `https://ch/users/${id}`,
    clear() {},
  };

  before(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-wrapped-'));
    paths = [path.join(dir, 'asteria.sqlite')];
    store = await createStore(paths[0]);
    store.updateSettings({ personal_channel_owner_id: OWNER, timezone: 'UTC' });
    store.upsertHuddleChannel({ channelId: CHANNEL, name: 'pub', isPrivate: false });

    const seed = [
      ['R1', base, base + 3600, OWNER, CHANNEL],
      ['R2', base + DAY, base + DAY + 1800, OWNER, CHANNEL],
      ['R3', base + 2 * DAY, base + 2 * DAY + 43200, FRIEND, CHANNEL],
      ['R4', base + 3 * DAY, base + 3 * DAY + 600, OWNER, UNSTORED],
    ];
    for (const [callId, startedAt, endedAt, createdBy, channelId] of seed) {
      store.upsertHuddle({
        callId,
        channelId,
        createdBy,
        startedAt,
        endedAt,
        threadRootTs: '1.1',
        status: 'ended',
      });
    }
    for (const [callId, userId, from, to] of [
      ['R1', OWNER, base + 300, base + 2100],
      ['R1', FRIEND, base + 600, base + 2400],
      ['R1', BOT, base + 600, base + 2400],
      ['R2', OWNER, base + DAY, base + DAY + 1800],
      ['R3', OWNER, base + 2 * DAY, base + 2 * DAY + 1200],
      ['R3', SECOND, base + 2 * DAY, base + 2 * DAY + 1200],
      ['R4', OWNER, base + 3 * DAY, base + 3 * DAY + 600],
    ]) {
      store.openHuddleAttendance(callId, userId, from);
      store.closeHuddleAttendance(callId, userId, to);
      store.upsertHuddleMember({ callId, userId, firstSeenAt: from, lastSeenAt: to, isIn: false });
    }
    store.saveHuddleAwards(
      'R1',
      CHANNEL,
      new Map([
        [
          OWNER,
          {
            points: 35,
            reasons: [
              { kind: 'minutes', label: '25m in the call', points: 25 },
              { kind: 'starter', label: 'started the huddle', points: 5 },
              { kind: 'rank', label: 'rank 1', points: 5 },
            ],
          },
        ],
      ]),
    );
    store.addHuddleRecap({ channelId: CHANNEL, userId: OWNER, body: 'The shortbread incident.' });
    // Rank comes from the awards of the year being shown, so these lifetime
    // totals do not move it: one person scored this year, so it is 1 of 1.
    store.setLeaderboardTotals(OWNER, 35, CHANNEL);
    store.setLeaderboardTotals(FRIEND, 20, CHANNEL);
    store.setLeaderboardTotals(SECOND, 10, CHANNEL);

    server = createDashboardServer({
      store,
      client: {},
      botChannels: {
        list: async () => [CHANNEL, UNSTORED],
        names: async () => ({ [CHANNEL]: 'pub', [UNSTORED]: 'secret-lounge' }),
      },
      cachet,
      logger: { info() {}, warn() {}, error() {} },
    });
    await server.listen(0, '127.0.0.1');
    baseUrl = `http://127.0.0.1:${server.server.address().port}`;
    for (const id of [OWNER, FRIEND, QUIET]) {
      cookies[id] = `asteria_session=${server.auth.completeLogin({
        slackUserId: id,
        displayName: id,
        permissions: resolvePermissions({ store, slackUserId: id }),
      })}`;
    }
  });

  after(async () => {
    server?.close();
    for (const file of paths) fs.rmSync(file, { force: true });
  });

  const get = (route, cookie) => fetch(baseUrl + route, { headers: cookie ? { cookie } : {}, redirect: 'manual' });

  it('sends a signed out visitor to sign in, remembering where they were going', async () => {
    const res = await get('/wrapped');
    assert.equal(res.status, 302);
    assert.match(res.headers.get('location'), /^\/login\?next=%2Fwrapped$/);
  });

  it('renders only the signed in person, with names instead of ids', async () => {
    const res = await get('/wrapped', cookies[OWNER]);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert(html.includes('Jacob Macaroni'), 'the viewer is named from Cachet');
    assert(html.includes('Freddie'), 'a huddle buddy is named');
    assert(html.includes('Eloise'), 'and the other one');
    assert(!html.includes('HuddleFM'), 'bots are not people you spent the year with');
    assert(html.includes('2 people crossed paths'), 'the count is humans, not rows');
    assert(html.includes('class="start anim"'), 'the cover waits for a tap');
    assert(html.includes('id="wrapped-audio"'), 'the music bed is a real audio element');
    assert(html.includes('src="/assets/wrapped.mp3"'));
    assert(html.includes('data-id="months"'), 'the year strip is one of the slides');
    assert(html.includes('data-id="averages"'), 'and so are the averages');
    assert(html.includes('Music: Sumner'), 'the track is credited');
    assert(html.includes('Save image'), 'the share slide offers a card');
    assert(html.includes('name="robots" content="noindex'), 'the story is not indexed');
    assert(html.includes('secret-lounge'), 'a channel with no stored name is asked for, not printed as an id');
    assert(!html.includes(UNSTORED), 'and the raw id never reaches the page');

    const member = await (await get('/wrapped', cookies[FRIEND])).text();
    assert(member.includes('<title>Freddie · Orbit Wrapped'), "the story is the viewer's own");
    assert(!member.includes('<title>Jacob Macaroni · Orbit Wrapped'), "one member cannot read another's story");
  });

  it('degrades to an empty state for somebody with no huddles', async () => {
    const res = await get('/wrapped', cookies[QUIET]);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert(html.includes('Nothing to'));
    assert(!html.includes('class="start anim"'));
  });

  it('hides the rank of somebody who opted out of the board', async () => {
    store.setDashboardLeaderboardOptIn(OWNER, false);
    try {
      const html = await (await get('/wrapped', cookies[OWNER])).text();
      assert(html.includes('keep your leaderboard position private'));
      assert(!html.includes('of 3 on the leaderboard'));
    } finally {
      store.setDashboardLeaderboardOptIn(OWNER, true);
    }
  });

  it('serves the bundled display face with the strict CSP that allows it', async () => {
    const res = await get('/assets/archivo.woff2');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'font/woff2');
    assert((await res.arrayBuffer()).byteLength > 80000);

    const page = await get('/wrapped', cookies[OWNER]);
    const csp = page.headers.get('content-security-policy');
    assert(csp.includes("font-src 'self'"), 'the font is same origin');
    assert(csp.includes("media-src 'self'"), 'the music is same origin');
    assert(csp.includes("img-src 'self' https: data:"), 'Cachet avatars are https');
  });

  it('gates the music behind a session and supports range requests', async () => {
    const anonymous = await get('/assets/wrapped.mp3');
    assert.equal(anonymous.status, 401, 'the track is not public');

    const res = await get('/assets/wrapped.mp3', cookies[OWNER]);
    // The track is deliberately not in the repo, so a clean checkout answers 404.
    assert([200, 404].includes(res.status));
    if (res.status === 200) {
      assert.equal(res.headers.get('content-type'), 'audio/mpeg');
      assert.equal(res.headers.get('accept-ranges'), 'bytes');
      const ranged = await fetch(`${baseUrl}/assets/wrapped.mp3`, {
        headers: { cookie: cookies[OWNER], range: 'bytes=0-1023' },
      });
      assert.equal(ranged.status, 206);
      assert.match(ranged.headers.get('content-range'), /^bytes 0-1023\/\d+$/);
      assert.equal((await ranged.arrayBuffer()).byteLength, 1024);
    }
  });

  it('links Wrapped from the app shell and the dashboard', async () => {
    const html = await (await get('/dashboard', cookies[OWNER])).text();
    assert(html.includes('href="/wrapped"'), 'the nav has an entry');
    assert(html.includes('Open Wrapped'), 'and the dashboard has a callout');
  });
});
