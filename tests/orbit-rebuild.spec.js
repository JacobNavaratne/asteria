import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it, mock } from 'node:test';
import { resolvePermissions } from '../src/dashboard/permissions.js';
import { createDashboardServer } from '../src/dashboard/server.js';
import { createStore } from '../src/database/store.js';
import { pickRandomTarget, TARGETS } from '../src/huddles/targets.js';
import { createHuddleTracker } from '../src/huddles/tracker.js';

let tempDirs = [];
afterEach(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
  tempDirs = [];
});

async function createHarness(seed) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-rebuild-'));
  tempDirs.push(dir);
  const store = await createStore(path.join(dir, 'orbit.sqlite'), { ownerId: 'UOWNER' });
  const cachet = {
    list: async (ids) =>
      Object.fromEntries(
        (ids || []).map((id) => [
          id,
          {
            displayName: id === 'UBOT' ? 'HuddleFM [bot]' : `Name ${id}`,
            realName: `Real ${id}`,
            pronouns: id === 'UOWNER' ? 'he/him' : '',
            imageUrl: `https://cachet.test/${id}.png`,
          },
        ]),
      ),
    fetchProfile: async (id) => ({
      slackUserId: id,
      displayName: id === 'UBOT' ? 'HuddleFM [bot]' : `Name ${id}`,
      realName: `Real ${id}`,
      pronouns: '',
      imageUrl: `https://cachet.test/${id}.png`,
    }),
    avatarUrl: (id) => `https://cachet.test/${id}/r`,
    profileUrl: (id) => `https://cachet.test/${id}`,
    clear() {},
  };
  const client = {
    conversations: {
      open: mock.fn(async ({ users }) => ({ channel: { id: `D${users}` } })),
      join: mock.fn(async () => ({ ok: true })),
      invite: mock.fn(async () => ({ ok: true })),
      members: mock.fn(async () => ({ members: [] })),
      info: mock.fn(async ({ channel }) => ({
        channel: { id: channel, name: 'orbiting', num_members: 5, is_private: false },
      })),
    },
    users: { info: mock.fn(async ({ user }) => ({ user: { id: user, name: user.toLowerCase() } })) },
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
  if (seed?.seedStore) seed.seedStore(store);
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

const get = (harness, route, cookie) =>
  fetch(`${harness.base}${route}`, { headers: cookie ? { cookie } : {}, redirect: 'manual' });
const post = (harness, route, body, cookie) =>
  fetch(`${harness.base}${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body || {}),
  });

describe('settings, themes and public profiles', () => {
  it('uses gruvbox first, catboy last, and persists the theme on the account', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
      },
    });
    try {
      const cookie = harness.cookieFor('UOWNER');
      const page = await get(harness, '/settings', cookie);
      assert.equal(page.status, 200);
      const html = await page.text();
      assert(html.includes('data-theme-choice="gruvbox"'));
      assert(html.includes('data-theme-choice="catboy"'));
      assert(
        html.indexOf('data-theme-choice="gruvbox"') < html.indexOf('data-theme-choice="catboy"'),
        'Catboy is last',
      );
      assert(html.includes('id="settings-username"'));
      assert(html.includes('id="settings-profile-public"'));

      const initial = await (await get(harness, '/api/me/settings', cookie)).json();
      assert.equal(initial.theme, 'gruvbox');

      const saved = await post(harness, '/api/me/settings', { theme: 'catboy' }, cookie);
      assert.equal(saved.status, 200);
      const themed = await (await get(harness, '/settings', cookie)).text();
      assert.match(themed, /data-theme="catboy"/);
      assert.match(themed, /\/assets\/catboy-button\.mp3/, 'catboy clicks play the cat sound');
      assert.match(themed, /addEventListener\('click'/, 'a click listener handles the sound');
      assert.equal((await post(harness, '/api/me/settings', { theme: 'light' }, cookie)).status, 400);
    } finally {
      await harness.stop();
    }
  });

  it('publishes a profile only when the user opts in and claims a username', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({ channelId: 'Cpub', name: 'lounge', isPrivate: false, ownerIds: ['U1'] });
        store.upsertHuddleChannel({ channelId: 'Cpriv', name: 'secret-plans', isPrivate: true, ownerIds: ['U2'] });
        const now = 1800000000;
        store.upsertHuddle({
          callId: 'R1',
          channelId: 'Cpub',
          createdBy: 'U1',
          startedAt: now - 3600,
          endedAt: now - 1800,
          status: 'ended',
        });
        store.upsertHuddle({
          callId: 'R2',
          channelId: 'Cpriv',
          createdBy: 'U2',
          startedAt: now - 3600,
          endedAt: now - 1800,
          status: 'ended',
        });
        store.upsertHuddleMember({ callId: 'R1', userId: 'U1', firstSeenAt: now - 3600, lastSeenAt: now - 1800 });
        store.upsertHuddleMember({ callId: 'R2', userId: 'U1', firstSeenAt: now - 3600, lastSeenAt: now - 1800 });
        store.awardHuddlePoints('U1', 42, 'Cpub');
        store.awardHuddlePoints('U1', 9, 'Cpriv');
      },
    });
    try {
      const cookie = harness.cookieFor('U1');
      const before = await get(harness, '/@u1name');
      assert.equal(before.status, 404, 'no profile before opting in');

      const saved = await post(harness, '/api/me/settings', { username: 'u1name', profilePublic: true }, cookie);
      assert.equal(saved.status, 200);
      const data = await saved.json();
      assert.equal(data.username, 'u1name');
      assert.equal(data.profilePublic, true);

      const profile = await get(harness, '/@u1name');
      assert.equal(profile.status, 200);
      const html = await profile.text();
      assert(html.includes('Name U1'));
      assert(html.includes('lounge'));
      assert(!html.includes('secret-plans'), 'private channels stay out of public profile breakdown');

      const other = harness.cookieFor('U2');
      const taken = await post(harness, '/api/me/settings', { username: 'u1name', profilePublic: false }, other);
      assert.equal(taken.status, 409);

      const bad = await post(harness, '/api/me/settings', { username: 'no spaces', profilePublic: true }, cookie);
      assert.equal(bad.status, 400);

      // Hiding it again makes the page vanish.
      await post(harness, '/api/me/settings', { profilePublic: false }, cookie);
      assert.equal((await get(harness, '/@u1name')).status, 404);
    } finally {
      await harness.stop();
    }
  });
});

describe('users admin, moderation and access', () => {
  it('lists everyone with points via Cachet, and exposes detail stats', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({ channelId: 'Cpub', name: 'lounge', isPrivate: false, ownerIds: ['UOWNER'] });
        const now = 1800000000;
        store.upsertHuddle({
          callId: 'R1',
          channelId: 'Cpub',
          createdBy: 'U1',
          startedAt: now - 3600,
          endedAt: now - 1800,
          status: 'ended',
        });
        store.upsertHuddleMember({ callId: 'R1', userId: 'U1', firstSeenAt: now - 3600, lastSeenAt: now - 1800 });
        store.openHuddleAttendance('R1', 'U1', now - 3600);
        store.closeHuddleAttendance('R1', 'U1', now - 1800);
        store.awardHuddlePoints('U1', 30, 'Cpub');
        store.awardHuddlePoints('U2', 12, 'Cpub');
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const res = await get(harness, '/api/admin/users', owner);
      assert.equal(res.status, 200);
      const data = await res.json();
      const u1 = data.users.find((u) => u.id === 'U1');
      assert(u1, 'someone with points but no dashboard login is still listed');
      assert.equal(u1.name, 'Name U1', 'Cachet supplies the profile');
      assert.equal(u1.points, 30);
      assert(data.users.some((u) => u.id === 'U2' && u.points === 12));
      assert(data.counts.scored >= 2);

      const detail = await (await get(harness, '/api/admin/users/U1', owner)).json();
      assert.equal(detail.points, 30);
      assert.equal(detail.huddleCount, 1);
      assert.equal(detail.totalSeconds, 1800);
      assert.equal(detail.name, 'Name U1');
      assert.equal(detail.channels[0].channelName, 'lounge');
    } finally {
      await harness.stop();
    }
  });

  it('lets the owner ban and mark user bots, and those users cannot sign in or count', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({ channelId: 'Cpub', name: 'lounge', isPrivate: false, ownerIds: ['UOWNER'] });
        store.setLeaderboardTotals('UUSER0002', 20, 'Cpub');
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const ban = await post(harness, '/api/admin/users/UUSER0002', { banned: true }, owner);
      assert.equal(ban.status, 200);
      assert.equal((await ban.json()).user.banned, true);
      assert.throws(() => harness.server.auth.issueMagicLink('UUSER0002', 'https://orbit.test'), /cannot sign in/i);

      const user = harness.cookieFor('UUSER0003');
      const bot = await post(harness, '/api/admin/users/UUSER0003', { isBot: true }, user);
      assert.equal(bot.status, 403, 'a normal user cannot change flags');

      const botRes = await post(harness, '/api/admin/users/UUSER0003', { isBot: true }, owner);
      assert.equal(botRes.status, 200);
      assert.equal((await botRes.json()).user.isBot, true);
      assert.equal(harness.store.isDashboardUserBlocked('UUSER0003'), true);
      const publicBoard = await (await get(harness, '/api/public')).json();
      assert(!publicBoard.leaderboard.some((row) => row.name === 'Name UUSER0002'));
      assert(!publicBoard.leaderboard.some((row) => row.name === 'Name UUSER0003'));

      const cannotBanOwner = await post(harness, '/api/admin/users/UOWNER', { banned: true }, owner);
      assert.equal(cannotBanOwner.status, 400);
    } finally {
      await harness.stop();
    }
  });
});

describe('targets, triggers, feedback and channel ban', () => {
  it('lets the super admin switch targets off and picks a random enabled target', () => {
    const picked = pickRandomTarget({ disabledTargetIds: ['first-in'], random: () => 0.99 });
    assert.notEqual(picked.id, 'first-in');
    assert(TARGETS.some((target) => target.id === 'no-messages'));
    assert(TARGETS.some((target) => target.id === 'longest-time'));
    assert(TARGETS.some((target) => target.id === 'most-reacted-message'));
  });

  it('stores target choices from the admin endpoint', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const list = await (await get(harness, '/api/admin/targets', owner)).json();
      assert(
        list.targets.every((target) => target.enabled),
        'all targets start enabled',
      );
      const res = await post(
        harness,
        '/api/admin/targets',
        { disabledTargetIds: ['first-in', 'shortest-message'] },
        owner,
      );
      assert.equal(res.status, 200);
      assert.deepEqual(harness.store.getDisabledTargetIds().sort(), ['first-in', 'shortest-message']);
      const after = await (await get(harness, '/api/admin/targets', owner)).json();
      assert.equal(after.targets.find((t) => t.id === 'first-in').enabled, false);
      assert.equal(after.targets.find((t) => t.id === 'chattiest').enabled, true);
    } finally {
      await harness.stop();
    }
  });

  it('creates, lists and deletes configurable triggers', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const created = await post(
        harness,
        '/api/admin/triggers',
        {
          name: 'hello',
          triggerWords: ['hi orbit'],
          scope: 'threads',
          matchMode: 'contains',
          responseChoices: ['hey {{ user.slack }}', 'hello {{ user.slack }}'],
          enabled: true,
        },
        owner,
      );
      assert.equal(created.status, 200);
      const trigger = (await created.json()).trigger;
      assert.equal(trigger.name, 'hello');
      assert.deepEqual(trigger.trigger_words, ['hi orbit']);
      assert.equal(trigger.scope, 'threads');
      assert.equal((await get(harness, '/api/admin/triggers', owner)).status, 200);
      harness.store.recordBotTriggerUse(trigger.id);
      const listed = await (await get(harness, '/api/admin/triggers', owner)).json();
      assert.equal(listed.triggers.find((t) => t.id === trigger.id).uses, 1, 'usage counts are tracked');

      const deleted = await fetch(`${harness.base}/api/admin/triggers/${trigger.id}`, {
        method: 'DELETE',
        headers: { cookie: owner },
      });
      assert.equal(deleted.status, 200);
      assert.equal((await (await get(harness, '/api/admin/triggers', owner)).json()).triggers.length, 0);
    } finally {
      await harness.stop();
    }
  });

  it('lets signed in people send feedback and the owner manage it', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
      },
    });
    try {
      const user = harness.cookieFor('UUSER001');
      const owner = harness.cookieFor('UOWNER');
      assert.equal((await post(harness, '/api/feedback', { body: 'hi' }, null)).status, 401);
      const send = await post(harness, '/api/feedback', { body: 'the board is great', page: 'dashboard' }, user);
      assert.equal(send.status, 200);
      const mine = await (await get(harness, '/api/feedback', user)).json();
      assert.equal(mine.feedback.length, 1);
      assert.equal((await get(harness, '/api/admin/feedback', user)).status, 403);

      const adminList = await (await get(harness, '/api/admin/feedback', owner)).json();
      assert.equal(adminList.feedback.length, 1);
      const id = adminList.feedback[0].id;
      const resolved = await post(
        harness,
        `/api/admin/feedback/${id}`,
        { status: 'resolved', adminReply: 'thanks' },
        owner,
      );
      assert.equal(resolved.status, 200);
      const resolvedBody = await resolved.json();
      assert.equal(resolvedBody.feedback.status, 'resolved');
      assert.equal(resolvedBody.feedback.admin_reply, 'thanks');
    } finally {
      await harness.stop();
    }
  });

  it('bans a channel from using the bot', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({ channelId: 'Cpub', name: 'lounge', ownerIds: ['UOWNER'], isPrivate: false });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const res = await post(harness, '/api/huddles/config', { channelId: 'Cpub', bot_banned: 1 }, owner);
      assert.equal(res.status, 200);
      const config = await (await get(harness, '/api/huddles/config', owner)).json();
      assert.equal(config.channels[0].bot_banned, true);
      assert.equal(harness.store.getHuddleChannel('Cpub').bot_banned, 1);
    } finally {
      await harness.stop();
    }
  });
});

describe('public board pagination and recaps removal', () => {
  it('cuts the public leaderboard at ten per page and links public profiles', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({ channelId: 'Cpub', name: 'lounge', isPrivate: false, ownerIds: ['UOWNER'] });
        for (let i = 1; i <= 12; i += 1) {
          const id = `U${String(i).padStart(8, '0')}`;
          store.awardHuddlePoints(id, 100 - i, 'Cpub');
        }
        store.setDashboardUsername('U00000001', 'winner');
        store.setDashboardProfilePublic('U00000001', true);
      },
    });
    try {
      const first = await (await get(harness, '/api/public?page=1&limit=10')).json();
      assert.equal(first.leaderboard.length, 10);
      assert.equal(first.pagination.totalPages, 2);
      assert.equal(first.pagination.totalPeople, 12);
      assert.equal(first.leaderboard[0].rank, 1);
      assert.equal(first.leaderboard[0].points, 99);
      assert.equal(first.leaderboard[0].profilePath, '/@winner');
      assert.equal(first.leaderboard[1].profilePath, '');
      const second = await (await get(harness, '/api/public?page=2&limit=10')).json();
      assert.equal(second.leaderboard.length, 2);
      assert.equal(second.leaderboard[0].rank, 11);
    } finally {
      await harness.stop();
    }
  });

  it('has no recaps routes or pages left', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({ channelId: 'Cpub', name: 'lounge', isPrivate: false, ownerIds: ['UOWNER'] });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      assert.equal((await get(harness, '/recaps', owner)).status, 404);
      assert.equal((await get(harness, '/lounge/recaps', owner)).status, 404);
      assert.equal((await get(harness, '/api/recaps', owner)).status, 404);
      const app = await (await get(harness, '/dashboard', owner)).text();
      assert(!app.includes('>Recaps<'));
    } finally {
      await harness.stop();
    }
  });
});

describe('bot triggers and target choice in the tracker', () => {
  function trackerHarness(store, client, botChannelIds = ['Cpub']) {
    const handlers = {};
    const app = {
      event: (name, handler) => {
        handlers[`event:${name}`] = handler;
      },
      message: (handler) => {
        handlers.message = handler;
      },
      action: (id, handler) => {
        handlers[`action:${id}`] = handler;
      },
      error: mock.fn(),
    };
    const tracker = createHuddleTracker({
      app,
      store,
      client,
      logger: { error: mock.fn(), info: mock.fn(), warn: mock.fn() },
      ownerId: 'UOWNER',
      botChannels: { list: mock.fn(async () => botChannelIds) },
      baseUrl: 'https://orbit.test',
    });
    return { handlers, tracker };
  }

  it('fires a configurable trigger, replaces the user mention and counts uses', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({
          channelId: 'Cpub',
          name: 'lounge',
          ownerIds: ['UOWNER'],
          isPrivate: false,
          autoReplies: true,
        });
        store.saveBotTrigger({
          name: 'hello',
          triggerWords: ['hello orbit'],
          scope: 'anywhere',
          responseChoices: ['hi {{ user.slack }}!'],
          enabled: true,
        });
      },
    });
    try {
      const client = {
        auth: { test: mock.fn(async () => ({ user_id: 'UBOT' })) },
        users: { info: mock.fn(async ({ user }) => ({ user: { id: user, profile: { display_name: user } } })) },
        chat: { postMessage: mock.fn(async () => ({ ts: '9.9' })), postEphemeral: mock.fn(async () => ({})) },
        conversations: {
          open: mock.fn(async () => ({ channel: { id: 'D1' } })),
          replies: mock.fn(async () => ({ messages: [] })),
        },
      };
      const { handlers, tracker } = trackerHarness(harness.store, client);
      await handlers.message({
        message: { channel: 'Cpub', user: 'U1', text: 'well hello orbit there', ts: '100.1' },
      });
      const posted = client.chat.postMessage.mock.calls.at(-1).arguments[0];
      assert.equal(posted.channel, 'Cpub');
      assert.equal(posted.text, 'hi <@U1>!');
      assert.equal(harness.store.listBotTriggers()[0].uses, 1);
      tracker.stop();
    } finally {
      await harness.stop();
    }
  });

  it('does not fire triggers in a channel that banned the bot', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({
          channelId: 'Cpub',
          name: 'lounge',
          ownerIds: ['UOWNER'],
          isPrivate: false,
          autoReplies: true,
        });
        store.setHuddleChannelFlag('Cpub', 'bot_banned', 1);
        store.saveBotTrigger({
          name: 'hello',
          triggerWords: ['hello orbit'],
          scope: 'anywhere',
          responseChoices: ['nope'],
          enabled: true,
        });
      },
    });
    try {
      const client = {
        auth: { test: mock.fn(async () => ({ user_id: 'UBOT' })) },
        users: { info: mock.fn(async ({ user }) => ({ user: { id: user, profile: { display_name: user } } })) },
        chat: { postMessage: mock.fn(async () => ({ ts: '9.9' })), postEphemeral: mock.fn(async () => ({})) },
        conversations: {
          open: mock.fn(async () => ({ channel: { id: 'D1' } })),
          replies: mock.fn(async () => ({ messages: [] })),
        },
      };
      const { handlers, tracker } = trackerHarness(harness.store, client);
      await handlers.message({ message: { channel: 'Cpub', user: 'U1', text: 'hello orbit', ts: '100.1' } });
      assert.equal(client.chat.postMessage.mock.callCount(), 0);
      tracker.stop();
    } finally {
      await harness.stop();
    }
  });

  it('stays quiet in a channel where a manager switched trigger words off', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({
          channelId: 'Cpub',
          name: 'lounge',
          ownerIds: ['UOWNER'],
          isPrivate: false,
          autoReplies: true,
        });
        store.setHuddleChannelFlag('Cpub', 'triggers_enabled', 0);
        store.saveBotTrigger({
          name: 'hello',
          triggerWords: ['hello orbit'],
          scope: 'anywhere',
          responseChoices: ['nope'],
          enabled: true,
        });
      },
    });
    try {
      const client = {
        auth: { test: mock.fn(async () => ({ user_id: 'UBOT' })) },
        users: { info: mock.fn(async ({ user }) => ({ user: { id: user, profile: { display_name: user } } })) },
        chat: { postMessage: mock.fn(async () => ({ ts: '9.9' })), postEphemeral: mock.fn(async () => ({})) },
        conversations: {
          open: mock.fn(async () => ({ channel: { id: 'D1' } })),
          replies: mock.fn(async () => ({ messages: [] })),
        },
      };
      const { handlers, tracker } = trackerHarness(harness.store, client);
      await handlers.message({ message: { channel: 'Cpub', user: 'U1', text: 'hello orbit', ts: '100.1' } });
      assert.equal(client.chat.postMessage.mock.callCount(), 0, 'the master switch silences the channel');
      tracker.stop();
    } finally {
      await harness.stop();
    }
  });

  it('honours the per-channel advanced menu one trigger at a time', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({
          channelId: 'Cpub',
          name: 'lounge',
          ownerIds: ['UOWNER'],
          isPrivate: false,
          autoReplies: true,
        });
        const hello = store.saveBotTrigger({
          name: 'hello',
          triggerWords: ['hello orbit'],
          scope: 'anywhere',
          responseChoices: ['hi'],
          enabled: true,
        });
        store.saveBotTrigger({
          name: 'bye',
          triggerWords: ['bye orbit'],
          scope: 'anywhere',
          responseChoices: ['bye'],
          enabled: true,
        });
        // The manager unticked "hello" for this channel only.
        store.setChannelTriggerOverrides('Cpub', [{ triggerId: hello.id, enabled: false }]);
      },
    });
    try {
      const client = {
        auth: { test: mock.fn(async () => ({ user_id: 'UBOT' })) },
        users: { info: mock.fn(async ({ user }) => ({ user: { id: user, profile: { display_name: user } } })) },
        chat: { postMessage: mock.fn(async () => ({ ts: '9.9' })), postEphemeral: mock.fn(async () => ({})) },
        conversations: {
          open: mock.fn(async () => ({ channel: { id: 'D1' } })),
          replies: mock.fn(async () => ({ messages: [] })),
        },
      };
      const { handlers, tracker } = trackerHarness(harness.store, client);

      await handlers.message({ message: { channel: 'Cpub', user: 'U1', text: 'hello orbit', ts: '100.1' } });
      assert.equal(client.chat.postMessage.mock.callCount(), 0, 'the unticked trigger stays silent');

      await handlers.message({ message: { channel: 'Cpub', user: 'U1', text: 'bye orbit', ts: '100.2' } });
      assert.equal(client.chat.postMessage.mock.callCount(), 1, 'every other trigger still answers');
      assert.equal(client.chat.postMessage.mock.calls.at(-1).arguments[0].text, 'bye');
      tracker.stop();
    } finally {
      await harness.stop();
    }
  });

  it('picks and stores a target when a huddle starts, respecting disabled targets', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({ channelId: 'Cpub', name: 'lounge', ownerIds: ['UOWNER'], isPrivate: false });
        const disabled = TARGETS.map((target) => target.id).filter((id) => id !== 'longest-message');
        store.setDisabledTargetIds(disabled);
      },
    });
    try {
      const client = {
        auth: { test: mock.fn(async () => ({ user_id: 'UBOT' })) },
        users: { info: mock.fn(async ({ user }) => ({ user: { id: user, profile: { display_name: user } } })) },
        chat: { postMessage: mock.fn(async () => ({ ts: '9.9' })) },
        conversations: {
          open: mock.fn(async () => ({ channel: { id: 'D1' } })),
          replies: mock.fn(async () => ({ messages: [] })),
        },
      };
      const { handlers, tracker } = trackerHarness(harness.store, client);
      await handlers.message({
        message: {
          subtype: 'huddle_thread',
          channel: 'Cpub',
          ts: '172000.100000',
          room: {
            id: 'RTARGET1',
            call_family: 'huddle',
            created_by: 'UOWNER',
            date_start: 172000,
            date_end: 0,
            thread_root_ts: '172000.000000',
            channels: ['Cpub'],
            participants: ['UOWNER'],
            participant_history: ['UOWNER'],
          },
        },
      });
      const target = harness.store.getHuddleTarget('RTARGET1');
      assert.equal(target.targetId, 'longest-message');
      tracker.stop();
    } finally {
      await harness.stop();
    }
  });
});

describe('manual points and admin huddle timeline', () => {
  it('lets an admin add manual points with a reason and counts them on the board', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({ channelId: 'Cpub', name: 'lounge', isPrivate: false, ownerIds: ['UOWNER'] });
        store.setLeaderboardTotals('UUSER0001', 10, 'Cpub');
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const member = harness.cookieFor('UMEMBER01');
      const refused = { userId: 'UUSER0001', points: 5, reason: 'helped test' };
      assert.equal((await post(harness, '/api/admin/points', refused, member)).status, 403);

      const missing = await post(harness, '/api/admin/points', { userId: 'UUSER0001', points: 5 }, owner);
      assert.equal(missing.status, 400, 'a reason is required');
      const added = await post(
        harness,
        '/api/admin/points',
        { userId: 'UUSER0001', points: 7, reason: 'great huddle host' },
        owner,
      );
      assert.equal(added.status, 200);
      const detail = await (await get(harness, '/api/admin/users/UUSER0001', owner)).json();
      assert.equal(detail.points, 17);
      assert.equal(detail.manualPoints.length, 1);
      assert.equal(detail.manualPoints[0].reason, 'great huddle host');
      const board = await (await get(harness, '/api/public')).json();
      const row = board.leaderboard.find((entry) => entry.name === 'Name UUSER0001');
      assert.equal(row.points, 17, 'manual points count on the scoped public leaderboard');
    } finally {
      await harness.stop();
    }
  });

  it('renders the timeline with Cachet names and avatars, no raw Slack ids, plus manual points UI', async () => {
    const CALL = 'R0ADMIN9999';
    const harness = await createHarness({
      botChannelIds: ['C1'],
      seedStore(store) {
        const now = Math.floor(Date.now() / 1000);
        store.updateSettings({ personal_channel_owner_id: 'UOWNER', timezone: 'UTC' });
        store.upsertHuddleChannel({ channelId: 'C1', name: 'lounge', ownerIds: ['UOWNER'], isPrivate: false });
        store.setDashboardUsername('UUSER0001', 'winner');
        store.upsertHuddle({
          callId: CALL,
          channelId: 'C1',
          createdBy: 'UUSER0001',
          startedAt: now - 600,
          endedAt: now - 60,
          status: 'ended',
        });
        store.openHuddleAttendance(CALL, 'UUSER0001', now - 600);
        store.closeHuddleAttendance(CALL, 'UUSER0001', now - 400);
        store.saveHuddleAwards(
          CALL,
          'C1',
          new Map([
            ['UUSER0001', { points: 12, reasons: [{ label: '10m in the call', kind: 'minutes', points: 10 }] }],
          ]),
        );
        store.recordTriggerLog({ userId: 'UUSER0001', action: 'huddle_join_observed', detail: CALL, channelId: 'C1' });
        store.recordTriggerLog({ userId: 'UUSER0001', action: 'huddle_track_again', detail: CALL, channelId: 'C1' });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const detail = await get(harness, `/admin/huddles/${CALL}`, owner);
      assert.equal(detail.status, 200);
      const html = await detail.text();
      assert(html.includes('Name UUSER0001'), 'Cachet display name is shown');
      assert(html.includes('@winner'), 'username is shown');
      assert(html.includes('https://cachet.test/UUSER0001.png'), 'pfp is shown');
      assert(html.includes('checked online'));
      assert(html.includes('approved'));
      assert(html.includes('joined'));
      assert(html.includes('left'));
      assert(html.includes('Add points manually'));
      assert(html.includes('id="manual-points-form"'));
      assert(!html.match(/>UUSER0001</), 'the raw Slack id is not the visible label');
    } finally {
      await harness.stop();
    }
  });

  it('never falls back to a raw channel id in the huddle filters', async () => {
    const harness = await createHarness({
      botChannelIds: ['C1'],
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({ channelId: 'C1', name: 'lounge', ownerIds: ['UOWNER'], isPrivate: false });
        store.upsertHuddle({
          callId: 'R1',
          channelId: 'C1',
          startedAt: 1800000000,
          endedAt: 1800000100,
          status: 'ended',
        });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const data = await (await get(harness, '/api/huddles?limit=5', owner)).json();
      assert.equal(data.channels[0].name, 'lounge');
      assert.equal(data.huddles[0].channelName, 'lounge');
      const page = await (await get(harness, '/admin/huddles', owner)).text();
      assert(page.includes('#lounge'));
      assert(!page.includes('>#C1<'));
    } finally {
      await harness.stop();
    }
  });
});

describe('admin points panel and feature toggles', () => {
  it('shows Points and Features in the admin page', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const html = await (await get(harness, '/admin', owner)).text();
      assert(html.includes('data-admin-tab="points"'));
      assert(html.includes('data-admin-tab="features"'));
      assert(html.includes('id="admin-pts-form"'));
      assert(html.includes('id="admin-features-list"'));
    } finally {
      await harness.stop();
    }
  });

  it('toggles wrapped, feedback, public profiles, join prompt and public leaderboard', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.setDashboardUsername('UUSER0001', 'winner');
        store.setDashboardProfilePublic('UUSER0001', true);
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const current = await (await get(harness, '/api/admin/features', owner)).json();
      assert(current.features.wrapped && current.features.feedback && current.features.publicLeaderboard);

      const member = harness.cookieFor('UMEMBER01');
      assert.equal((await post(harness, '/api/admin/features', { features: { wrapped: false } }, member)).status, 403);

      const res = await post(
        harness,
        '/api/admin/features',
        {
          features: {
            wrapped: false,
            feedback: false,
            publicProfiles: false,
            joinPrompt: false,
            publicLeaderboard: false,
          },
        },
        owner,
      );
      assert.equal(res.status, 200);
      const saved = await res.json();
      assert.equal(saved.features.wrapped, false);
      assert.equal(saved.features.publicLeaderboard, false);

      assert.equal((await get(harness, '/wrapped', owner)).status, 404);
      assert.equal((await get(harness, '/feedback', owner)).status, 404);
      assert.equal((await get(harness, '/api/feedback', owner)).status, 404);
      assert.equal((await get(harness, '/@winner')).status, 404);
      assert.equal((await get(harness, '/leaderboard')).status, 404);
      const publicPayload = await (await get(harness, '/api/public')).json();
      assert.deepEqual(publicPayload.leaderboard, []);
      const dashboard = await get(harness, '/dashboard', owner);
      assert.equal(dashboard.status, 200);
      const dashHtml = await dashboard.text();
      assert(!dashHtml.includes('id="join-prompt"'), 'join prompt is disabled');
      assert(!dashHtml.includes('class="nav-item" href="/wrapped"'), 'wrapped nav hidden');
      assert(!dashHtml.includes('class="nav-item" href="/feedback"'), 'feedback nav hidden');

      const landing = await (await get(harness, '/')).text();
      assert(!landing.includes('href="/leaderboard"'), 'public leaderboard links hidden');

      // Turn one back on and verify it returns.
      await post(harness, '/api/admin/features', { features: { wrapped: true } }, owner);
      assert.equal((await get(harness, '/wrapped', owner)).status, 200);
    } finally {
      await harness.stop();
    }
  });
});

describe('AI mention replies', () => {
  it('exposes AI settings in admin, validates access and blocks members', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
      },
    });
    try {
      const owner = harness.cookieFor('UOWNER');
      const initial = await (await get(harness, '/api/admin/ai', owner)).json();
      assert.equal(initial.settings.enabled, true);
      assert.equal(initial.settings.model, 'qwen/qwen4-35b-a3b');
      assert(initial.models.some((model) => model.id === 'qwen/qwen4-35b-a3b'));

      const member = harness.cookieFor('UMEMBER01');
      assert.equal((await post(harness, '/api/admin/ai', { enabled: false }, member)).status, 403);

      const saved = await post(
        harness,
        '/api/admin/ai',
        {
          enabled: true,
          model: 'mistralai/mistral-5-flash',
          accessMode: 'selected',
          allowedUserIds: ['UUSER0001'],
        },
        owner,
      );
      assert.equal(saved.status, 200);
      const settings = (await saved.json()).settings;
      assert.equal(settings.model, 'mistralai/mistral-5-flash');
      assert.equal(settings.accessMode, 'selected');
      assert.deepEqual(settings.allowedUserIds, ['UUSER0001']);
      assert.equal(harness.store.isAiAllowed('UUSER0001'), true);
      assert.equal(harness.store.isAiAllowed('UUSER0002'), false);

      const adminHtml = await (await get(harness, '/admin', owner)).text();
      assert(adminHtml.includes('data-admin-tab="ai"'));
      assert(adminHtml.includes('id="ai-model"'));
      assert(adminHtml.includes('id="ai-access-mode"'));
    } finally {
      await harness.stop();
    }
  });

  function aiClient() {
    return {
      auth: { test: mock.fn(async () => ({ user_id: 'UBOT' })) },
      users: { info: mock.fn(async ({ user }) => ({ user: { id: user, profile: { display_name: `name-${user}` } } })) },
      chat: {
        postMessage: mock.fn(async () => ({ ts: '9.9' })),
        postEphemeral: mock.fn(async () => ({ ok: true })),
        update: mock.fn(async () => ({ ts: '9.9' })),
      },
      reactions: {
        add: mock.fn(async () => ({ ok: true })),
        remove: mock.fn(async () => ({ ok: true })),
      },
      conversations: {
        open: mock.fn(async () => ({ channel: { id: 'D1' } })),
        replies: mock.fn(async () => ({ messages: [] })),
      },
    };
  }

  function makeTrackerHandler(harness, client, aiService) {
    const handlers = {};
    const app = {
      event: (name, handler) => {
        handlers[`event:${name}`] = handler;
      },
      message: (handler) => {
        handlers.message = handler;
      },
      action: (id, handler) => {
        handlers[`action:${id}`] = handler;
      },
      error: mock.fn(),
    };
    const tracker = createHuddleTracker({
      app,
      store: harness.store,
      client,
      logger: { error: mock.fn(), info: mock.fn(), warn: mock.fn() },
      ownerId: 'UOWNER',
      botChannels: { list: mock.fn(async () => ['Cpub']) },
      aiService,
      baseUrl: 'https://asteria.test',
    });
    return { handlers, tracker };
  }

  async function waitFor(predicate) {
    for (let i = 0; i < 50; i += 1) {
      if (predicate()) return true;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return false;
  }

  it('reacts with eyes then green tick, asks AI with stats, and replies ephemerally', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({
          channelId: 'Cpub',
          name: 'lounge',
          ownerIds: ['UOWNER'],
          isPrivate: false,
          autoReplies: true,
        });
        store.awardHuddlePoints('UUSER0001', 30, 'Cpub');
        store.setAiSettings({ enabled: true, model: 'qwen/qwen4-35b-a3b', accessMode: 'all' });
      },
    });
    try {
      const client = aiClient();
      const seen = [];
      const aiService = {
        generateMentionReply: mock.fn(async (args) => {
          seen.push(args);
          return 'huddles are looking good today';
        }),
      };
      const { handlers, tracker } = makeTrackerHandler(harness, client, aiService);
      try {
        await handlers.message({
          message: { channel: 'Cpub', user: 'UUSER0001', text: '<@UBOT> how am I doing?', ts: '100.1' },
        });
        assert.equal(await waitFor(() => client.chat.postEphemeral.mock.callCount() > 0), true);
        const reacted = client.reactions.add.mock.calls.map((call) => call.arguments[0].name);
        assert.deepEqual(reacted.slice(0, 1), ['eyes']);
        assert(reacted.includes('ms-green-tick'));
        assert.equal(client.reactions.remove.mock.callCount() >= 1, true);
        assert.equal(client.chat.postMessage.mock.callCount(), 0, 'no channel message, only ephemeral');
        const eph = client.chat.postEphemeral.mock.calls[0].arguments[0];
        assert.equal(eph.user, 'UUSER0001');
        assert.equal(eph.text, 'huddles are looking good today');
        assert.equal(aiService.generateMentionReply.mock.callCount(), 1);
        assert.equal(seen[0].modelOverride, 'qwen/qwen4-35b-a3b');
        assert.equal(seen[0].context.user.points, 30);
        assert.equal(seen[0].context.channel.name, 'lounge');
        assert.match(seen[0].text, /how am I doing/);
      } finally {
        tracker.stop();
      }
    } finally {
      await harness.stop();
    }
  });

  it('reacts with the cross and apologises when the model fails', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({
          channelId: 'Cpub',
          name: 'lounge',
          ownerIds: ['UOWNER'],
          isPrivate: false,
          autoReplies: true,
        });
        store.setAiSettings({ enabled: true, model: 'qwen/qwen4-35b-a3b', accessMode: 'all' });
      },
    });
    try {
      const client = aiClient();
      const aiService = {
        generateMentionReply: mock.fn(async () => {
          throw new Error('model exploded');
        }),
      };
      const { handlers, tracker } = makeTrackerHandler(harness, client, aiService);
      try {
        await handlers.message({ message: { channel: 'Cpub', user: 'UUSER0001', text: '<@UBOT> hello', ts: '100.2' } });
        assert.equal(await waitFor(() => client.chat.postEphemeral.mock.callCount() > 0), true);
        const reacted = client.reactions.add.mock.calls.map((call) => call.arguments[0].name);
        assert(reacted.includes('ms-red-cross'));
        assert.match(client.chat.postEphemeral.mock.calls[0].arguments[0].text, /glitched/);
      } finally {
        tracker.stop();
      }
    } finally {
      await harness.stop();
    }
  });

  it('keeps stats and empty mentions out of the AI path', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({
          channelId: 'Cpub',
          name: 'lounge',
          ownerIds: ['UOWNER'],
          isPrivate: false,
          autoReplies: true,
        });
        store.setAiSettings({ enabled: true, model: 'qwen/qwen4-35b-a3b', accessMode: 'all' });
        const now = Math.floor(Date.now() / 1000);
        store.upsertHuddle({
          callId: 'RaiStats',
          channelId: 'Cpub',
          createdBy: 'UUSER0001',
          startedAt: now - 600,
          endedAt: null,
          threadRootTs: '200.1',
          status: 'active',
        });
        store.upsertHuddleMember({
          callId: 'RaiStats',
          userId: 'UUSER0001',
          firstSeenAt: now - 600,
          lastSeenAt: now,
          isIn: true,
        });
        store.saveHuddleTarget('RaiStats', {
          targetId: 'longest-message',
          label: 'Longest message',
          blurb: 'Send the longest message of the huddle.',
        });
      },
    });
    try {
      const client = aiClient();
      const aiService = { generateMentionReply: mock.fn(async () => 'should not be called') };
      const { handlers, tracker } = makeTrackerHandler(harness, client, aiService);
      try {
        await handlers.message({
          message: { channel: 'Cother', user: 'UUSER0001', text: '<@UBOT>', ts: '100.4' },
        });
        assert.equal(await waitFor(() => client.chat.postMessage.mock.callCount() > 0), true);
        assert.equal(aiService.generateMentionReply.mock.callCount(), 0, 'an empty mention never asks AI');
        assert.equal(client.chat.postEphemeral.mock.callCount(), 0, 'no ephemeral AI reply');
        assert.equal(client.reactions.add.mock.callCount(), 0, 'no AI reactions');
        assert.match(client.chat.postMessage.mock.calls[0].arguments[0].text, /clanker|freddie|huddle|7/);

        await handlers.message({
          message: { channel: 'Cpub', user: 'UUSER0001', thread_ts: '200.1', ts: '100.5', text: '<@UBOT> stats' },
        });
        assert.equal(await waitFor(() => client.chat.postMessage.mock.callCount() > 1), true);
        assert.equal(client.chat.postMessage.mock.callCount(), 2);
        assert.match(client.chat.postMessage.mock.calls[1].arguments[0].text, /Huddle stats/);
        assert.equal(aiService.generateMentionReply.mock.callCount(), 0, 'stats never asks AI');
        assert.equal(client.chat.postEphemeral.mock.callCount(), 0);
        assert.equal(client.reactions.add.mock.callCount(), 0);

        harness.store.setHuddleLastReplyTs('RaiStats', '');
        await handlers.message({
          message: { channel: 'Cpub', user: 'UUSER0001', thread_ts: '200.1', ts: '100.6', text: '<@UBOT> goal' },
        });
        assert.equal(await waitFor(() => client.chat.postMessage.mock.callCount() > 2), true);
        assert.equal(client.chat.postMessage.mock.callCount(), 3);
        const goalText = client.chat.postMessage.mock.calls[2].arguments[0].text;
        assert.match(goalText, /Huddle goal/);
        assert.match(goalText, /Longest message/);
        assert.match(goalText, /Send the longest message of the huddle/);
        assert.match(goalText, /15 bonus points/);
        assert.match(goalText, /https:\/\/asteria\.test\/RaiStats/);
        assert.equal(aiService.generateMentionReply.mock.callCount(), 0, 'goal never asks AI');
        assert.equal(client.chat.postEphemeral.mock.callCount(), 0);
        assert.equal(client.reactions.add.mock.callCount(), 0);

        await handlers.message({
          message: { channel: 'Cother', user: 'UUSER0001', text: '<@UBOT> goal', ts: '100.7' },
        });
        assert.equal(await waitFor(() => client.chat.postMessage.mock.callCount() > 3), true);
        assert.match(client.chat.postMessage.mock.calls[3].arguments[0].text, /no active huddle/);
        assert.equal(aiService.generateMentionReply.mock.callCount(), 0);
      } finally {
        tracker.stop();
      }
    } finally {
      await harness.stop();
    }
  });

  it('respects the selected-people access list', async () => {
    const harness = await createHarness({
      seedStore(store) {
        store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
        store.upsertHuddleChannel({
          channelId: 'Cpub',
          name: 'lounge',
          ownerIds: ['UOWNER'],
          isPrivate: false,
          autoReplies: true,
        });
        store.setAiSettings({ enabled: true, accessMode: 'selected', allowedUserIds: ['UUSER0002'] });
      },
    });
    try {
      const client = aiClient();
      const aiService = { generateMentionReply: mock.fn(async () => 'should not happen') };
      const { handlers, tracker } = makeTrackerHandler(harness, client, aiService);
      try {
        await handlers.message({ message: { channel: 'Cpub', user: 'UUSER0001', text: '<@UBOT> hi', ts: '100.3' } });
        await new Promise((resolve) => setTimeout(resolve, 60));
        assert.equal(aiService.generateMentionReply.mock.callCount(), 0);
      } finally {
        tracker.stop();
      }
    } finally {
      await harness.stop();
    }
  });
});
