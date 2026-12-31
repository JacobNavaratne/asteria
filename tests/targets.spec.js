import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { createStore } from '../src/database/store.js';
import {
  buildTargetMetrics,
  drawTargetShortlist,
  evaluateTarget,
  liveTarget,
  resolveTarget,
  TARGET_ROTATION_SECONDS,
  TARGET_SHORTLIST_MAX,
  TARGET_SHORTLIST_MIN,
  TARGETS,
} from '../src/huddles/targets.js';

let createdPaths = [];

afterEach(() => {
  for (const databasePath of createdPaths) {
    fs.rmSync(path.dirname(databasePath), { recursive: true, force: true });
  }
  createdPaths = [];
});

describe('Huddle targets', () => {
  it('draws a stable shortlist per huddle id', () => {
    const first = drawTargetShortlist('Rabc123');
    const second = drawTargetShortlist('Rabc123');
    assert.deepEqual(
      first.map((target) => target.id),
      second.map((target) => target.id),
      'the same huddle always plays the same shortlist',
    );
    assert(first.length >= TARGET_SHORTLIST_MIN && first.length <= TARGET_SHORTLIST_MAX);
    assert.equal(new Set(first.map((target) => target.id)).size, first.length, 'no target is drawn twice');
    assert(first.length <= TARGETS.length);
    assert.notDeepEqual(
      drawTargetShortlist('Rabc123').map((target) => target.id),
      drawTargetShortlist('Rxyz789').map((target) => target.id),
      'different huddles get different orders',
    );
  });

  it('rotates the live target every two hours from the start', () => {
    const shortlist = drawTargetShortlist('Rrotation');
    const startedAt = 1_000_000;
    const first = liveTarget({ startedAt, now: startedAt + 5, shortlist });
    assert.equal(first.index, 0);
    assert.equal(first.target.id, shortlist[0].id);
    assert.equal(first.unlocksAt, startedAt + TARGET_ROTATION_SECONDS);

    const second = liveTarget({ startedAt, now: startedAt + TARGET_ROTATION_SECONDS + 5, shortlist });
    assert.equal(second.index, 1);
    assert.equal(second.target.id, shortlist[1].id);
    assert.equal(second.next.id, shortlist[2].id);

    const wrapped = liveTarget({
      startedAt,
      now: startedAt + shortlist.length * TARGET_ROTATION_SECONDS + 1,
      shortlist,
    });
    assert.equal(wrapped.index, 0, 'the shortlist wraps around after the last target');
  });

  it('evaluates metric winners, ties and minimum thresholds', () => {
    const metrics = new Map([
      ['U1', { messages: 3, reactions: 5 }],
      ['U2', { messages: 7, reactions: 5 }],
      ['U3', { messages: 1, reactions: 0 }],
    ]);
    const mostMessages = evaluateTarget({ metric: 'messages', direction: 'max', minValue: 1 }, metrics);
    assert.deepEqual(mostMessages, { winners: ['U2'], value: 7 });

    const mostReactions = evaluateTarget({ metric: 'reactions', direction: 'max', minValue: 1 }, metrics);
    assert.deepEqual(mostReactions.winners.sort(), ['U1', 'U2'], 'ties share the target');
    assert.equal(mostReactions.value, 5);

    const quietest = evaluateTarget({ metric: 'messages', direction: 'min', minValue: 2 }, metrics);
    assert.deepEqual(quietest, { winners: ['U1'], value: 3 }, 'below-threshold values are ignored');
  });

  it('builds metrics from attendance, roster, messages and history', () => {
    const metrics = buildTargetMetrics({
      huddle: { started_at: 1000, ended_at: 1600 },
      attendance: {
        participants: [
          { userId: 'U1', seconds: 600, intervals: [{ from: 1000, to: 1600 }] },
          { userId: 'U2', seconds: 200, intervals: [{ from: 1400, to: 1600 }] },
        ],
      },
      members: [{ user_id: 'U3', first_seen_at: 1000, last_seen_at: 1300, is_in: false }],
      messageStats: {
        byUser: {
          U1: {
            messages: 4,
            characters: 200,
            reactions: 3,
            longestMessage: 80,
            shortestMessage: 10,
            firstAt: 1010,
            lastAt: 1500,
          },
          U2: {
            messages: 1,
            characters: 12,
            reactions: 0,
            longestMessage: 12,
            shortestMessage: 12,
            firstAt: 1450,
            lastAt: 1450,
          },
        },
      },
      context: { U1: { huddles24h: 2, channels24h: 1, huddles7d: 4, daysSinceLast: 0, firstEver: false } },
    });

    assert.equal(metrics.get('U1').messages, 4);
    assert.equal(metrics.get('U1').reactions, 3);
    assert.equal(metrics.get('U1').huddles24h, 2);
    assert.equal(metrics.get('U1').firstMessageAt, 1010);
    assert.equal(metrics.get('U2').messagesPerMinute, 0, 'fewer than three messages is not a typing rate');
    assert.equal(metrics.get('U3').staySeconds, 300, 'roster span fills in when no intervals exist');
  });

  it('builds HuddleFM target metrics and includes the new targets in the pool', () => {
    const ids = TARGETS.map((target) => target.id);
    assert(ids.includes('huddlefm-dj'));
    assert(ids.includes('huddlefm-variety'));
    assert(ids.includes('huddlefm-host'));

    const metrics = buildTargetMetrics({
      huddle: { started_at: 1000, ended_at: 1600 },
      attendance: {
        participants: [
          { userId: 'U1', seconds: 600, intervals: [{ from: 1000, to: 1600 }] },
          { userId: 'U2', seconds: 500, intervals: [{ from: 1100, to: 1600 }] },
        ],
      },
      huddlefm: {
        requesters: [
          { userId: 'U1', songs: 3, artists: 2 },
          { userId: 'U2', songs: 1, artists: 1 },
        ],
        hosts: [{ hostUserId: 'U2', sessions: 2 }],
      },
    });
    assert.equal(metrics.get('U1').fmSongsAdded, 3);
    assert.equal(metrics.get('U1').fmUniqueArtistsAdded, 2);
    assert.equal(metrics.get('U2').fmSessionsHosted, 2);
    assert.deepEqual(evaluateTarget({ metric: 'fmSongsAdded', direction: 'max', minValue: 1 }, metrics).winners, [
      'U1',
    ]);
    assert.deepEqual(
      evaluateTarget({ metric: 'fmUniqueArtistsAdded', direction: 'max', minValue: 2 }, metrics).winners,
      ['U1'],
    );
    assert.deepEqual(evaluateTarget({ metric: 'fmSessionsHosted', direction: 'max', minValue: 1 }, metrics).winners, [
      'U2',
    ]);
  });

  it('resolves the live target first and falls back to one somebody hit', () => {
    const shortlist = [
      { id: 'a', label: 'A', metric: 'messages', direction: 'max', minValue: 1 },
      { id: 'b', label: 'B', metric: 'reactions', direction: 'max', minValue: 1 },
      { id: 'c', label: 'C', metric: 'messages', direction: 'min', minValue: 1 },
    ];
    const metrics = new Map([
      ['U1', { messages: 2, reactions: 4 }],
      ['U2', { messages: 5, reactions: 0 }],
    ]);
    // No time has passed, so target "a" (most messages) is live and U2 wins it.
    const live = resolveTarget({
      huddle: { call_id: 'R1', started_at: 1000 },
      metrics,
      now: 1000,
      shortlist,
    });
    assert.equal(live.target.id, 'a');
    assert.deepEqual(live.winners, ['U2']);
    assert.equal(live.fellBack, false);

    // With nobody having sent a message the live target cannot be won, so the
    // next target somebody did hit pays instead.
    const quiet = new Map([['U1', { messages: 0, reactions: 4 }]]);
    const fallback = resolveTarget({
      huddle: { call_id: 'R1', started_at: 1000 },
      metrics: quiet,
      now: 1000,
      shortlist,
    });
    assert.equal(fallback.target.id, 'b');
    assert.deepEqual(fallback.winners, ['U1']);
    assert.equal(fallback.fellBack, true);
  });

  it('stores and reads a huddle target', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-targets-'));
    const databasePath = path.join(tempDir, 'orbit.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);

    assert.equal(store.getHuddleTarget('Rnone'), null);
    store.saveHuddleTarget('Rh1', {
      targetId: 'chattiest',
      label: 'Chattiest',
      blurb: 'Send the most messages.',
      winners: ['U1', 'U2'],
      value: 7,
      fellBack: true,
    });
    const saved = store.getHuddleTarget('Rh1');
    assert.equal(saved.targetId, 'chattiest');
    assert.equal(saved.label, 'Chattiest');
    assert.deepEqual(saved.winners, ['U1', 'U2']);
    assert.equal(saved.value, 7);
    assert.equal(saved.fellBack, true);

    store.saveHuddleTarget('Rh1', { targetId: 'quietest', label: 'Quietest', winners: [] });
    const replaced = store.getHuddleTarget('Rh1');
    assert.equal(replaced.targetId, 'quietest');
    assert.deepEqual(replaced.winners, []);
    store.close();
  });
});
