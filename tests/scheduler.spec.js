import assert from 'node:assert';
import { describe, it, mock } from 'node:test';
import { DateTime } from 'luxon';
import { createScheduler as createRealScheduler } from '../src/scheduler.js';

/** These tests are about one channel, so its settings are kept with the general ones. */
function createScheduler({ store, ...rest }) {
  return createRealScheduler({
    ...rest,
    store: {
      getHuddleChannel: () => null,
      getAdminIds: () => [],
      listDailySettings: () => {
        const settings = store.getSettings();
        return [
          {
            ...settings,
            channel_id: settings.personal_channel_id,
            contact_user_id: settings.personal_channel_owner_id,
          },
        ];
      },
      ...store,
    },
  });
}

describe('scheduler', () => {
  it('sends a reminder only once per local day', async () => {
    const now = DateTime.utc();
    const currentClock = now.setZone('UTC').toFormat('HH:mm');
    const claimedJobs = new Set();
    let directMessageCount = 0;

    const store = {
      getSettings: () => ({
        timezone: 'UTC',
        daily_question_enabled: false,
        daily_question_send_time: '00:00',
        daily_update_reminder_enabled: true,
        daily_update_reminder_time: currentClock,
        personal_channel_owner_id: 'UOWNER',
        personal_channel_id: 'C123',
      }),
      claimScheduledJob: (jobName, localDate) => {
        const key = `${jobName}:${localDate}`;
        if (claimedJobs.has(key)) {
          return false;
        }
        claimedJobs.add(key);
        return true;
      },
      hasDailyUpdateOnDate: () => false,
      getRecentDailyQuestionTexts: () => [],
      recordDailyQuestion: mock.fn(),
      completeScheduledJob: mock.fn(),
      failScheduledJob: mock.fn(),
    };

    const client = {
      conversations: {
        open: mock.fn(async () => ({ channel: { id: 'D123' } })),
      },
      chat: {
        postMessage: mock.fn(async () => {
          directMessageCount += 1;
          return { ts: '111.222' };
        }),
      },
    };

    const scheduler = createScheduler({
      store,
      aiService: {
        generateDailyQuestion: mock.fn(),
      },
      client,
      logger: {
        error: mock.fn(),
      },
      environment: {
        pollIntervalSeconds: 1,
      },
    });

    await scheduler.tick();
    await scheduler.tick();

    assert.equal(directMessageCount, 1);
    assert.equal(client.conversations.open.mock.callCount(), 1);
    assert.equal(client.chat.postMessage.mock.callCount(), 1);
  });

  it('does not send a separate Daily Question when it is included in the Daily Update', async () => {
    const now = DateTime.utc();
    const currentClock = now.setZone('UTC').toFormat('HH:mm');
    const claimedJobs = new Set();
    const postMessages = [];

    const store = {
      getSettings: () => ({
        timezone: 'UTC',
        daily_question_enabled: true,
        daily_question_send_time: currentClock,
        daily_question_include_in_daily_update: true,
        daily_question_prompt: 'Ask a fun question about today.',
        daily_question_reply_text: 'Reply to this message in a thread!',
        daily_update_reminder_enabled: false,
        daily_update_reminder_time: '00:00',
        personal_channel_owner_id: 'UOWNER',
        personal_channel_id: 'C123',
        daily_update_ping_user_group_id: 'S123',
      }),
      claimScheduledJob: (jobName, localDate) => {
        const key = `${jobName}:${localDate}`;
        if (claimedJobs.has(key)) {
          return false;
        }
        claimedJobs.add(key);
        return true;
      },
      hasDailyUpdateOnDate: () => false,
      getRecentDailyQuestionTexts: () => [],
      recordDailyQuestion: mock.fn(),
      completeScheduledJob: mock.fn(),
      failScheduledJob: mock.fn(),
    };

    const client = {
      chat: {
        postMessage: mock.fn(async (payload) => {
          postMessages.push(payload);
          return { ts: '222.333' };
        }),
      },
    };

    const scheduler = createScheduler({
      store,
      aiService: {
        generateDailyQuestion: mock.fn(async () => ({
          questionText: 'What are you building this week?',
          questionHash: 'abc123',
        })),
      },
      client,
      logger: {
        error: mock.fn(),
      },
      environment: {
        pollIntervalSeconds: 1,
      },
    });

    await scheduler.tick();

    assert.equal(postMessages.length, 0);
    assert.equal(store.recordDailyQuestion.mock.callCount(), 1);
    const recorded = store.recordDailyQuestion.mock.calls[0].arguments[0];
    assert.equal(recorded.messageTs, null);
    assert.equal(recorded.sentAtUtc, null);
    const completed = store.completeScheduledJob.mock.calls[0].arguments[2];
    assert.equal(completed.skipped, true);
    assert.equal(completed.reason, 'included-in-daily-update');
  });

  it('sends the Daily Question as a separate message when it is not included in the Daily Update', async () => {
    const now = DateTime.utc();
    const currentClock = now.setZone('UTC').toFormat('HH:mm');
    const claimedJobs = new Set();
    const postMessages = [];

    const store = {
      getSettings: () => ({
        timezone: 'UTC',
        daily_question_enabled: true,
        daily_question_send_time: currentClock,
        daily_question_include_in_daily_update: false,
        daily_question_prompt: 'Ask a fun question about today.',
        daily_question_reply_text: 'Reply to this message in a thread!',
        daily_update_reminder_enabled: false,
        daily_update_reminder_time: '00:00',
        personal_channel_owner_id: 'UOWNER',
        personal_channel_id: 'C123',
        daily_update_ping_user_group_id: 'S123',
      }),
      claimScheduledJob: (jobName, localDate) => {
        const key = `${jobName}:${localDate}`;
        if (claimedJobs.has(key)) {
          return false;
        }
        claimedJobs.add(key);
        return true;
      },
      hasDailyUpdateOnDate: () => false,
      getRecentDailyQuestionTexts: () => [],
      recordDailyQuestion: mock.fn(),
      completeScheduledJob: mock.fn(),
      failScheduledJob: mock.fn(),
    };

    const client = {
      chat: {
        postMessage: mock.fn(async (payload) => {
          postMessages.push(payload);
          return { ts: '222.333' };
        }),
      },
    };

    const scheduler = createScheduler({
      store,
      aiService: {
        generateDailyQuestion: mock.fn(async () => ({
          questionText: 'What are you building this week?',
          questionHash: 'abc123',
        })),
      },
      client,
      logger: {
        error: mock.fn(),
      },
      environment: {
        pollIntervalSeconds: 1,
      },
    });

    await scheduler.tick();

    assert.equal(postMessages.length, 1);
    assert(postMessages[0].text.includes('❓ Daily Question'));
    assert(postMessages[0].text.includes('Reply to this message in a thread!'));
    assert(!postMessages[0].text.includes('<!subteam^S123>'));
    assert.equal(store.recordDailyQuestion.mock.callCount(), 1);
  });

  it('skips the reminder DM when a Daily Update was already sent today', async () => {
    const now = DateTime.utc();
    const currentClock = now.setZone('UTC').toFormat('HH:mm');
    const completedJobs = [];

    const store = {
      getSettings: () => ({
        timezone: 'UTC',
        daily_question_enabled: false,
        daily_question_send_time: '00:00',
        daily_update_reminder_enabled: true,
        daily_update_reminder_time: currentClock,
        personal_channel_owner_id: 'UOWNER',
        personal_channel_id: 'C123',
      }),
      claimScheduledJob: () => true,
      hasDailyUpdateOnDate: () => true,
      getRecentDailyQuestionTexts: () => [],
      recordDailyQuestion: mock.fn(),
      completeScheduledJob: (_jobName, _localDate, payload) => {
        completedJobs.push(payload);
      },
      failScheduledJob: mock.fn(),
    };

    const client = {
      chat: {
        postMessage: mock.fn(async () => ({ ts: '111.222' })),
      },
    };

    const scheduler = createScheduler({
      store,
      aiService: { generateDailyQuestion: mock.fn() },
      client,
      logger: { error: mock.fn() },
      environment: { pollIntervalSeconds: 1 },
    });

    await scheduler.tick();

    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    assert.equal(completedJobs.length, 1);
    assert.equal(completedJobs[0].skipped, true);
    assert.equal(completedJobs[0].reason, 'daily-update-already-sent');
  });

  it('retries a failed reminder on a later tick until it is delivered', async () => {
    const now = DateTime.utc();
    const currentClock = now.setZone('UTC').toFormat('HH:mm');
    const jobStatuses = new Map();
    let postMessageAttempts = 0;

    const store = {
      getSettings: () => ({
        timezone: 'UTC',
        daily_question_enabled: false,
        daily_question_send_time: '00:00',
        daily_update_reminder_enabled: true,
        daily_update_reminder_time: currentClock,
        personal_channel_owner_id: 'UOWNER',
        personal_channel_id: 'C123',
      }),
      claimScheduledJob: (jobName, localDate) => {
        const key = `${jobName}:${localDate}`;
        if (jobStatuses.get(key) === 'completed') {
          return false;
        }
        jobStatuses.set(key, 'claimed');
        return true;
      },
      hasDailyUpdateOnDate: () => false,
      getRecentDailyQuestionTexts: () => [],
      recordDailyQuestion: mock.fn(),
      completeScheduledJob: (jobName, localDate) => {
        jobStatuses.set(`${jobName}:${localDate}`, 'completed');
      },
      failScheduledJob: (jobName, localDate) => {
        jobStatuses.set(`${jobName}:${localDate}`, 'failed');
      },
    };

    const client = {
      conversations: {
        open: mock.fn(async () => ({ channel: { id: 'D123' } })),
      },
      chat: {
        postMessage: mock.fn(async () => {
          postMessageAttempts += 1;
          if (postMessageAttempts === 1) {
            throw new Error('transient DM failure');
          }
          return { ts: '111.222' };
        }),
      },
    };

    const scheduler = createScheduler({
      store,
      aiService: { generateDailyQuestion: mock.fn() },
      client,
      logger: { error: mock.fn() },
      environment: { pollIntervalSeconds: 1 },
    });

    await scheduler.tick();
    assert.equal(postMessageAttempts, 1);

    await scheduler.tick();
    assert.equal(postMessageAttempts, 2);
    const reminderJobName = `daily-reminder:C123:${now.toISODate()}`;
    assert.equal(jobStatuses.get(`${reminderJobName}:${now.toISODate()}`), 'completed');
  });

  it('notifies the personal channel when the owner changes Slack status', async () => {
    let storedStatus = null;
    let profile = { status_text: 'In a meeting', status_emoji: ':spiral_calendar_pad:', status_expiration: 0 };
    const posted = [];

    const store = {
      getSettings: () => ({
        timezone: 'UTC',
        daily_question_enabled: false,
        daily_question_send_time: '00:00',
        daily_update_reminder_enabled: false,
        daily_update_reminder_time: '00:00',
        personal_channel_owner_id: 'UOWNER',
        personal_channel_id: 'C123',
      }),
      getOwnerStatusState: () => storedStatus,
      saveOwnerStatusState: (state) => {
        storedStatus = {
          owner_id: state.ownerId,
          status_text: state.statusText,
          status_emoji: state.statusEmoji,
          status_expiration: state.statusExpiration,
        };
        return storedStatus;
      },
      getRecentDailyQuestionTexts: () => [],
    };

    const client = {
      users: {
        profile: {
          get: mock.fn(async () => ({ profile })),
        },
      },
      chat: {
        postMessage: mock.fn(async (payload) => {
          posted.push(payload);
          return { ts: '111.222' };
        }),
      },
    };

    const scheduler = createScheduler({
      store,
      aiService: { generateDailyQuestion: mock.fn() },
      client,
      logger: { error: mock.fn() },
      environment: { pollIntervalSeconds: 1 },
    });

    // First poll records the baseline and posts nothing.
    await scheduler.tick();
    assert.equal(posted.length, 0, 'the first poll does not announce an already set status');
    assert.equal(storedStatus.status_text, 'In a meeting');

    // Unchanged status posts nothing.
    await scheduler.tick();
    assert.equal(posted.length, 0);

    // A changed status is announced to the personal channel.
    profile = { status_text: 'Building Asteria', status_emoji: ':headphones:', status_expiration: 0 };
    await scheduler.tick();
    assert.equal(posted.length, 1);
    assert.equal(posted[0].channel, 'C123');
    assert(posted[0].text.includes('updated their status'));
    assert(posted[0].text.includes(':headphones: Building Asteria'));

    // The same status again does not repeat the announcement.
    await scheduler.tick();
    assert.equal(posted.length, 1);

    // Clearing the status is announced too.
    profile = { status_text: '', status_emoji: '', status_expiration: 0 };
    await scheduler.tick();
    assert.equal(posted.length, 2);
    assert(posted[1].text.includes('cleared their status'));
  });
});

describe('scheduler with no AI key', () => {
  it('posts no Daily Question at all, not a stock one', async () => {
    const now = DateTime.utc();
    const store = {
      getSettings: () => ({
        timezone: 'UTC',
        daily_question_enabled: true,
        daily_question_send_time: '00:00',
        daily_update_reminder_enabled: false,
        personal_channel_owner_id: 'UOWNER',
        personal_channel_id: 'C123',
      }),
      claimScheduledJob: mock.fn(() => true),
      getScheduledJob: () => null,
      hasDailyUpdateOnDate: () => true,
      getRecentDailyQuestionTexts: () => [],
      recordDailyQuestion: mock.fn(),
      completeScheduledJob: mock.fn(),
      failScheduledJob: mock.fn(),
    };
    const client = {
      conversations: { open: mock.fn(async () => ({ channel: { id: 'D123' } })) },
      chat: { postMessage: mock.fn(async () => ({ ts: '1.1' })) },
    };
    const scheduler = createScheduler({
      store,
      // What orbit.js passes when HACKCLUB_AI_KEY is not set.
      aiService: null,
      client,
      logger: { error: mock.fn(), warn: mock.fn(), info: mock.fn() },
      environment: { pollIntervalSeconds: 1 },
    });

    await scheduler.tick(now.toJSDate());

    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    assert.equal(store.recordDailyQuestion.mock.callCount(), 0);
    assert.equal(store.claimScheduledJob.mock.callCount(), 0, 'the day is not used up either');
  });
});

describe('scheduler with several channels', () => {
  const baseStore = (rows, extra = {}) => {
    const claimed = new Set();
    return {
      getSettings: () => ({ timezone: 'UTC', personal_channel_owner_id: '', personal_channel_id: '' }),
      listDailySettings: () => rows,
      getHuddleChannel: (id) => ({ bot_banned: id === 'CBANNED' ? 1 : 0, owner_ids: '["UMANAGER"]' }),
      getAdminIds: () => [],
      getScheduledJob: () => null,
      claimScheduledJob: (key) => !claimed.has(key) && Boolean(claimed.add(key)),
      hasDailyUpdateOnDate: () => false,
      getRecentDailyQuestionTexts: () => [],
      recordDailyQuestion: mock.fn(),
      completeScheduledJob: mock.fn(),
      failScheduledJob: mock.fn(),
      ...extra,
    };
  };
  const question = (channelId) => ({
    channel_id: channelId,
    contact_user_id: 'UMANAGER',
    timezone: 'UTC',
    daily_question_enabled: true,
    daily_question_send_time: '00:00',
    daily_update_reminder_enabled: false,
    daily_update_reminder_time: '00:00',
  });
  const run = (store, client) =>
    createRealScheduler({
      store,
      client,
      aiService: { generateDailyQuestion: mock.fn(async () => ({ questionText: 'Q?', questionHash: 'h' })) },
      logger: { error: mock.fn(), warn: mock.fn() },
      environment: { pollIntervalSeconds: 1 },
    });

  it('asks once in each channel, past one that fails, and not in one that is switched off', async () => {
    const store = baseStore(['CBAD', 'CONE', 'CBANNED', 'CTWO'].map(question));
    const posts = [];
    const client = {
      conversations: { open: mock.fn(async () => ({ channel: { id: 'D1' } })) },
      chat: {
        postMessage: mock.fn(async ({ channel }) => {
          if (channel === 'CBAD') {
            throw Object.assign(new Error('no'), { data: { error: 'not_in_channel' } });
          }
          posts.push(channel);
          return { ts: '1.1' };
        }),
      },
    };
    const scheduler = run(store, client);
    await scheduler.tick();
    await scheduler.tick();
    assert.deepEqual(posts, ['D1', 'CONE', 'CTWO'], 'the person who set up CBAD is told, the rest get theirs');
    assert.equal(client.conversations.open.mock.calls[0].arguments[0].users, 'UMANAGER');
  });

  it('stops reminding somebody who no longer runs the channel', async () => {
    const reminder = { ...question('CONE'), daily_question_enabled: false, daily_update_reminder_enabled: true };
    const client = {
      conversations: { open: mock.fn(async () => ({ channel: { id: 'D1' } })) },
      chat: { postMessage: mock.fn(async () => ({ ts: '1.1' })) },
    };
    await run(baseStore([{ ...reminder, contact_user_id: 'UFORMER' }]), client).tick();
    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    await run(baseStore([reminder]), client).tick();
    assert.equal(client.chat.postMessage.mock.callCount(), 1);
  });
});
