import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it, mock } from 'node:test';
import { createStore } from '../src/database/store.js';
import { TARGETS } from '../src/huddles/targets.js';
import { createHuddleTracker } from '../src/huddles/tracker.js';

const createdDirs = [];
after(() => {
  for (const dir of createdDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

async function createTestStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-huddlefm-'));
  createdDirs.push(dir);
  return createStore(path.join(dir, 'asteria.sqlite'));
}

function recap({ ts, songs, listening = '30m 0s', reason = 'paused timeout', threadTs = '' }) {
  const requested = songs.filter((song) => song.requester).length;
  const autoplay = songs.length - requested;
  return {
    ts,
    ...(threadTs ? { thread_ts: threadTs } : {}),
    user: 'U0HUDDLEFM',
    bot_id: 'B0HUDDLEFM',
    text: `Session ended: ${reason}`,
    blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: `Session ended: ${reason}` } },
      {
        type: 'container',
        block_id: `recap_${ts}`,
        title: { type: 'plain_text', text: 'Session recap' },
        child_blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: [
                `*Listening time:* ${listening}`,
                `*Songs played:* ${songs.length}`,
                `*Mix:* ${requested} requested · ${autoplay} autoplay`,
                `*Autoplay:* ${songs.length ? Math.round((autoplay / songs.length) * 100) : 0}%`,
                `*Unique artists:* ${new Set(songs.map((song) => song.artist)).size}`,
                `*Top requester:* <@${songs.find((song) => song.requester)?.requester || 'U0ALICE'}> (${requested} songs)`,
                '*Top artist:* Example Artist (1 song)',
                '*Longest song:* Example Song · 3m 20s',
                '*Average song length:* 3m 0s',
                '*Session host:* <@U0HOST>',
              ].join('\n'),
            },
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*Songs*\n${songs
                .map(
                  (song, index) =>
                    `${index + 1}. *${song.title}* — ${song.artist} · ${song.requester ? `<@${song.requester}>` : 'Autoplay'}`,
                )
                .join('\n')}`,
            },
          },
        ],
      },
    ],
  };
}

function createHarness({ store, replies = async () => ({ messages: [] }) }) {
  const handlers = {};
  const app = {
    event: (name, handler) => {
      handlers[`event:${name}`] = handler;
    },
    message: (handler) => {
      handlers.message = handler;
    },
    action: (actionId, handler) => {
      handlers[`action:${actionId}`] = handler;
    },
    error: mock.fn(),
  };
  const logger = { info: mock.fn(), warn: mock.fn(), error: mock.fn() };
  const client = {
    auth: { test: mock.fn(async () => ({ user_id: 'U0BOT' })) },
    users: {
      info: mock.fn(async ({ user }) => ({ user: { id: user, profile: { display_name: `name-${user}` } } })),
    },
    chat: {
      postMessage: mock.fn(async () => ({ ts: '1.1' })),
      getPermalink: mock.fn(async () => ({ permalink: 'https://example.test/p' })),
      update: mock.fn(async () => ({ ts: '1.1' })),
      postEphemeral: mock.fn(async () => ({ ok: true })),
    },
    conversations: {
      open: mock.fn(async () => ({ channel: { id: 'Dquiet' } })),
      history: mock.fn(async () => ({ messages: [] })),
      replies: mock.fn(replies),
    },
  };
  const tracker = createHuddleTracker({
    app,
    store,
    client,
    logger,
    ownerId: 'UOWNER',
    botChannels: { list: mock.fn(async () => ['Ctest']), invalidate: mock.fn() },
    baseUrl: 'https://asteria.test',
  });
  return { handlers, tracker, client, logger };
}

describe('HuddleFM tracking', () => {
  it('stores several sessions from one huddle and combines their stats', async () => {
    const store = await createTestStore();
    const { handlers, tracker } = createHarness({ store });
    const now = Math.floor(Date.now() / 1000);
    store.upsertHuddle({
      callId: 'RHFM1',
      channelId: 'Ctest',
      createdBy: 'UOWNER',
      startedAt: now - 3600,
      threadRootTs: '1798000000.000000',
      participantHistory: ['UOWNER'],
    });

    await handlers.message({
      channel: 'Ctest',
      message: recap({
        ts: '1798000100.000001',
        threadTs: '1798000000.000000',
        songs: [
          { title: 'One', artist: 'Band A', requester: 'U0ALICE' },
          { title: 'Two', artist: 'Band A', requester: 'U0ALICE' },
          { title: 'Three', artist: 'Band B', requester: 'U0BOB' },
        ],
      }),
    });
    await handlers.message({
      channel: 'Ctest',
      message: recap({
        ts: '1798000200.000001',
        threadTs: '1798000000.000000',
        reason: 'idle timeout',
        listening: '15m 30s',
        songs: [
          { title: 'Four', artist: 'Band C', requester: 'U0ALICE' },
          { title: 'Five', artist: 'Band D', requester: '' },
        ],
      }),
    });

    const data = store.getHuddleFmForHuddle('RHFM1');
    assert.equal(data.totals.sessionCount, 2);
    assert.equal(data.totals.songsPlayed, 5);
    assert.equal(data.totals.requestedSongs, 4);
    assert.equal(data.totals.autoplaySongs, 1);
    assert.equal(data.totals.listeningSeconds, 2730);
    assert.equal(data.totals.uniqueArtists, 4);
    assert.equal(data.totals.longestSong.title, 'Example Song');
    assert.deepEqual(
      data.requesters.map((row) => [row.userId, row.songs]),
      [
        ['U0ALICE', 3],
        ['U0BOB', 1],
      ],
    );
    assert.equal(data.topArtists[0].artist, 'Band A');
    assert.equal(data.topArtists[0].songs, 2);
    assert(data.topSongs.some((song) => song.title === 'One'));
    assert.equal(data.sessions.length, 2);
    assert.equal(data.sessions[1].reason, 'idle timeout');
    tracker.stop();
    await store.close();
  });

  it('syncs every recap in the thread when a huddle ends', async () => {
    const store = await createTestStore();
    const now = Math.floor(Date.now() / 1000);
    const endedAt = now - 120;
    store.upsertHuddle({
      callId: 'RHFM2',
      channelId: 'Ctest',
      createdBy: 'UOWNER',
      startedAt: now - 1800,
      threadRootTs: '1798001000.000000',
      participantHistory: ['UOWNER'],
      lastSeenAt: endedAt,
    });
    store.upsertHuddleMember({
      callId: 'RHFM2',
      userId: 'UOWNER',
      firstSeenAt: now - 1800,
      lastSeenAt: endedAt,
      isIn: true,
    });
    const recaps = [
      recap({
        ts: '1798001100.000001',
        songs: [
          { title: 'Alpha', artist: 'Band A', requester: 'U0ALICE' },
          { title: 'Beta', artist: 'Band A', requester: 'U0ALICE' },
        ],
      }),
      recap({
        ts: '1798001200.000001',
        songs: [{ title: 'Gamma', artist: 'Band B', requester: 'U0BOB' }],
      }),
    ];
    const { tracker, client } = createHarness({
      store,
      replies: async () => ({
        messages: [{ ts: '1798001000.000000', room: { id: 'RHFM2', date_end: endedAt } }, ...recaps],
      }),
    });

    await tracker.reconcileEndedHuddles();
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(store.getHuddle('RHFM2').status, 'ended');
    const data = store.getHuddleFmForHuddle('RHFM2');
    assert.equal(data.totals.sessionCount, 2);
    assert.equal(data.totals.songsPlayed, 3);
    assert.equal(data.requesters[0].userId, 'U0ALICE');
    assert.equal(data.requesters[0].songs, 2);
    assert(client.conversations.replies.mock.callCount() >= 2);
    tracker.stop();
    await store.close();
  });

  it('builds channel-scoped leaderboards and skips opted-out huddles', async () => {
    const store = await createTestStore();
    const base = {
      songsPlayed: 2,
      requestedSongs: 1,
      autoplaySongs: 1,
      listeningSeconds: 600,
      songs: [
        { position: 1, title: 'Song A', artist: 'Artist A', requesterId: 'U0ALICE', autoplay: 0 },
        { position: 2, title: 'Song B', artist: 'Artist B', requesterId: '', autoplay: 1 },
      ],
    };
    store.saveHuddleFmSession({
      huddleId: 'R1',
      channelId: 'Cpublic',
      sessionId: 'R1:1',
      endedAt: 100,
      ...base,
    });
    store.saveHuddleFmSession({
      huddleId: 'R2',
      channelId: 'Cpublic',
      sessionId: 'R2:1',
      endedAt: 200,
      ...base,
      songs: [
        { position: 1, title: 'Song A', artist: 'Artist A', requesterId: 'U0BOB', autoplay: 0 },
        { position: 2, title: 'Song C', artist: 'Artist C', requesterId: '', autoplay: 1 },
      ],
    });
    store.saveHuddleFmSession({
      huddleId: 'R3',
      channelId: 'Cother',
      sessionId: 'R3:1',
      endedAt: 300,
      ...base,
      songs: [{ position: 1, title: 'Song Z', artist: 'Artist Z', requesterId: 'U0ALICE', autoplay: 0 }],
    });
    store.upsertHuddle({ callId: 'R1', channelId: 'Cpublic', startedAt: 1, endedAt: 2, status: 'ended' });
    store.upsertHuddle({ callId: 'R2', channelId: 'Cpublic', startedAt: 1, endedAt: 2, status: 'ended' });
    store.upsertHuddle({ callId: 'R3', channelId: 'Cother', startedAt: 1, endedAt: 2, status: 'ended' });
    store.upsertHuddle({ callId: 'R4', channelId: 'Cpublic', startedAt: 1, endedAt: 2, status: 'opted_out' });
    store.saveHuddleFmSession({
      huddleId: 'R4',
      channelId: 'Cpublic',
      sessionId: 'R4:1',
      endedAt: 400,
      ...base,
      songs: [{ position: 1, title: 'Ignored', artist: 'Artist X', requesterId: 'U0ALICE', autoplay: 0 }],
    });

    const scoped = store.listHuddleFmLeaderboards({ channelIds: ['Cpublic'], limit: 10 });
    assert.equal(scoped.totals.sessions, 2);
    assert.equal(scoped.totals.songsPlayed, 4);
    assert.equal(scoped.totals.requestedSongs, 2);
    assert.deepEqual(
      scoped.requesters.map((row) => [row.userId, row.songs]),
      [
        ['U0ALICE', 1],
        ['U0BOB', 1],
      ],
    );
    assert.equal(scoped.artists.find((row) => row.artist === 'Artist A').songs, 2);
    assert.equal(scoped.songs[0].title, 'Song A');
    assert.equal(scoped.songs[0].plays, 2);
    assert.equal(scoped.topHuddles.length, 2);

    const all = store.listHuddleFmLeaderboards({ limit: 10 });
    assert.equal(all.totals.sessions, 3);
    assert.equal(all.requesters.find((row) => row.userId === 'U0ALICE').songs, 2);
    assert.equal(store.listHuddleFmLeaderboards({ channelIds: [], limit: 10 }).totals.sessions, 0);
    await store.close();
  });

  it('mentions the drawn target in the starting message and can award a HuddleFM target', async () => {
    const store = await createTestStore();
    const now = Math.floor(Date.now() / 1000);
    const others = TARGETS.map((target) => target.id).filter((id) => id !== 'huddlefm-dj');
    store.setDisabledTargetIds(others);
    store.upsertHuddleChannel({ channelId: 'Ctest', name: 'test', isPrivate: false, enabled: true });
    const endedAt = now - 180;
    const { handlers, tracker, client } = createHarness({
      store,
      replies: async () => ({
        messages: [{ ts: '1798000000.000000', room: { id: 'RHFMTARGET', date_end: endedAt } }],
      }),
    });
    const root = '1798000000.000000';
    await handlers.message({
      channel: 'Ctest',
      message: {
        subtype: 'huddle_thread',
        channel: 'Ctest',
        ts: root,
        room: {
          id: 'RHFMTARGET',
          call_family: 'huddle',
          created_by: 'UOWNER',
          date_start: now - 300,
          date_end: 0,
          thread_root_ts: root,
          channels: ['Ctest'],
          participants: ['U0ALICE', 'U0BOB'],
          participant_history: ['U0ALICE', 'U0BOB'],
        },
      },
    });
    const started = client.chat.postMessage.mock.calls
      .map((call) => call.arguments[0].text || '')
      .find((text) => text.includes('Huddle started'));
    assert(started, 'the starting message went out');
    assert(started.includes('HuddleFM DJ'), 'the drawn target label is in the starting message');
    assert(started.includes('Add the most songs to HuddleFM.'), 'and its blurb');
    assert(started.includes('15 bonus points'), 'and the points value');

    tracker.stop();
    await store.close();
  });

  it('awards a HuddleFM target to the person who added the most songs', async () => {
    const store = await createTestStore();
    const now = Math.floor(Date.now() / 1000);
    const endedAt = now - 180;
    const { tracker } = createHarness({
      store,
      replies: async () => ({
        messages: [{ ts: '1798000100.000000', room: { id: 'RHFMAWARD', date_end: endedAt } }],
      }),
    });
    // Let the tracker's startup reconciliation finish against the empty store
    // before seeding the huddle, so the end is processed exactly once here.
    await new Promise((resolve) => setTimeout(resolve, 10));
    store.upsertHuddleChannel({ channelId: 'Ctest', name: 'test', isPrivate: false, enabled: true });
    store.upsertHuddle({
      callId: 'RHFMAWARD',
      channelId: 'Ctest',
      createdBy: 'UOWNER',
      startedAt: now - 300,
      endedAt: null,
      threadRootTs: '1798000100.000000',
      participantHistory: ['U0ALICE', 'U0BOB'],
      lastSeenAt: endedAt,
    });
    store.saveHuddleTarget('RHFMAWARD', {
      targetId: 'huddlefm-dj',
      label: 'HuddleFM DJ',
      blurb: 'Add the most songs to HuddleFM.',
      winners: [],
    });
    store.openHuddleAttendance('RHFMAWARD', 'U0ALICE', now - 300);
    store.closeHuddleAttendance('RHFMAWARD', 'U0ALICE', endedAt);
    store.openHuddleAttendance('RHFMAWARD', 'U0BOB', now - 300);
    store.closeHuddleAttendance('RHFMAWARD', 'U0BOB', endedAt);
    store.upsertHuddleMember({
      callId: 'RHFMAWARD',
      userId: 'U0ALICE',
      firstSeenAt: now - 300,
      lastSeenAt: endedAt,
      isIn: false,
    });
    store.upsertHuddleMember({
      callId: 'RHFMAWARD',
      userId: 'U0BOB',
      firstSeenAt: now - 300,
      lastSeenAt: endedAt,
      isIn: false,
    });
    store.saveHuddleFmSession({
      huddleId: 'RHFMAWARD',
      channelId: 'Ctest',
      sessionId: 'RHFMAWARD:1',
      endedAt: now - 240,
      listeningSeconds: 120,
      songsPlayed: 3,
      requestedSongs: 3,
      autoplaySongs: 0,
      uniqueArtists: 2,
      songs: [
        { position: 1, title: 'One', artist: 'Band A', requesterId: 'U0ALICE', autoplay: 0 },
        { position: 2, title: 'Two', artist: 'Band B', requesterId: 'U0ALICE', autoplay: 0 },
        { position: 3, title: 'Three', artist: 'Band A', requesterId: 'U0BOB', autoplay: 0 },
      ],
    });
    await tracker.reconcileEndedHuddles();
    const target = store.getHuddleTarget('RHFMAWARD');
    assert.equal(target.targetId, 'huddlefm-dj');
    assert.deepEqual(target.winners, ['U0ALICE']);
    const award = store.listHuddleAwards('RHFMAWARD').find((row) => row.userId === 'U0ALICE');
    assert(award);
    assert(award.reasons.some((reason) => reason.kind === 'target' && reason.label === 'HuddleFM DJ'));
    tracker.stop();
    await store.close();
  });

  it('tracks which history huddles have already had a HuddleFM check', async () => {
    const store = await createTestStore();
    const now = Math.floor(Date.now() / 1000);
    store.upsertHuddle({
      callId: 'Rold',
      channelId: 'Ctest',
      startedAt: now - 3600,
      endedAt: now - 1800,
      threadRootTs: '1.1',
      status: 'ended',
    });
    store.upsertHuddle({
      callId: 'Rlive',
      channelId: 'Ctest',
      startedAt: now - 300,
      endedAt: null,
      threadRootTs: '2.2',
      status: 'active',
    });
    assert.deepEqual(
      store
        .listHuddlesMissingHuddleFm()
        .map((row) => row.call_id)
        .sort(),
      ['Rlive', 'Rold'],
      'active huddles are checked too so recaps missed during a deploy are not lost',
    );
    store.markHuddleFmSynced('Rold', 0);
    store.markHuddleFmSynced('Rlive', 0);
    assert.deepEqual(store.listHuddlesMissingHuddleFm(), []);
    await store.close();
  });
});
