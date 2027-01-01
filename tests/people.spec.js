import assert from 'node:assert';
import { describe, it, mock } from 'node:test';
import { createBackstage } from '../src/services/backstage.js';
import { createPeopleDirectory, slackIdFrom } from '../src/services/people.js';
import { searchTimeZones } from '../src/utils/time.js';

const logger = { warn: mock.fn() };
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));
const member = (id, display, real, name, extra = {}) => ({
  id,
  name,
  profile: { display_name: display, real_name: real },
  ...extra,
});

describe('finding people by name', () => {
  const pages = [
    [
      member('U0000001', 'Zoë', 'Zoe Smith', 'zsmith'),
      member('U0000002', 'sam', 'Samuel Jones', 'sjones'),
      member('U0000003', 'Gone', 'Samuel Gone', 'gone', { deleted: true }),
      member('U0000004', 'sambot', 'Sam Bot', 'sambot', { is_bot: true }),
    ],
    [member('U0000005', 'Big Sam', 'Samantha Lee', 'slee'), member('U0000006', '', 'Priya Patel', 'priya')],
  ];
  const setup = ({ list, rows = [] } = {}) => {
    const client = {
      users: {
        list:
          list ||
          mock.fn(async ({ cursor }) => ({
            members: pages[cursor ? 1 : 0],
            response_metadata: { next_cursor: cursor ? '' : 'next' },
          })),
      },
    };
    const people = createPeopleDirectory({
      client,
      store: { listDashboardUsers: () => rows },
      logger,
      pageDelayMs: 0,
    });
    return { people, client };
  };
  const ids = async (people, query) => (await people.search(query)).people.map((entry) => entry.id);

  it('matches names, handles and accents, best first, and leaves out bots and closed accounts', async () => {
    const { people, client } = setup();
    while ((await people.search('sam')).loading) {
      await settle();
    }
    assert.deepEqual(await ids(people, 'sam'), ['U0000002', 'U0000005']);
    assert.deepEqual(await ids(people, 'ZOE'), ['U0000001']);
    assert.deepEqual(await ids(people, '@slee'), ['U0000005']);
    assert.deepEqual(await ids(people, 'patel priya'), ['U0000006'], 'words in any order');
    assert.deepEqual(await ids(people, '  '), []);
    assert.equal((await people.search('priya')).people[0].name, 'Priya Patel');
    assert.equal(client.users.list.mock.callCount(), 2, 'searching does not read the list again');
  });

  it('finds people who use Asteria while the list loads, and says it is loading', async () => {
    const { people } = setup({
      list: () => new Promise(() => {}),
      rows: [{ slack_user_id: 'U0000009', display_name: 'Robin', slack_username: 'robin' }],
    });
    const result = await people.search('rob');
    assert.deepEqual(result, { people: [{ id: 'U0000009', name: 'Robin', handle: 'robin' }], loading: true });
  });

  it('keeps working when Slack refuses, without asking on every key', async () => {
    const list = mock.fn(async () => {
      throw new Error('ratelimited');
    });
    const { people } = setup({ list });
    await people.search('a');
    await settle();
    await people.search('ab');
    assert.equal(list.mock.callCount(), 1);
  });

  it('still takes an id, a mention or a profile link, and does not mistake a name for one', () => {
    assert.equal(slackIdFrom('u012abcdef'), 'U012ABCDEF');
    assert.equal(slackIdFrom('<@U012ABCDEF|sam>'), 'U012ABCDEF');
    assert.equal(slackIdFrom('https://example.slack.com/team/U012ABCDEF'), 'U012ABCDEF');
    assert.equal(slackIdFrom('Winifred'), '');
    assert.equal(slackIdFrom('Ulyssesa'), '');
  });

  it('finds a timezone by city', () => {
    assert.deepEqual(searchTimeZones('new york'), ['America/New_York']);
    assert(searchTimeZones('utc').includes('UTC'));
    assert(searchTimeZones('').length <= 100);
  });
});

describe('the backstage question', () => {
  const setup = ({
    inside = false,
    invite,
    post,
    channelId = 'CBACK',
    manages = true,
    owners = [],
    seeds = true,
  } = {}) => {
    const asked = new Set();
    const handlers = {};
    const seed = mock.fn(() => seeds);
    const client = {
      chat: { postMessage: post || mock.fn(async () => ({ ts: '1.1' })), update: mock.fn(async () => ({})) },
      conversations: {
        invite: invite || mock.fn(async () => ({})),
        info: async () => ({ channel: { creator: 'UNEW' } }),
      },
    };
    const backstage = createBackstage({
      app: {
        event: (id, handler) => {
          handlers[id] = handler;
        },
        action: (id, handler) => {
          handlers[id] = handler;
        },
      },
      client,
      store: {
        wasAskedBackstage: (id) => asked.has(id),
        claimBackstageAsk: (id) => !asked.has(id) && Boolean(asked.add(id)),
        seedHuddleChannelOwner: seed,
        releaseBackstageAsk: (id) => asked.delete(id),
      },
      permissions: { isAdmin: () => false, isChannelOwner: () => manages, channelOwners: () => owners },
      channelMembers: { check: async () => inside, invalidate: mock.fn() },
      channelId,
      logger,
    });
    const press = (id) =>
      handlers[id]({
        ack: mock.fn(),
        body: { user: { id: 'UNEW' }, channel: { id: 'D1' }, message: { ts: '1.1' } },
      });
    const ask = () => backstage.ask({ userId: 'UNEW', managedChannelId: 'C1', addedBy: 'UADMIN' });
    const joined = (event) =>
      handlers.member_joined_channel({
        event: { channel: 'C1', user: 'UBOT', inviter: 'UNEW', ...event },
        context: { botUserId: 'UBOT' },
      });
    return { client, ask, press, joined, seed };
  };
  const said = (client) => client.chat.update.mock.calls.at(-1).arguments[0].text;

  it('asks once, says who it is for, and adds nobody until they press Join', async () => {
    const { client, ask, press } = setup();
    assert.equal(await ask(), true);
    assert.equal(await ask(), false);
    assert.equal(client.chat.postMessage.mock.callCount(), 1);
    const dm = client.chat.postMessage.mock.calls[0].arguments[0];
    assert.equal(dm.channel, 'UNEW');
    assert.match(dm.text, /only for people who manage a channel/);
    assert.equal(client.conversations.invite.mock.callCount(), 0);

    await press('backstage_join');
    assert.deepEqual(client.conversations.invite.mock.calls[0].arguments[0], { channel: 'CBACK', users: 'UNEW' });
    assert.match(said(client), /You are in/);
  });

  it('makes the creator who invited Asteria a manager and asks them', async () => {
    const { client, joined, seed } = setup();
    await joined();
    assert.deepEqual(seed.mock.calls[0].arguments, ['C1', 'UNEW']);
    assert.match(client.chat.postMessage.mock.calls[0].arguments[0].text, /Thanks for adding me to <#C1>/);
    await joined({ channel: 'C2' });
    assert.equal(client.chat.postMessage.mock.callCount(), 1, 'a second channel does not ask again');
  });

  it('asks an existing manager who invited Asteria, without changing the manager list', async () => {
    const { client, joined, seed } = setup({ owners: ['UHELPER'] });
    await joined({ inviter: 'UHELPER' });
    assert.equal(client.chat.postMessage.mock.calls[0].arguments[0].channel, 'UHELPER');
    assert.equal(seed.mock.callCount(), 0);
  });

  it('ignores other inviters, other people joining, and channels whose managers were already chosen', async () => {
    for (const [options, event] of [
      [{}, { inviter: 'USOMEONE' }],
      [{}, { inviter: undefined }],
      [{}, { user: 'UPERSON' }],
      [{}, { channel: 'CBACK' }],
      [{ seeds: false }, {}],
    ]) {
      const { client, joined } = setup(options);
      await joined(event);
      assert.equal(client.chat.postMessage.mock.callCount(), 0);
    }
  });

  it('adds nobody who says no or who stopped being a manager', async () => {
    const no = setup();
    await no.press('backstage_decline');
    const former = setup({ manages: false });
    await former.press('backstage_join');
    assert.equal(no.client.conversations.invite.mock.callCount(), 0);
    assert.equal(former.client.conversations.invite.mock.callCount(), 0);
    assert.match(said(former.client), /only for people who manage a channel/);
  });

  it('asks nobody who is already in, when it is off, or when Asteria cannot see the channel', async () => {
    for (const options of [{ inside: true }, { inside: null }, { channelId: '' }]) {
      const { client, ask } = setup(options);
      assert.equal(await ask(), false);
      assert.equal(client.chat.postMessage.mock.callCount(), 0);
    }
  });

  it('can ask again when the DM never arrived, and keeps the buttons when the invite fails', async () => {
    const post = mock.fn(async () => {
      throw new Error('ratelimited');
    });
    const failed = setup({ post });
    assert.equal(await failed.ask(), false);
    await failed.ask();
    assert.equal(post.mock.callCount(), 2);

    const blocked = setup({
      invite: mock.fn(async () => {
        throw Object.assign(new Error('no'), { data: { error: 'not_in_channel' } });
      }),
    });
    await blocked.press('backstage_join');
    assert.equal(blocked.client.chat.update.mock.callCount(), 0);
    assert.match(blocked.client.chat.postMessage.mock.calls[0].arguments[0].text, /could not add you/);
  });
});
