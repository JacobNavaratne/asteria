import assert from 'node:assert';
import { describe, it, mock } from 'node:test';
import { createBotChannelDirectory } from '../src/services/bot-channels.js';

function createClient({ pages, authUserId = 'UBOT', fail = false } = {}) {
  return {
    auth: { test: mock.fn(async () => ({ user_id: authUserId })) },
    users: {
      conversations: mock.fn(async () => {
        if (fail) {
          throw new Error('ratelimited');
        }
        return pages.shift() || { channels: [] };
      }),
    },
    conversations: {
      list: mock.fn(async () => ({ channels: [] })),
    },
  };
}

describe('bot channel directory', () => {
  it("reads the bot's own memberships and never walks the whole workspace", async () => {
    const client = createClient({
      pages: [
        {
          channels: [{ id: 'Cbot1' }, { id: 'Cbot2' }],
          response_metadata: { next_cursor: 'page2' },
        },
        { channels: [{ id: 'Cbot3' }] },
      ],
    });
    const logger = { info: mock.fn(), error: mock.fn() };
    const directory = createBotChannelDirectory({ client, logger });

    assert.deepEqual(await directory.list(), ['Cbot1', 'Cbot2', 'Cbot3']);
    assert.equal(client.conversations.list.mock.callCount(), 0, 'never enumerates every channel');
    assert.deepEqual(
      client.users.conversations.mock.calls.at(0).arguments[0],
      {
        user: 'UBOT',
        types: 'public_channel,private_channel',
        exclude_archived: true,
        limit: 999,
      },
      'asks for the bot user id, not a workspace-wide list',
    );
    assert.equal(client.auth.test.mock.callCount(), 1, 'auth.test is resolved once and reused');
  });

  it('caches the membership list instead of re-fetching it per view', async () => {
    const client = createClient({ pages: [{ channels: [{ id: 'Cbot1' }] }] });
    const directory = createBotChannelDirectory({ client, logger: { info: mock.fn(), error: mock.fn() } });

    await directory.list();
    await directory.list();
    await directory.list();

    assert.equal(client.users.conversations.mock.callCount(), 1);
  });

  it('returns nothing when membership cannot be verified instead of guessing', async () => {
    const client = createClient({ fail: true });
    const logger = { info: mock.fn(), error: mock.fn() };
    const directory = createBotChannelDirectory({ client, logger });

    assert.deepEqual(await directory.list(), [], 'shows nothing rather than every known channel');
    assert.equal(logger.error.mock.callCount(), 1, 'the failure is logged, not hidden');
  });
  it('falls back to channels when the app cannot read DM membership', async () => {
    const seenTypes = [];
    const client = {
      auth: { test: mock.fn(async () => ({ user_id: 'UBOT' })) },
      users: {
        conversations: mock.fn(async ({ types }) => {
          seenTypes.push(types);
          if (types.includes('mpim')) {
            const error = new Error('An API error occurred: missing_scope');
            error.data = { error: 'missing_scope', needed: 'mpim:read' };
            throw error;
          }
          return { channels: [{ id: 'Cbot' }] };
        }),
      },
      conversations: { list: mock.fn(async () => ({ channels: [] })) },
    };
    const logger = { info: mock.fn(), warn: mock.fn(), error: mock.fn() };
    const directory = createBotChannelDirectory({ client, logger });

    assert.deepEqual(
      await directory.list({ includeDms: true }),
      ['Cbot'],
      'a DM scope failure must not empty the channel list and score every huddle zero',
    );
    assert.deepEqual(seenTypes, ['public_channel,private_channel,mpim,im', 'public_channel,private_channel']);
    assert.equal(logger.warn.mock.callCount(), 1);
    assert.equal(logger.error.mock.callCount(), 0, 'this is a degraded fallback, not a failure');
  });
});

describe('bot channel directory, joining something mid-lookup', () => {
  it('does not let a list asked for before the join pass as the current one', async () => {
    let release;
    let calls = 0;
    const client = {
      auth: { test: mock.fn(async () => ({ user_id: 'UBOT' })) },
      users: {
        conversations: mock.fn(async () => {
          calls += 1;
          if (calls === 1) {
            // Asked before the bot joined Cnew, answered after.
            await new Promise((resolve) => {
              release = resolve;
            });
            return { channels: [{ id: 'Cold' }] };
          }
          return { channels: [{ id: 'Cold' }, { id: 'Cnew' }] };
        }),
      },
      conversations: { list: mock.fn(async () => ({ channels: [] })) },
    };
    const directory = createBotChannelDirectory({ client, logger: { info: mock.fn(), error: mock.fn() } });

    const early = directory.list();
    await new Promise((resolve) => setTimeout(resolve, 5));
    directory.invalidate();
    const afterJoin = directory.list();
    release();

    await early;
    assert.deepEqual(await afterJoin, ['Cold', 'Cnew'], 'whoever asks after the join gets a new lookup');
    // The older answer arrived last. It must not replace the newer one.
    assert.deepEqual(await directory.list(), ['Cold', 'Cnew'], 'and the new list is what is remembered');
    assert.equal(calls, 2, 'without asking Slack a third time');
  });
});
