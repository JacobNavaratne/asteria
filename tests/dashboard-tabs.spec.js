import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { resolvePermissions } from '../src/dashboard/permissions.js';
import { createDashboardServer } from '../src/dashboard/server.js';
import { createStore } from '../src/database/store.js';

const OWNER = 'U0AEYDUCLKF';
const MANAGER = 'U0MANAGER01';
const CHANNEL = 'C0MANAGED01';

let store;
let server;
let base;
let ownerCookie;
let managerCookie;
const asked = [];
const paths = [];

const nowSec = () => Math.floor(Date.now() / 1000);

before(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-tabs-'));
  paths.push(path.join(dir, 'asteria.sqlite'));
  store = await createStore(paths[0]);
  store.updateSettings({ personal_channel_owner_id: OWNER, daily_question_send_time: '09:00' });
  store.upsertHuddleChannel({ channelId: CHANNEL, name: 'managed', ownerIds: [OWNER, MANAGER] });
  store.upsertHuddle({ callId: 'R1', startedAt: nowSec() - 60, channelId: CHANNEL, threadRootTs: '1.1' });
  store.upsertHuddle({ callId: 'R2', startedAt: nowSec() - 60 });

  server = createDashboardServer({
    store,
    client: {
      usergroups: { list: async () => ({ usergroups: [{ id: 'S1', name: 'Daily Crew', handle: 'daily' }] }) },
    },
    botChannels: {
      list: async () => [CHANNEL, 'C0UNCONFIGURED'],
      // Must match the real botChannels.names, which returns a plain object keyed
      // by id. An earlier version of this mock returned a Map, which hid a
      // `names.get is not a function` that 500'd both tabs in production.
      names: async (ids) => Object.fromEntries((ids || []).map((id) => [id, id === CHANNEL ? 'managed' : 'loose'])),
    },
    backstage: { ask: async (request) => asked.push(request) },
    people: { search: async (query) => ({ people: [{ id: 'U1', name: query, handle: '' }], loading: false }) },
    logger: { info() {}, warn() {}, error() {} },
  });
  await server.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${server.server.address().port}`;

  const mint = (id) =>
    server.auth.completeLogin({
      slackUserId: id,
      displayName: id,
      permissions: resolvePermissions({ store, slackUserId: id }),
    });
  ownerCookie = `asteria_session=${mint(OWNER)}`;
  managerCookie = `asteria_session=${mint(MANAGER)}`;
});

after(async () => {
  server?.close();
  for (const p of paths) fs.rmSync(p, { force: true });
});

const get = (route, cookie) => fetch(base + route, { headers: cookie ? { cookie } : {}, redirect: 'manual' });
const send = (route, body, cookie) =>
  fetch(base + route, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });

describe('tabbed pages', () => {
  it('sends a signed out visitor to sign in', async () => {
    for (const route of ['/daily', '/huddles', '/admin']) {
      const res = await get(route);
      assert.equal(res.status, 302, `${route} should redirect`);
      assert.match(res.headers.get('location'), /^\/login\?next=/);
    }
  });

  it('serves each tab to the owner with the tab marked current', async () => {
    for (const [route, label] of [
      ['/daily', 'Daily update'],
      ['/huddles', 'Huddles'],
      ['/channels', 'Channels'],
      ['/feedback', 'Feedback'],
      ['/admin', 'Admin'],
      ['/users', 'Users'],
      ['/messages', 'Messages'],
    ]) {
      const html = await (await get(route, ownerCookie)).text();
      assert(html.includes(label), `${route} shows its tab`);
      assert(html.includes('class="brand" href="/dashboard"'), `${route} links back to the dashboard`);
    }
  });

  it('keeps a non owner out of the admin panel', async () => {
    const html = await (await get('/admin', managerCookie)).text();
    assert(!html.includes('Bot membership'), 'no admin data leaks');
    const res = await get('/api/admin', managerCookie);
    assert.equal(res.status, 403);
  });

  it('explains what the bot cannot see', async () => {
    // Status first: a 500 would still parse as json and fail later for the wrong
    // reason, which is how both tabs broke in production without a test noticing.
    const res = await get('/api/admin', ownerCookie);
    assert.equal(res.status, 200, '/api/admin must not error');
    const data = await res.json();
    assert.equal(data.orphans.noChannel, 1, 'the channelless huddle is counted');
    assert(data.orphans.total >= 1);
    assert(
      data.permissions.some((p) => p.granted === false),
      'the missing scope is named',
    );
    assert.equal(data.membership['channels the bot is in'], '2');
  });

  it('flags a channel the bot tracks but has no settings for', async () => {
    const res = await get('/api/huddles/config', ownerCookie);
    assert.equal(res.status, 200, '/api/huddles/config must not error');
    const data = await res.json();
    assert.equal(data.unconfigured.length, 1);
    assert.equal(data.unconfigured[0].name, 'loose');
  });

  it('saves a draft and settings for one channel and leaves the others alone', async () => {
    const draft = await send('/api/daily/draft', { channelId: CHANNEL, main_update_text: 'today' }, ownerCookie);
    assert.equal(draft.status, 200);
    await send(
      '/api/daily/settings',
      { channelId: CHANNEL, daily_question_enabled: 1, daily_question_send_time: '07:30' },
      ownerCookie,
    );
    const data = await (await get(`/api/daily?channel=${CHANNEL}`, ownerCookie)).json();
    assert.equal(data.channelId, CHANNEL);
    assert.equal(data.draft.main_update_text, 'today');
    assert.equal(data.settings.daily_question_send_time, '07:30');
    assert.equal(data.settings.daily_question_enabled, true);

    const other = data.channels.find((channel) => channel.id !== CHANNEL);
    const untouched = await (await get(`/api/daily?channel=${other.id}`, ownerCookie)).json();
    assert.equal(untouched.channelId, other.id);
    assert.equal(untouched.draft.main_update_text, '');
    assert.equal(untouched.settings.daily_question_enabled, false);
  });

  it('keeps the formatting of a draft written in Slack unless that box is edited', async () => {
    const rich = JSON.stringify([
      { type: 'rich_text_section', elements: [{ type: 'text', text: 'Shipped', style: { bold: true } }] },
    ]);
    store.saveDraft(CHANNEL, { main_update_text: rich });
    const shown = await (await get(`/api/daily?channel=${CHANNEL}`, ownerCookie)).json();
    assert.match(shown.draft.main_update_text, /Shipped/);
    assert(!shown.draft.main_update_text.includes('rich_text'), 'people see words, not blocks');
    await send('/api/daily/draft', { channelId: CHANNEL, song_text: 'A song' }, ownerCookie);
    assert.equal(store.getDraft(CHANNEL).main_update_text, rich);
    assert.equal(store.getDraft(CHANNEL).song_text, 'A song');
  });

  it('sends people with the old daily update address to the new one', async () => {
    const res = await get('/j-log', ownerCookie);
    assert.equal(res.headers.get('location'), '/daily');
  });

  it('toggles a channel flag and a pause', async () => {
    assert.equal(
      (await send('/api/huddles/config', { channelId: CHANNEL, restrict_triggers: 1 }, ownerCookie)).status,
      200,
    );
    let data = await (await get('/api/huddles/config', ownerCookie)).json();
    assert.equal(data.channels[0].restrict_triggers, true);

    // Condensed mode: on, the thread gets the summary and a link and no button.
    assert.equal(
      (await send('/api/huddles/config', { channelId: CHANNEL, condensed_review: 1 }, ownerCookie)).status,
      200,
    );
    data = await (await get('/api/huddles/config', ownerCookie)).json();
    assert.equal(data.channels[0].condensed_review, true, 'condensed is readable back');

    await send('/api/huddles/config', { channelId: CHANNEL, paused: true }, ownerCookie);
    data = await (await get('/api/huddles/config', ownerCookie)).json();
    assert.equal(data.channels[0].paused, true, 'a pause silences the channel');

    await send('/api/huddles/config', { channelId: CHANNEL, paused: false }, ownerCookie);
    data = await (await get('/api/huddles/config', ownerCookie)).json();
    assert.equal(data.channels[0].paused, false);
  });

  it('adds and removes a manager', async () => {
    await send('/api/huddles/owners', { channelId: CHANNEL, add: 'U0NEWMAN01' }, ownerCookie);
    let data = await (await get('/api/huddles/config', ownerCookie)).json();
    assert(data.channels[0].owners.some((o) => o.id === 'U0NEWMAN01'));

    await send('/api/huddles/owners', { channelId: CHANNEL, remove: 'U0NEWMAN01' }, ownerCookie);
    data = await (await get('/api/huddles/config', ownerCookie)).json();
    assert(!data.channels[0].owners.some((o) => o.id === 'U0NEWMAN01'));
  });

  it('rejects a manager id that is not a slack id', async () => {
    const res = await send('/api/huddles/owners', { channelId: CHANNEL, add: 'not-an-id' }, ownerCookie);
    assert.equal(res.status, 400);
  });

  it('stops a manager reaching a channel that is not theirs', async () => {
    const res = await send('/api/huddles/config', { channelId: 'C0SOMEONEELSE', enabled: 0 }, managerCookie);
    assert.equal(res.status, 403);
  });

  it('shows a manager only the channels they run', async () => {
    const data = await (await get('/api/huddles/config', managerCookie)).json();
    assert.deepEqual(
      data.channels.map((c) => c.channelId),
      [CHANNEL],
      'a manager never sees another channel',
    );
    assert.deepEqual(data.available, [], 'only the owner may adopt new channels');
  });

  it('hides the owner tabs and pages from a manager', async () => {
    const html = await (await get('/channels', managerCookie)).text();
    assert(html.includes('href="/channels"'), 'the channels tab is there');
    assert(html.includes('href="/huddles"'), 'and the huddles tab');
    assert(html.includes('href="/daily"'), 'and daily update');
    assert(!html.includes('href="/admin"'), 'no admin tab');

    for (const route of ['/admin', '/users', '/messages']) {
      assert.equal((await get(route, managerCookie)).status, 403, `${route} is owner only`);
    }
  });

  it('lets a manager run daily messages in their own channel and nowhere else', async () => {
    const data = await (await get('/api/daily?channel=Cloose', managerCookie)).json();
    assert.deepEqual(
      data.channels.map((channel) => channel.id),
      [CHANNEL],
    );
    assert.equal(data.channelId, CHANNEL, 'asking for somebody else’s channel shows their own');
    assert.equal(data.groups, null, 'only admins pick who is pinged');

    for (const route of ['draft', 'settings', 'send']) {
      const res = await send(`/api/daily/${route}`, { channelId: 'Cloose', welcomer_enabled: 1 }, managerCookie);
      assert.equal(res.status, 403, route);
    }
    const saved = await send(
      '/api/daily/settings',
      {
        channelId: CHANNEL,
        welcomer_enabled: true,
        daily_update_ping_user_group_id: 'SEVERYONE',
        personal_channel_owner_id: MANAGER,
      },
      managerCookie,
    );
    assert.equal(saved.status, 200);
    assert.equal(store.getDailySettings(CHANNEL).welcomer_enabled, true);
    assert.equal(store.getDailySettings(CHANNEL).daily_update_ping_user_group_id, '', 'not theirs to set');
    assert.equal(store.getSettings().personal_channel_owner_id, OWNER, 'the owner did not change');
    assert.equal((await send('/api/admin/general', { timezone: 'UTC' }, managerCookie)).status, 403);
  });

  it('changes one flag without resetting the rest of the channel', async () => {
    await send(
      '/api/huddles/config',
      { channelId: CHANNEL, auto_replies: 0, restrict_triggers: 1, condensed_review: 1 },
      ownerCookie,
    );
    await send('/api/huddles/config', { channelId: CHANNEL, enabled: 0 }, ownerCookie);

    const data = await (await get('/api/huddles/config', ownerCookie)).json();
    const channel = data.channels.find((c) => c.channelId === CHANNEL);
    assert.equal(channel.enabled, false, 'the requested flag changed');
    assert.equal(channel.auto_replies, false, 'an unrelated flag survived');
    assert.equal(channel.restrict_triggers, true, 'an unrelated flag survived');
    assert.equal(channel.condensed_review, true, 'an unrelated flag survived');
    assert(
      channel.owners.some((o) => o.id === MANAGER),
      'the owner list survived',
    );
  });

  it('adding a manager does not reset the channel', async () => {
    await send(
      '/api/huddles/config',
      { channelId: CHANNEL, enabled: 0, auto_replies: 0, restrict_triggers: 1 },
      ownerCookie,
    );
    await send('/api/huddles/owners', { channelId: CHANNEL, add: 'U0NEWMAN02' }, ownerCookie);

    const data = await (await get('/api/huddles/config', ownerCookie)).json();
    const channel = data.channels.find((c) => c.channelId === CHANNEL);
    assert(
      channel.owners.some((o) => o.id === 'U0NEWMAN02'),
      'the manager was added',
    );
    assert.equal(channel.enabled, false, 'the enabled flag survived');
    assert.equal(channel.auto_replies, false, 'the replies flag survived');
    assert.equal(channel.restrict_triggers, true, 'the triggers flag survived');
  });

  it('lets an admin run every channel and admin page, but not choose admins', async () => {
    const ADMIN = 'U0REALADM1';
    const cookieFor = (id) =>
      `asteria_session=${server.auth.completeLogin({
        slackUserId: id,
        displayName: id,
        permissions: resolvePermissions({ store, slackUserId: id }),
      })}`;
    const adminCookie = cookieFor(ADMIN);
    assert.equal((await get('/admin', adminCookie)).status, 403, 'a member starts with nothing');

    assert.equal((await send('/api/admin/admins', { userId: ADMIN, enabled: true }, ownerCookie)).status, 200);
    assert.deepEqual(store.getAdminIds(), [ADMIN]);

    // The role applies to the session they already have.
    const page = await (await get('/admin', adminCookie)).text();
    assert(page.includes('>admin<'), 'the role pill says admin');
    for (const route of ['/users', '/daily', '/messages', '/channels', '/huddles', '/api/admin', '/api/admin/users']) {
      assert.equal((await get(route, adminCookie)).status, 200, `${route} opens`);
    }
    const before = store.getHuddleChannel(CHANNEL).enabled;
    const toggle = (enabled) => send('/api/huddles/config', { channelId: CHANNEL, enabled }, adminCookie);
    assert.equal((await toggle(before ? 0 : 1)).status, 200, 'an admin can change a channel they do not manage');
    assert.notEqual(Boolean(store.getHuddleChannel(CHANNEL).enabled), Boolean(before));
    await toggle(before ? 1 : 0);

    assert.equal((await send('/api/admin/admins', { userId: 'U0FRIEND01', enabled: true }, adminCookie)).status, 403);
    assert.equal((await send('/api/admin/admins', { userId: ADMIN, enabled: false }, adminCookie)).status, 403);
    assert.deepEqual(store.getAdminIds(), [ADMIN]);

    // Nor can one admin get rid of another by banning them.
    store.setAdminIds([ADMIN, 'U0OTHERADM']);
    assert.equal((await send('/api/admin/users/U0OTHERADM', { banned: true }, adminCookie)).status, 403);
    assert.equal((await send('/api/admin/users/U0OTHERADM', { banned: true }, ownerCookie)).status, 200);
    assert.deepEqual(store.getAdminIds(), [ADMIN], 'a banned admin is not an admin');
    assert.equal((await send('/api/admin/admins', { userId: 'U0OTHERADM', enabled: true }, ownerCookie)).status, 400);

    assert.equal((await send('/api/admin/admins', { userId: ADMIN, enabled: false }, ownerCookie)).status, 200);
    assert.equal((await get('/admin', adminCookie)).status, 403, 'and it stops straight away');
  });

  it('gives the ping group search both the handle and the name of each group', async () => {
    const data = await (await get('/api/daily', ownerCookie)).json();
    assert.deepEqual(data.groups, [{ id: 'S1', name: 'daily', title: 'Daily Crew' }]);
    assert.match(await (await get('/daily', ownerCookie)).text(), /id="d-group-search"/);
  });

  it('lets managers search for people, and nobody else', async () => {
    const found = await get('/api/people?q=sam', managerCookie);
    assert.equal((await found.json()).people[0].name, 'sam');
    const member = `asteria_session=${server.auth.completeLogin({
      slackUserId: 'U0MEMBER01',
      displayName: 'm',
      permissions: resolvePermissions({ store, slackUserId: 'U0MEMBER01' }),
    })}`;
    assert.equal((await get('/api/people?q=sam', member)).status, 403);
  });

  it('asks a new manager about backstage, but not one who was already there', async () => {
    asked.length = 0;
    await send('/api/huddles/owners', { channelId: CHANNEL, add: 'U0NEWMAN09' }, managerCookie);
    await send('/api/huddles/owners', { channelId: CHANNEL, add: 'U0NEWMAN09' }, managerCookie);
    await send('/api/huddles/owners', { channelId: CHANNEL, remove: 'U0NEWMAN09' }, managerCookie);
    assert.deepEqual(asked, [{ userId: 'U0NEWMAN09', managedChannelId: CHANNEL, addedBy: MANAGER }]);
  });

  it('has no fake admin role or endpoint', async () => {
    const FAKE = 'U0FAKEADM1';
    const previous = process.env.ASTERIA_FAKE_ADMINS;
    process.env.ASTERIA_FAKE_ADMINS = FAKE;
    try {
      const permissions = resolvePermissions({ store, slackUserId: FAKE });
      assert.equal(permissions.role, 'user');
      assert.equal(permissions.isOwner, false);
      assert.equal(permissions.isManager, false);
      assert.equal('fakeAdmin' in permissions, false, 'no fake admin flag survives');
      const cookie = `asteria_session=${server.auth.completeLogin({
        slackUserId: FAKE,
        displayName: FAKE,
        permissions,
      })}`;
      assert.equal((await get('/admin', cookie)).status, 403, 'no admin view');
      assert.equal((await get('/users', cookie)).status, 403);
      const res = await send('/api/admin/fake-admins', { userId: FAKE, enabled: true }, ownerCookie);
      assert.equal(res.status, 404, 'the fake admin endpoint is gone');
    } finally {
      if (previous === undefined) delete process.env.ASTERIA_FAKE_ADMINS;
      else process.env.ASTERIA_FAKE_ADMINS = previous;
    }
  });

  it('does not let a plain user near the admin surfaces', async () => {
    const userCookie = `asteria_session=${server.auth.completeLogin({
      slackUserId: 'U0PLAINUSR',
      displayName: 'plain',
      permissions: resolvePermissions({ store, slackUserId: 'U0PLAINUSR' }),
    })}`;
    assert.equal((await get('/admin', userCookie)).status, 403);
    assert.equal((await get('/users', userCookie)).status, 403);
    assert.equal((await get('/api/admin/users', userCookie)).status, 403);
  });

  it('names the daily update tab in plain language', async () => {
    const html = await (await get('/daily', ownerCookie)).text();
    assert(html.includes('Daily update'));
    assert(!html.includes('j-log manager'), 'the old label is gone');
  });

  it('lets the owner adopt a channel the bot is already in', async () => {
    const before = await (await get('/api/huddles/config', ownerCookie)).json();
    assert(
      before.available.some((c) => c.channelId === 'C0UNCONFIGURED'),
      'an untracked channel is offered rather than silently missing',
    );

    assert.equal(
      (await send('/api/huddles/config', { channelId: 'C0UNCONFIGURED', enabled: 1 }, ownerCookie)).status,
      200,
    );
    const after = await (await get('/api/huddles/config', ownerCookie)).json();
    assert(
      after.channels.some((c) => c.channelId === 'C0UNCONFIGURED'),
      'it is a channel card now',
    );
    assert.deepEqual(after.available, [], 'and it is no longer offered');
  });
});
