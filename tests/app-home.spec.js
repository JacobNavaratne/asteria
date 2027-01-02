import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it, mock } from 'node:test';
import { createHomeHandlers } from '../src/app-home/handlers.js';
import {
  buildDailyQuestionModal,
  buildDailyUpdateModal,
  buildGeneralModal,
  buildHomeAssistantModal,
  buildHuddleChannelModal,
  buildPingGroupModal,
  buildQuestionPreviewModal,
  buildQuestionTestErrorModal,
  buildQuestionTestModal,
  buildReminderModal,
  buildSyncModal,
  buildThreadMessageModal,
  buildWelcomeMessageModal,
} from '../src/app-home/modals.js';
import { buildHomeView, fitHomeView, MORE_PAGES } from '../src/app-home/views.js';
import { createStore } from '../src/database/store.js';

let createdPaths = [];

afterEach(() => {
  for (const databasePath of createdPaths) {
    fs.rmSync(path.dirname(databasePath), { recursive: true, force: true });
  }
  createdPaths = [];
});

function createHandlerTestHarness({
  store,
  aiService,
  botChannelIds = ['Crandom', 'Csecond'],
  publicUrl = '',
  backstage,
}) {
  const handlers = {};
  const app = {
    action: (actionId, handler) => {
      handlers[`action:${actionId}`] = handler;
    },
    view: (callbackId, handler) => {
      handlers[`view:${callbackId}`] = handler;
    },
    options: (actionId, handler) => {
      handlers[`options:${actionId}`] = handler;
    },
    event: (eventName, handler) => {
      handlers[`event:${eventName}`] = handler;
    },
    error: mock.fn(),
    logger: { info: mock.fn(), warn: mock.fn(), error: mock.fn() },
  };
  const botChannels = { list: mock.fn(async () => botChannelIds) };
  const { publishTab, handleHuddleChannelAction } = createHomeHandlers({
    app,
    store,
    aiService,
    botChannels,
    backstage,
    // publicUrl is optional; the harness only needs it for the link assertions.
    environment: { publicUrl },
  });
  return { ...handlers, publishTab, handleHuddleChannelAction, botChannels };
}

function createClient() {
  return {
    users: {
      profile: {
        get: mock.fn(async () => ({
          profile: {
            display_name: 'Jordan',
            image_192: 'https://example.com/avatar-192.png',
          },
        })),
      },
    },
    chat: {
      postMessage: mock.fn(async () => ({ ts: '111.222' })),
    },
    views: {
      publish: mock.fn(async () => ({})),
      open: mock.fn(async () => ({})),
      update: mock.fn(async () => ({})),
    },
    usergroups: {
      list: mock.fn(async () => ({ usergroups: [] })),
    },
  };
}

const logger = { error: mock.fn(), warn: mock.fn(), info: mock.fn() };
const lastView = (client) => client.views.publish.mock.calls.at(-1).arguments[0].view;
const lastText = (client) => JSON.stringify(lastView(client));
const ticked = { selected_options: [{ value: 'enabled' }] };
const richText = (text) => ({
  rich_text_value: {
    type: 'rich_text',
    elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text }] }],
  },
});

describe('App Home daily messages', () => {
  // Cmine is run by UMANAGER, Cother by somebody else, and C123 is the owner's.
  async function setup({ aiService } = {}) {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER', personal_channel_id: 'C123', timezone: 'UTC' });
    store.setAdminIds(['UADMIN']);
    store.upsertHuddleChannel({ channelId: 'C123', name: 'owner', ownerIds: ['UOWNER'] });
    store.upsertHuddleChannel({ channelId: 'Cmine', name: 'mine', ownerIds: ['UMANAGER'] });
    store.upsertHuddleChannel({ channelId: 'Cother', name: 'other', ownerIds: ['USOMEONE'] });
    const handlers = createHandlerTestHarness({ store, aiService, botChannelIds: ['C123', 'Cmine', 'Cother'] });
    const client = createClient();
    const press = (actionId, userId, value) =>
      handlers[`action:${actionId}`]({
        ack: mock.fn(),
        body: { user: { id: userId }, trigger_id: 'T1', actions: [{ action_id: actionId, value }] },
        client,
        logger,
      });
    const submit = async (callbackId, userId, channelId, values) => {
      const ack = mock.fn();
      const view = { id: 'V1', private_metadata: channelId, state: { values } };
      await handlers[`view:${callbackId}`]({ ack, body: { user: { id: userId }, view }, view, client, logger });
      return ack.mock.calls[0].arguments[0];
    };
    return { store, handlers, client, press, submit };
  }

  it('lets a manager write and send an update in their own channel', async () => {
    const { store, client, press, submit } = await setup();
    await press('open_daily_update_modal', 'UMANAGER', 'Cmine');
    const modal = client.views.open.mock.calls[0].arguments[0].view;
    assert.equal(modal.private_metadata, 'Cmine', 'the form remembers its channel');

    await submit('compose_daily_update_submit', 'UMANAGER', 'Cmine', {
      daily_update_main_block: { daily_update_main_text: richText('We shipped it') },
      daily_update_song_block: { daily_update_song_text: { value: 'Song' } },
      daily_update_event_block: { daily_update_event_text: { value: 'Event' } },
    });
    assert(lastText(client).includes('send_daily_update'), 'Send appears once there is something to send');
    assert.equal(client.chat.postMessage.mock.callCount(), 0);

    await press('send_daily_update', 'UMANAGER', 'Cmine');
    assert.equal(client.chat.postMessage.mock.callCount(), 1);
    const post = client.chat.postMessage.mock.calls[0].arguments[0];
    assert.equal(post.channel, 'Cmine');
    assert.equal(post.username, 'Jordan', 'it goes out under the name of whoever sent it');
    assert(post.text.includes('We shipped it'));
    assert(!post.text.includes('subteam'), 'no ping group is needed');
    assert.equal(store.getDraft('Cmine').main_update_text, '');
    const today = new Date().toISOString().slice(0, 10);
    assert.equal(store.hasDailyUpdateOnDate('Cmine', today), true);
    assert.equal(store.hasDailyUpdateOnDate('C123', today), false, 'the other channels still need theirs');
    store.close();
  });

  it('keeps everyone out of channels they do not run, whatever the button or form says', async () => {
    const { store, client, press, submit } = await setup();
    store.saveDraft('Cother', { main_update_text: 'Not yours' });
    for (const userId of ['UMANAGER', 'UMEMBER']) {
      for (const action of [
        'open_daily_update_modal',
        'open_daily_question_modal',
        'open_welcome_message_modal',
        'open_reminder_modal',
        'open_thread_message_modal',
        'open_ping_group_modal',
        'open_question_test_modal',
        'open_general_modal',
        'open_sync_modal',
        'open_home_assistant_modal',
        'send_daily_update',
      ]) {
        await press(action, userId, 'Cother');
      }
      await submit('compose_daily_update_submit', userId, 'Cother', {
        daily_update_main_block: { daily_update_main_text: richText('Hijacked') },
      });
      await submit('edit_welcome_message_submit', userId, 'Cother', {
        welcomer_enabled_block: { welcomer_enabled: ticked },
      });
      await submit('test_daily_question_submit', userId, 'Cother', {});
    }
    assert.equal(client.views.open.mock.callCount(), 0);
    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    assert.equal(store.getDraft('Cother').main_update_text, 'Not yours');
    assert.equal(store.getDailySettings('Cother').welcomer_enabled, false);
    store.close();
  });

  it('lets an admin run any channel, but not see the forms that hold secrets', async () => {
    const { store, client, press } = await setup();
    await press('open_daily_question_modal', 'UADMIN', 'Cother');
    await press('open_ping_group_modal', 'UADMIN', 'Cother');
    await press('open_general_modal', 'UADMIN', '');
    assert.equal(client.views.open.mock.callCount(), 3);
    await press('open_sync_modal', 'UADMIN', '');
    await press('open_home_assistant_modal', 'UADMIN', '');
    assert.equal(client.views.open.mock.callCount(), 3);
    store.close();
  });

  it('only lets an admin choose who gets pinged', async () => {
    const { store, submit } = await setup();
    const group = { ping_group_block: { select_ping_user_group: { selected_option: { value: 'S999' } } } };
    await submit('edit_ping_group_submit', 'UMANAGER', 'Cmine', group);
    assert.equal(store.getDailySettings('Cmine').daily_update_ping_user_group_id, '');
    await submit('edit_ping_group_submit', 'UADMIN', 'Cmine', group);
    assert.equal(store.getDailySettings('Cmine').daily_update_ping_user_group_id, 'S999');
    await submit('edit_ping_group_submit', 'UADMIN', 'Cmine', {});
    assert.equal(store.getDailySettings('Cmine').daily_update_ping_user_group_id, '', 'and take it away again');
    store.close();
  });

  it('does not let a manager ping a crowd by writing the mention out', async () => {
    const { store, client, press } = await setup();
    store.saveDraft('Cmine', { main_update_text: '<!channel> and <!subteam^S777> and @here, hi <@UFRIEND>' });
    await press('send_daily_update', 'UMANAGER', 'Cmine');
    const { text } = client.chat.postMessage.mock.calls[0].arguments[0];
    assert.doesNotMatch(text, /<!|@here/);
    assert(text.includes('<@UFRIEND>'), 'one person can still be mentioned');
    store.close();
  });

  it('does not send twice when Send is pressed twice, even by two people', async () => {
    const { store, client, press } = await setup();
    store.saveDraft('Cmine', { main_update_text: 'Today' });
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    client.chat.postMessage = mock.fn(async () => {
      await gate;
      return { ts: '1.1' };
    });
    const first = press('send_daily_update', 'UMANAGER', 'Cmine');
    await press('send_daily_update', 'UADMIN', 'Cmine');
    assert(lastText(client).includes('still sending'));
    release();
    await first;
    assert.equal(client.chat.postMessage.mock.callCount(), 1);
    store.close();
  });

  it('asks for an update to be written before sending one', async () => {
    const { store, client, press } = await setup();
    await press('send_daily_update', 'UOWNER', 'C123');
    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    assert(lastText(client).includes('Write the update first'));
    store.close();
  });

  it('keeps the draft when Slack refuses the post', async () => {
    const { store, client, press } = await setup();
    store.saveDraft('Cmine', { main_update_text: 'Today' });
    client.chat.postMessage = mock.fn(async () => {
      throw Object.assign(new Error('nope'), { data: { error: 'not_in_channel' } });
    });
    await press('send_daily_update', 'UMANAGER', 'Cmine');
    assert.equal(store.getDraft('Cmine').main_update_text, 'Today');
    assert(lastText(client).includes('I am not in that channel'));
    store.close();
  });

  it('saves each form for its own channel only', async () => {
    const { store, submit } = await setup();
    await submit('edit_daily_question_submit', 'UMANAGER', 'Cmine', {
      daily_question_enabled_block: { daily_question_enabled: ticked },
      daily_question_prompt_block: { daily_question_prompt: { value: 'Ask about sailing.' } },
      daily_question_include_block: { daily_question_include_in_update: { selected_options: [] } },
      daily_question_send_time_block: { daily_question_send_time: { selected_time: '10:30' } },
      daily_question_reply_block: { daily_question_reply_text: { value: 'Answer below' } },
    });
    await submit('edit_welcome_message_submit', 'UMANAGER', 'Cmine', {
      welcomer_enabled_block: { welcomer_enabled: ticked },
      welcome_message_block: { welcome_message_content: richText('Hi {user}') },
      rules_canvas_block: { rules_canvas_url: { value: 'https://rules.example' } },
    });
    await submit('edit_thread_message_submit', 'UMANAGER', 'Cmine', {
      daily_update_thread_toggle_block: { daily_update_thread_enabled: ticked },
      thread_message_block: { thread_message_content: richText('Thread here') },
    });
    const bad = await submit('edit_reminder_submit', 'UMANAGER', 'Cmine', {
      timezone_block: { timezone: { selected_option: { value: 'Mars/Base' } } },
    });
    assert.equal(bad.response_action, 'errors', 'a wrong timezone is pointed out in the form');
    await submit('edit_reminder_submit', 'UMANAGER', 'Cmine', {
      daily_update_reminder_enabled_block: { daily_update_reminder_enabled: ticked },
      daily_update_reminder_time_block: { daily_update_reminder_time: { selected_time: '18:15' } },
      timezone_block: { timezone: { selected_option: { value: 'Europe/London' } } },
    });

    const mine = store.getDailySettings('Cmine');
    assert.equal(mine.daily_question_enabled, true);
    assert.equal(mine.daily_question_prompt, 'Ask about sailing.');
    assert.equal(mine.daily_question_send_time, '10:30');
    assert.equal(mine.daily_question_reply_text, 'Answer below');
    assert.equal(mine.welcomer_enabled, true);
    assert.equal(mine.rules_canvas_url, 'https://rules.example');
    assert.equal(mine.daily_update_thread_enabled, true);
    assert.equal(mine.daily_update_reminder_enabled, true);
    assert.equal(mine.daily_update_reminder_time, '18:15');
    assert.equal(mine.timezone, 'Europe/London');
    assert.equal(mine.contact_user_id, 'UMANAGER', 'the reminder goes to whoever asked for it');
    assert.equal(store.getDailySettings('Cother').daily_question_enabled, false);
    assert.equal(store.getSettings().timezone, 'UTC', 'the general timezone is untouched');
    store.close();
  });

  it('starts tomorrow when something is switched on after its time', async () => {
    const { store, client, submit } = await setup();
    await submit('edit_daily_question_submit', 'UMANAGER', 'Cmine', {
      daily_question_enabled_block: { daily_question_enabled: ticked },
      daily_question_send_time_block: { daily_question_send_time: { selected_time: '00:00' } },
    });
    assert(lastText(client).includes('starts tomorrow'));
    const today = new Date().toISOString().slice(0, 10);
    assert.equal(store.claimScheduledJob(`daily-question:Cmine:${today}`, today), false, 'today is used up');
    store.close();
  });

  it('welcomes people only where it is on, and never Asteria or the people who run it', async () => {
    const { store, handlers, client } = await setup();
    store.updateDailySettings('Cmine', { welcomer_enabled: true, welcome_message_content: 'Hello {user}' });
    const join = (user, channel) =>
      handlers['event:member_joined_channel']({
        event: { user, channel, event_ts: `${user}.${channel}` },
        context: { botUserId: 'UBOT' },
        client,
        logger,
      });
    await join('UNEW', 'Cother');
    await join('UBOT', 'Cmine');
    await join('UMANAGER', 'Cmine');
    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    await join('UNEW', 'Cmine');
    const post = client.chat.postMessage.mock.calls[0].arguments[0];
    assert.equal(post.channel, 'Cmine');
    assert.equal(post.text, 'Hello <@UNEW>');
    store.close();
  });

  it('shows a question without posting it, or posts it in the chosen channel', async () => {
    const generateDailyQuestion = mock.fn(async () => ({ questionText: 'What is new?', questionHash: 'h' }));
    const { store, client, submit } = await setup({ aiService: { generateDailyQuestion } });
    const mode = (value) => ({
      question_test_mode_block: { question_test_mode: { selected_option: { value } } },
    });
    const answered = await submit('test_daily_question_submit', 'UMANAGER', 'Cmine', mode('preview'));
    assert.equal(answered.view.callback_id, 'question_test_working_view', 'Slack is answered before the AI is asked');
    assert(JSON.stringify(client.views.update.mock.calls[0].arguments[0]).includes('What is new?'));
    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    assert.equal(store.getRecentDailyQuestionTexts('Cmine').length, 0);

    await submit('test_daily_question_submit', 'UMANAGER', 'Cmine', mode('send'));
    assert.equal(client.chat.postMessage.mock.calls[0].arguments[0].channel, 'Cmine');
    assert.deepEqual(store.getRecentDailyQuestionTexts('Cmine'), ['What is new?']);
    assert.deepEqual(store.getRecentDailyQuestionTexts('Cother'), []);
    store.close();
  });

  it('puts a fresh question in the update only when asked to, and the last one if the AI fails', async () => {
    const generateDailyQuestion = mock.fn(async () => ({ questionText: 'Fresh?', questionHash: 'h' }));
    const { store, client, press } = await setup({ aiService: { generateDailyQuestion } });
    const send = async () => {
      store.saveDraft('Cmine', { main_update_text: 'Today' });
      await press('send_daily_update', 'UMANAGER', 'Cmine');
      return client.chat.postMessage.mock.calls.at(-1).arguments[0].text;
    };
    assert(!(await send()).includes('Fresh?'));
    assert.equal(generateDailyQuestion.mock.callCount(), 0);

    store.updateDailySettings('Cmine', { daily_question_include_in_daily_update: true });
    assert((await send()).includes('Fresh?'));

    generateDailyQuestion.mock.mockImplementation(async () => {
      throw new Error('AI down');
    });
    assert((await send()).includes('Fresh?'), 'the last one is used');
    store.close();
  });

  it("keeps the owner's OpenCode spend out of everybody else's channel", async () => {
    const { store, client, press } = await setup();
    mock.method(store, 'getOpencodeDay', () => ({ costUsd: 4.2 }));
    for (const channelId of ['C123', 'Cmine']) {
      store.saveDraft(channelId, { main_update_text: 'Today' });
      await press('send_daily_update', 'UOWNER', channelId);
    }
    const [owner, other] = client.chat.postMessage.mock.calls.map((call) => call.arguments[0].text);
    assert(owner.includes('$4.20'));
    assert(!other.includes('$4.20'));
    store.close();
  });

  it('searches the ping groups without asking Slack on every key', async () => {
    const { store, handlers, client, press } = await setup();
    client.usergroups.list = mock.fn(async () => ({
      usergroups: [
        { id: 'S111', name: 'Hack Clubbers', handle: 'clubbers' },
        { id: 'S222', name: 'Leads', handle: 'leads' },
      ],
    }));
    store.updateDailySettings('Cmine', { daily_update_ping_user_group_id: 'S111' });
    await press('open_ping_group_modal', 'UADMIN', 'Cmine');
    const modal = client.views.open.mock.calls[0].arguments[0].view;
    assert.equal(modal.blocks[0].element.initial_option.value, 'S111');
    let found;
    await handlers['options:select_ping_user_group']({
      ack: (options) => {
        found = options;
      },
      payload: { value: 'leads' },
      client,
    });
    assert.deepEqual(
      found.options.map((option) => option.value),
      ['S222'],
    );
    assert.equal(client.usergroups.list.mock.callCount(), 1);
    store.close();
  });

  it('saves the general settings for an admin', async () => {
    const { store, submit } = await setup();
    const values = {
      bot_name_block: { bot_display_name: { value: '  Stella  ' } },
      timezone_block: { timezone: { selected_option: { value: 'Europe/London' } } },
      personal_channel_block: { personal_channel_id: { selected_conversation: 'C456' } },
    };
    await submit('edit_general_submit', 'UMANAGER', '', values);
    assert.equal(store.getSettings().bot_display_name, 'Asteria');
    await submit('edit_general_submit', 'UADMIN', '', values);
    assert.equal(store.getSettings().bot_display_name, 'Stella');
    assert.equal(store.getSettings().personal_channel_id, 'C456');
    store.close();
  });

  it('links recent huddles to their pages, and leaves the link out with no public host', async () => {
    const { store, handlers, client } = await setup();
    store.upsertHuddle({ callId: 'R2', channelId: 'C123', startedAt: 1754213600, endedAt: 1754217200 });
    await handlers.publishTab(client, 'UADMIN', 'more', 'recent');
    assert(lastText(client).includes('<#C123>'));
    assert(!lastText(client).includes('open stats'));
    const linked = createHandlerTestHarness({ store, publicUrl: 'https://asteria.test' });
    await linked.publishTab(client, 'UADMIN', 'more', 'recent');
    assert(lastText(client).includes('<https://asteria.test/R2|open stats>'));
    store.close();
  });
});

describe('App Home tabs and huddle channel controls', () => {
  async function createHarness({ ownerId = 'UOWNER', botChannelIds = ['Crandom', 'Csecond'] } = {}) {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-categories-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: ownerId, timezone: 'UTC' });
    return {
      store,
      handlers: createHandlerTestHarness({ store, botChannelIds }),
      client: createClient(),
    };
  }

  function buttonLabels(blocks) {
    return blocks.flatMap((block) =>
      (block.elements || []).filter((element) => element.action_id).map((element) => element.text.text),
    );
  }

  it('gives each person the tabs they can use, in the same order', async () => {
    const { store, handlers, client } = await createHarness();
    store.setAdminIds(['UADMIN']);
    store.upsertHuddleChannel({ channelId: 'Crandom', ownerIds: ['UMANAGER'] });
    const tabs = async (userId) => {
      await handlers.publishTab(client, userId, 'home');
      return lastView(client)
        .blocks.find((block) => block.block_id === 'navigation')
        .elements.map((element) => element.action_id.replace('navigate_', ''));
    };
    assert.deepEqual(await tabs('UMEMBER'), ['home', 'notifications']);
    assert.deepEqual(await tabs('UMANAGER'), ['home', 'channels', 'notifications']);
    assert.deepEqual(await tabs('UADMIN'), ['home', 'channels', 'notifications', 'more']);
    assert.deepEqual(await tabs('UOWNER'), ['home', 'channels', 'notifications', 'more']);

    await handlers.publishTab(client, 'UADMIN', 'more');
    assert(lastText(client).includes('more/logs'));
    assert(!lastText(client).includes('more/sync'), 'an admin is not offered the pages with secrets');
    await handlers.publishTab(client, 'UADMIN', 'more', 'sync');
    assert.equal(lastView(client).callback_id, 'asteria_home_more', 'nor shown them when asking directly');
    await handlers.publishTab(client, 'UOWNER', 'more');
    assert(lastText(client).includes('more/sync'));
    store.close();
  });

  it('answers every navigation button it draws, including ones from before an update', async () => {
    const { store, handlers, client } = await createHarness();
    await handlers.publishTab(client, 'UOWNER', 'channels', 'daily');
    const buttons = lastView(client)
      .blocks.flatMap((block) => block.elements || [])
      .filter((element) => element.action_id?.startsWith('navigate_'));
    assert(buttons.length >= 6);
    for (const { action_id, value } of [
      ...buttons,
      { action_id: 'navigate_sub_daily_update', value: 'channels/daily-update' },
      { action_id: 'navigate_category_huddles', value: 'huddles' },
    ]) {
      const before = client.views.publish.mock.callCount();
      await handlers['action:/^navigate_/']({
        ack: mock.fn(),
        body: { user: { id: 'UOWNER' }, actions: [{ action_id, value }] },
        client,
      });
      assert.equal(client.views.publish.mock.callCount(), before + 1, action_id);
    }
    store.close();
  });

  it('switches channel from the picker and stays on the same page', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', name: 'random', ownerIds: ['UMANAGER'] });
    store.upsertHuddleChannel({ channelId: 'Csecond', name: 'second', ownerIds: ['UMANAGER'] });
    store.upsertHuddleChannel({ channelId: 'Ctheirs', name: 'theirs', ownerIds: ['USOMEONE'] });
    const pick = (value) =>
      handlers['action:select_channel']({
        ack: mock.fn(),
        body: { user: { id: 'UMANAGER' }, actions: [{ selected_option: { value } }] },
        client,
      });
    await handlers.publishTab(client, 'UMANAGER', 'channels', 'daily');
    assert(lastText(client).includes('*<#Crandom>*'));
    await pick('Csecond');
    assert(lastText(client).includes('*<#Csecond>*'));
    assert.equal(lastView(client).callback_id, 'asteria_home_channels_daily');
    await pick('Ctheirs');
    assert(!lastText(client).includes('Ctheirs'), 'a channel that is not theirs changes nothing');
    store.close();
  });

  it('fits more channels in the picker than one Slack menu holds', async () => {
    const ids = Array.from({ length: 230 }, (_unused, index) => `C${String(index).padStart(4, '0')}`);
    const { store, handlers, client } = await createHarness({ botChannelIds: ids });
    await handlers.publishTab(client, 'UOWNER', 'channels', 'huddles');
    const picker = lastView(client)
      .blocks.flatMap((block) => block.elements || [])
      .find((element) => element.action_id === 'select_channel');
    assert.deepEqual(
      picker.option_groups.map((group) => group.options.length),
      [100, 100, 30],
    );
    assert(picker.initial_option);
    store.close();
  });

  it('shows everyone their own points and place', async () => {
    const { store, handlers, client } = await createHarness();
    store.awardHuddlePoints('UTOP', 30, 'Crandom');
    store.awardHuddlePoints('UMEMBER', 12, 'Crandom');
    await handlers.publishTab(client, 'UMEMBER', 'home');
    assert(lastText(client).includes('You have 12 points'));
    assert(lastText(client).includes('number 2 of 2'));
    await handlers.publishTab(client, 'UNEW', 'home');
    assert(lastText(client).includes('no points yet'));
    store.close();
  });

  it('never repeats a block_id, which Slack rejects with invalid_arguments', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', name: 'random', ownerIds: ['UOWNER'] });
    store.upsertHuddleChannel({ channelId: 'Csecond', name: 'second', ownerIds: ['UOWNER'] });

    store.saveDraft('Crandom', { main_update_text: 'Today' });
    const pages = [
      ['home', ''],
      ['channels', 'huddles'],
      ['channels', 'daily'],
      ['notifications', ''],
      ['more', ''],
      ...MORE_PAGES.map((entry) => ['more', entry.id]),
    ];
    for (const [tab, page] of pages) {
      await handlers.publishTab(client, 'UOWNER', tab, page);
      const { blocks } = lastView(client);
      const ids = blocks.map((block) => block.block_id).filter(Boolean);
      assert.equal(new Set(ids).size, ids.length, `${tab}/${page} repeats a block_id`);
      const elements = blocks.flatMap((block) => [...(block.elements || []), block.accessory].filter(Boolean));
      for (const block of blocks.filter((entry) => entry.type === 'actions')) {
        const actionIds = block.elements.map((element) => element.action_id);
        assert.equal(new Set(actionIds).size, actionIds.length, `${tab}/${page} repeats an action_id`);
        assert(actionIds.length > 0, `${tab}/${page} has an empty row`);
      }
      for (const element of elements.filter((entry) => entry.type === 'button')) {
        assert(element.text.text.length <= 75);
      }
      const primary = elements.filter((entry) => entry.style === 'primary' && !entry.action_id.startsWith('navigate_'));
      assert(primary.length <= 1, `${tab}/${page} has one main button`);
    }
    store.close();
  });

  it('scopes the logs tab to the channels the bot is actually in', async () => {
    const { store, handlers, client } = await createHarness();
    const owner = store.getSettings().personal_channel_owner_id;
    store.recordTriggerLog({ userId: 'U1', action: 'huddle_join', detail: 'Rin', channelId: 'Crandom' });
    store.recordTriggerLog({ userId: 'U2', action: 'huddle_join', detail: 'Rout', channelId: 'Celsewhere' });

    await handlers.publishTab(client, owner, 'more', 'logs');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    const text = JSON.stringify(view);

    assert(text.includes('Rin'), 'shows the huddle in a channel the bot is in');
    assert(!text.includes('Rout'), 'hides the huddle in a channel the bot is not in');
    assert(!text.includes('U2'), 'hides the person from that channel');
    store.close();
  });

  it('shows no logs at all when the bot memberships cannot be verified', async () => {
    const { store, handlers, client } = await createHarness({ botChannelIds: [] });
    const owner = store.getSettings().personal_channel_owner_id;
    store.recordTriggerLog({ userId: 'U1', action: 'huddle_join', detail: 'Rin', channelId: 'Crandom' });

    await handlers.publishTab(client, owner, 'more', 'logs');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;

    assert(!JSON.stringify(view).includes('Rin'), 'never falls back to every channel we know');
    store.close();
  });

  it('keeps the leaderboard to points earned in the bot channels', async () => {
    const { store, handlers, client } = await createHarness();
    const owner = store.getSettings().personal_channel_owner_id;
    store.awardHuddlePoints('Ubotchannel', 30, 'Crandom');
    store.awardHuddlePoints('Ubotchannel', 5, 'Csecond');
    store.awardHuddlePoints('Uelsewhere', 99, 'Celsewhere');

    await handlers.publishTab(client, owner, 'home');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    const text = JSON.stringify(view);

    assert(text.includes('Ubotchannel'), 'shows players from the bot channels');
    assert(text.includes('35'), 'sums their points across the bot channels');
    assert(!text.includes('Uelsewhere'), 'hides players who only show up elsewhere');
    store.close();
  });

  it('gives a random non-owner the leaderboard scoped to the bot channels', async () => {
    const { store, handlers, client } = await createHarness();
    store.awardHuddlePoints('Ubotchannel', 30, 'Crandom');
    store.awardHuddlePoints('Uelsewhere', 99, 'Celsewhere');

    await handlers.publishTab(client, 'USTRANGER', 'home');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    const text = JSON.stringify(view);

    assert(text.includes('Ubotchannel'), 'non-owners still get a leaderboard');
    assert(!text.includes('Uelsewhere'), 'but only for the channels the bot is in');
    store.close();
  });

  it('explains an empty leaderboard when the bot memberships cannot be checked', async () => {
    const { handlers, client } = await createHarness({ botChannelIds: [] });

    await handlers.publishTab(client, 'UOWNER', 'home');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;

    assert(JSON.stringify(view).includes("couldn't check which channels I'm in"), 'says why it is empty');
  });

  it('only shows a channel owner the channels they own', async () => {
    const { store, handlers, client } = await createHarness({
      botChannelIds: ['Cmine', 'Ctheirs', 'Cunconfigured'],
    });
    store.upsertHuddleChannel({ channelId: 'Cmine', ownerIds: ['UOTHER'] });
    store.upsertHuddleChannel({ channelId: 'Ctheirs', ownerIds: ['USOMEONE'] });
    store.upsertHuddle({ callId: 'R1', channelId: 'Cunconfigured', startedAt: 1000 });

    await handlers.publishTab(client, 'UOTHER', 'channels', 'huddles');
    let viewText = JSON.stringify(client.views.publish.mock.calls.at(-1).arguments[0].view);
    assert(viewText.includes('Cmine'), 'sees their own channel');
    assert(!viewText.includes('Ctheirs'), 'never sees a channel they do not own');

    await handlers.publishTab(client, 'UOWNER', 'channels', 'huddles');
    viewText = JSON.stringify(client.views.publish.mock.calls.at(-1).arguments[0].view);
    assert(viewText.includes('Ctheirs'), 'the app owner sees every tracked channel');
    assert(viewText.includes('Cunconfigured'), 'including ones nobody configured yet');
    store.close();
  });

  it('renders per-channel status and controls', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', ownerIds: ['UOWNER'] });

    await handlers.publishTab(client, 'UOWNER', 'channels', 'huddles');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    const actionIds = view.blocks
      .flatMap((block) => (block.elements || []).map((element) => element.action_id))
      .filter(Boolean);
    assert(actionIds.includes('huddle_channel_configure_Crandom'));
    assert(actionIds.includes('huddle_channel_toggle_tracking_Crandom'));
    assert(!actionIds.some((id) => id.startsWith('huddle_channel_resume')), 'no resume while not paused');
    assert(lastText(client).includes('Managers: <@UOWNER>'), 'shows who runs the channel');

    store.setHuddleChannelFlag('Crandom', 'paused_until', Math.floor(Date.now() / 1000) + 600);
    await handlers.publishTab(client, 'UOWNER', 'channels', 'huddles');
    assert(lastText(client).includes('huddle_channel_resume_Crandom'));
    store.close();
  });

  it('toggles tracking and resumes from the app home, logging each change', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', ownerIds: ['UOWNER'] });

    await handlers.handleHuddleChannelAction('toggle_tracking', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Crandom' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Crandom').enabled, 0, 'tracking off');

    store.setHuddleChannelFlag('Crandom', 'paused_until', Math.floor(Date.now() / 1000) + 600);
    await handlers.handleHuddleChannelAction('resume', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Crandom' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Crandom').paused_until, 0, 'resumed');

    const logs = store.listTriggerLog(50, ['Crandom']);
    const configLogs = logs.filter((entry) => entry.action === 'huddle_channel_config');
    assert.equal(configLogs.length, 2, 'every change is logged');
    assert.equal(configLogs[0].user_id, 'UOWNER');
    assert(configLogs.some((entry) => entry.detail.includes('tracking off')));
    assert(configLogs.some((entry) => entry.detail.includes('resumed')));
    store.close();
  });

  it('lets a channel owner configure their own channel but nobody else', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Cmine', ownerIds: ['UOTHER'] });
    store.upsertHuddleChannel({ channelId: 'Ctheirs', ownerIds: ['USOMEONE'] });

    await handlers.handleHuddleChannelAction('toggle_tracking', {
      ack: mock.fn(),
      body: { user: { id: 'UOTHER' }, actions: [{ value: 'Cmine' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Cmine').enabled, 0, 'a channel owner can pause their own tracking');

    await handlers.handleHuddleChannelAction('toggle_tracking', {
      ack: mock.fn(),
      body: { user: { id: 'UOTHER' }, actions: [{ value: 'Ctheirs' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Ctheirs').enabled, 1, 'but not touch a channel they do not own');

    await handlers.handleHuddleChannelAction('toggle_tracking', {
      ack: mock.fn(),
      body: { user: { id: 'USTRANGER' }, actions: [{ value: 'Cmine' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Cmine').enabled, 0, 'a stranger changes nothing');

    const configLogs = store
      .listTriggerLog(50, ['Cmine', 'Ctheirs'])
      .filter((e) => e.action === 'huddle_channel_config');
    assert.equal(configLogs.length, 1, 'only the permitted change is logged');
    assert.equal(configLogs[0].user_id, 'UOTHER');
    store.close();
  });

  it('saves owners and toggles from the config modal and logs it', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', ownerIds: [], enabled: true, autoReplies: true });

    await handlers['view:huddle_channel_config_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOWNER' },
        view: {
          private_metadata: 'Crandom',
          state: {
            values: {
              huddle_channel_owners_block: {
                huddle_channel_owners_value: { selected_users: ['UOTHER', 'UTHIRD'] },
              },
              huddle_channel_tracking_block: {
                huddle_channel_tracking_value: { selected_option: { value: 'off' } },
              },
              huddle_channel_replies_block: {
                huddle_channel_replies_value: { selected_option: { value: 'off' } },
              },
              huddle_channel_restrict_block: {
                huddle_channel_restrict_value: { selected_option: { value: 'owners' } },
              },
              huddle_channel_condensed_block: {
                huddle_channel_condensed_value: { selected_option: { value: 'on' } },
              },
              huddle_channel_pause_block: {
                huddle_channel_pause_value: { selected_option: { value: '15' } },
              },
            },
          },
        },
      },
      client,
    });

    const row = store.getHuddleChannel('Crandom');
    assert.deepEqual(JSON.parse(row.owner_ids), ['UOTHER', 'UTHIRD']);
    assert.equal(row.condensed_review, 1);
    assert.equal(row.enabled, 0);
    assert.equal(row.auto_replies, 0);
    assert.equal(row.restrict_triggers, 1);
    assert(row.paused_until > Math.floor(Date.now() / 1000), 'paused for 15 minutes');

    const log = store.listTriggerLog(50, ['Crandom']).find((entry) => entry.action === 'huddle_channel_config');
    assert(log.detail.includes('owners set to <@UOTHER> <@UTHIRD>'));
    assert(log.detail.includes('tracking off'));
    assert(log.detail.includes('paused'));
    store.close();
  });

  it('asks only the managers who were just added about backstage', async () => {
    const { store, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', ownerIds: ['UOWNER', 'UOLD'] });
    const ask = mock.fn(async () => true);
    const handlers = createHandlerTestHarness({ store, backstage: { ask } });
    const state = {
      values: { huddle_channel_owners_block: { huddle_channel_owners_value: { selected_users: ['UOLD', 'UNEW'] } } },
    };
    await handlers['view:huddle_channel_config_submit']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, view: { private_metadata: 'Crandom', state } },
      client,
    });
    assert.deepEqual(
      ask.mock.calls.map((call) => call.arguments[0]),
      [{ userId: 'UNEW', managedChannelId: 'Crandom', addedBy: 'UOWNER' }],
    );
    store.close();
  });

  it('takes a list link, a picked channel and a city instead of ids', async () => {
    const { store, handlers, client } = await createHarness();
    const values = {
      sync_slack_list_id_block: {
        sync_slack_list_id: { value: 'https://example.slack.com/lists/T0ABC/F0C37D72NNM?record_id=Rec1' },
      },
      sync_notification_channel_id_block: { sync_notification_channel_id: { selected_conversation: 'C999' } },
    };
    await handlers['view:edit_sync_submit']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, view: { state: { values } } },
      client,
    });
    assert.equal(store.getSyncSettings().slack_list_id, 'F0C37D72NNM');
    assert.equal(store.getSyncSettings().notification_channel_id, 'C999');

    const ack = mock.fn();
    await handlers['options:timezone']({ ack, payload: { value: 'new york' } });
    assert.deepEqual(ack.mock.calls[0].arguments[0].options, [
      { text: { type: 'plain_text', text: 'America/New York' }, value: 'America/New_York' },
    ]);
    store.close();
  });

  it('tells the user when Slack refuses to open the settings dialog', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Cmine', ownerIds: ['UOWNER'] });
    client.views.open = mock.fn(async () => {
      const error = new Error('An API error occurred: invalid_arguments');
      error.data = { error: 'invalid_arguments' };
      throw error;
    });

    await handlers.handleHuddleChannelAction('configure', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Cmine' }], trigger_id: 'T1' },
      client,
    });

    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    assert(
      JSON.stringify(view).includes("Couldn't open the settings dialog"),
      'says so in the app home instead of appearing to do nothing',
    );
    store.close();
  });

  it('never builds a select option that Slack would reject', () => {
    const settings = { timezone: 'UTC', daily_question_send_time: '09:00' };
    const modals = {
      huddleChannel: buildHuddleChannelModal({
        channel: {
          channelId: 'C1',
          name: 'x',
          ownerIds: ['U1'],
          enabled: true,
          autoReplies: true,
          restrictTriggers: false,
          pausedUntil: 0,
        },
      }),
      dailyUpdate: buildDailyUpdateModal({ draft: '' }),
      dailyQuestion: buildDailyQuestionModal({ settings }),
      reminder: buildReminderModal({ settings }),
      general: buildGeneralModal({ settings }),
      sync: buildSyncModal({ settings: { enabled: true } }),
      homeAssistant: buildHomeAssistantModal({ settings }),
      threadMessage: buildThreadMessageModal({ settings }),
      welcomeMessage: buildWelcomeMessageModal({ settings }),
      pingGroup: buildPingGroupModal({}),
      questionTest: buildQuestionTestModal(),
      questionPreview: buildQuestionPreviewModal({ questionText: 'q' }),
      questionTestError: buildQuestionTestErrorModal({ text: 'e' }),
    };

    for (const [name, view] of Object.entries(modals)) {
      assert(view.title.text.length <= 24, `${name}: Slack allows 24 characters in a title`);
      for (const block of view.blocks || []) {
        const element = block.element;
        if (!element) {
          continue;
        }
        if (element.type === 'checkboxes') {
          assert.equal(block.optional, true, `${name}/${block.block_id}: Slack would refuse an unticked box`);
        }
        const preselected = [element.initial_option, ...(element.initial_options || [])].filter(Boolean);
        for (const option of preselected) {
          assert(option.text?.text, `${name}/${block.block_id}: ${element.type} initial option has text`);
        }
        for (const option of element.options || []) {
          assert(option.text?.text, `${name}/${block.block_id}: ${element.type} option has text`);
        }
      }
    }
  });

  it('opens the config modal with the current settings for a permitted user only', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Cmine', ownerIds: ['UOTHER'], autoReplies: false });

    await handlers.handleHuddleChannelAction('configure', {
      ack: mock.fn(),
      body: { user: { id: 'UOTHER' }, actions: [{ value: 'Cmine' }], trigger_id: 'T1' },
      client,
    });
    const modal = client.views.open.mock.calls.at(-1).arguments[0].view;
    assert.equal(modal.callback_id, 'huddle_channel_config_submit');
    assert.equal(modal.private_metadata, 'Cmine');
    const modalText = JSON.stringify(modal);
    assert(modalText.includes('UOTHER'), 'prefilled with the current owners');
    assert(modalText.includes('Managers only'), 'can restrict triggers to managers');

    // Slack rejects the whole modal with invalid_arguments ("missing required field: text
    // [json-pointer:/view/blocks/N/element/initial_option]") and nothing opens, so every
    // pre-selected option has to be a real option object.
    const selects = modal.blocks.filter((block) => block.element?.type === 'static_select');
    assert.equal(selects.length, 6, 'the modal has six selects');
    assert(
      selects.some((select) => select.block_id === 'huddle_channel_trigger_words_block'),
      'the master switch for trigger words is in the modal',
    );
    for (const select of selects) {
      const { initial_option: initial, options } = select.element;
      assert(initial, `${select.block_id} has an initial option`);
      assert.deepEqual(
        initial,
        options.find((option) => option.value === initial.value),
        `${select.block_id} initial_option matches a real option, text included`,
      );
      assert.equal(initial.text.type, 'plain_text');
      assert(initial.text.text, `${select.block_id} initial_option has text`);
    }

    const modalsBefore = client.views.open.mock.callCount();
    await handlers.handleHuddleChannelAction('configure', {
      ack: mock.fn(),
      body: { user: { id: 'USTRANGER' }, actions: [{ value: 'Cmine' }], trigger_id: 'T2' },
      client,
    });
    assert.equal(client.views.open.mock.callCount(), modalsBefore, 'a stranger gets no modal');
    store.close();
  });

  it('switches trigger words off and saves the advanced per-trigger menu', async () => {
    const { store, handlers, client } = await createHarness({ botChannelIds: ['Cmine', 'Csecond'] });
    store.upsertHuddleChannel({ channelId: 'Cmine', ownerIds: ['UOTHER'] });
    store.saveBotTrigger({
      name: 'hello',
      triggerWords: ['hello there'],
      scope: 'anywhere',
      responseChoices: ['hi'],
      enabled: true,
    });
    store.saveBotTrigger({
      name: 'bye',
      triggerWords: ['bye now'],
      scope: 'anywhere',
      responseChoices: ['bye'],
      enabled: true,
    });
    const [hello, bye] = store.listBotTriggers();

    // The master switch lives in the config modal.
    await handlers['view:huddle_channel_config_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOTHER' },
        view: {
          private_metadata: 'Cmine',
          state: {
            values: {
              // Saving the form rewrites every field it owns, managers included,
              // so the submit has to carry the owners back as they were.
              huddle_channel_owners_block: {
                huddle_channel_owners_value: { selected_users: ['UOTHER'] },
              },
              huddle_channel_trigger_words_block: {
                huddle_channel_trigger_words_value: { selected_option: { value: 'off' } },
              },
            },
          },
        },
      },
      client,
    });
    assert.equal(store.getHuddleChannel('Cmine').triggers_enabled, 0, 'trigger words + responses off');
    const configLog = store.listTriggerLog(50, ['Cmine']).find((entry) => entry.action === 'huddle_channel_config');
    assert(configLog.detail.includes('trigger words + responses off'), configLog.detail);

    // The advanced menu shows one tick box per trigger, all ticked by default.
    await handlers.handleHuddleChannelAction('triggers', {
      ack: mock.fn(),
      body: { user: { id: 'UOTHER' }, actions: [{ value: 'Cmine' }], trigger_id: 'T9' },
      client,
    });
    const modal = client.views.open.mock.calls.at(-1).arguments[0].view;
    assert.equal(modal.callback_id, 'huddle_channel_triggers_submit');
    assert.equal(modal.private_metadata, 'Cmine');
    const checkboxes = modal.blocks.find((block) => block.element?.type === 'checkboxes');
    assert.equal(checkboxes.element.options.length, 2, 'one box per configured trigger');
    assert.equal(checkboxes.element.initial_options.length, 2, 'both ticked until a manager unticks one');

    const modalsBefore = client.views.open.mock.callCount();
    await handlers.handleHuddleChannelAction('triggers', {
      ack: mock.fn(),
      body: { user: { id: 'USTRANGER' }, actions: [{ value: 'Cmine' }], trigger_id: 'T10' },
      client,
    });
    assert.equal(client.views.open.mock.callCount(), modalsBefore, 'a stranger gets no menu');

    await handlers['view:huddle_channel_triggers_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOTHER' },
        view: {
          private_metadata: 'Cmine',
          state: {
            values: {
              channel_triggers_block: {
                channel_triggers_value: { selected_options: [{ value: String(bye.id) }] },
              },
            },
          },
        },
      },
      client,
    });
    const overrides = store.listChannelTriggerOverrides('Cmine');
    assert.deepEqual(
      overrides,
      [
        { triggerId: hello.id, enabled: false },
        { triggerId: bye.id, enabled: true },
      ],
      'the unticked trigger is switched off for this channel only',
    );
    assert.deepEqual(store.listChannelTriggerOverrides('Csecond'), [], 'another channel is untouched');

    const triggerLog = store.listTriggerLog(50, ['Cmine']).find((entry) => entry.action === 'huddle_channel_triggers');
    assert(triggerLog, 'the change is logged');
    assert(triggerLog.detail.includes('off: hello'), triggerLog.detail);
    store.close();
  });
});

describe('Huddle notification settings in App Home', () => {
  async function setup() {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-notify-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER', timezone: 'UTC' });
    store.upsertHuddleChannel({ channelId: 'Crandom', name: 'random', isPrivate: false });
    const handlers = createHandlerTestHarness({ store, botChannelIds: ['Crandom', 'Csecond'] });
    const client = createClient();
    return { store, handlers, client };
  }

  it('lets anyone open their notifications tab and see their subscriptions', async () => {
    const { store, handlers, client } = await setup();
    store.upsertHuddleSubscription({
      userId: 'USTRANGER',
      channelId: 'Crandom',
      mode: 'both',
      message: 'come join',
    });

    await handlers.publishTab(client, 'USTRANGER', 'notifications');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    assert.equal(view.callback_id, 'asteria_home_notifications');
    const text = JSON.stringify(view);
    assert(text.includes('<#Crandom>'), 'lists the subscribed channel');
    assert(text.includes('Thread ping + DM'), 'lists the delivery mode');
    assert(text.includes('come join'), 'lists the custom message');
    assert(text.includes('open_huddle_notification_modal'), 'offers add notifications');
    assert(text.includes('huddle_sub_edit_Crandom'), 'offers changing an existing subscription');
    assert(text.includes('huddle_sub_remove_Crandom'), 'offers turning it off');
    store.close();
  });

  it('opens the modal, saves a subscription and removes it', async () => {
    const { store, handlers, client } = await setup();

    await handlers['action:open_huddle_notification_modal']({
      ack: mock.fn(),
      body: { user: { id: 'USTRANGER' }, trigger_id: 'T1', actions: [{ action_id: 'open_huddle_notification_modal' }] },
      client,
      logger: { error: mock.fn() },
    });
    const modal = client.views.open.mock.calls.at(-1).arguments[0].view;
    assert.equal(modal.callback_id, 'huddle_notification_submit');
    assert(modal.blocks.some((block) => block.block_id === 'huddle_sub_channel_block'));
    assert(JSON.stringify(modal).includes('#random'), 'offers the public channel');
    assert(!JSON.stringify(modal).includes('Csecond'), 'does not offer unknown/private channels to a non-manager');

    await handlers['view:huddle_notification_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'USTRANGER' },
        view: {
          state: {
            values: {
              huddle_sub_channel_block: { huddle_sub_channel: { selected_option: { value: 'Crandom' } } },
              huddle_sub_mode_block: { huddle_sub_mode: { selected_option: { value: 'dm' } } },
              huddle_sub_message_block: { huddle_sub_message: { value: '  jump in!  ' } },
            },
          },
        },
      },
      client,
      logger: { error: mock.fn() },
    });
    const saved = store.listHuddleSubscriptionsForUser('USTRANGER');
    assert.equal(saved.length, 1);
    assert.equal(saved[0].channelId, 'Crandom');
    assert.equal(saved[0].mode, 'dm');
    assert.equal(saved[0].message, 'jump in!');
    assert(JSON.stringify(client.views.publish.mock.calls.at(-1).arguments[0].view).includes('saved for <#Crandom>'));

    await handlers['action:/^huddle_sub_remove_/']({
      ack: mock.fn(),
      body: { user: { id: 'USTRANGER' }, actions: [{ action_id: 'huddle_sub_remove_Crandom', value: 'Crandom' }] },
      client,
    });
    assert.equal(store.listHuddleSubscriptionsForUser('USTRANGER').length, 0);
    store.close();
  });

  it('lets a member pick a private channel they are in, and nobody else', async () => {
    const { store, handlers, client } = await setup();
    store.upsertHuddleChannel({ channelId: 'Csecret', name: 'secret', isPrivate: true });
    store.upsertHuddleChannel({ channelId: 'Cother', name: 'other', isPrivate: true });
    client.conversations = {
      info: mock.fn(async ({ channel }) => ({
        channel: { id: channel, is_private: channel === 'Csecret' || channel === 'Cother' },
      })),
      members: mock.fn(async ({ channel }) => ({
        members: channel === 'Csecret' ? ['USTRANGER'] : channel === 'Cother' ? ['UOTHER'] : [],
      })),
    };

    await handlers['action:open_huddle_notification_modal']({
      ack: mock.fn(),
      body: { user: { id: 'USTRANGER' }, trigger_id: 'T1', actions: [{ action_id: 'open_huddle_notification_modal' }] },
      client,
      logger: { error: mock.fn() },
    });
    let modalText = JSON.stringify(client.views.open.mock.calls.at(-1).arguments[0].view);
    assert(modalText.includes('#secret'), 'a member can pick a private channel they are in');
    assert(!modalText.includes('#other'), 'but not a private channel they are not in');

    await handlers['action:open_huddle_notification_modal']({
      ack: mock.fn(),
      body: { user: { id: 'UOTHER' }, trigger_id: 'T2', actions: [{ action_id: 'open_huddle_notification_modal' }] },
      client,
      logger: { error: mock.fn() },
    });
    modalText = JSON.stringify(client.views.open.mock.calls.at(-1).arguments[0].view);
    assert(modalText.includes('#other'), 'the other member sees their private channel');
    assert(!modalText.includes('#secret'), 'and not one they are not in');
    store.close();
  });

  it('rejects saving a channel the person cannot pick', async () => {
    const { store, handlers, client } = await setup();

    await handlers['view:huddle_notification_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'USTRANGER' },
        view: {
          state: {
            values: {
              huddle_sub_channel_block: { huddle_sub_channel: { selected_option: { value: 'Cvanished' } } },
              huddle_sub_mode_block: { huddle_sub_mode: { selected_option: { value: 'thread' } } },
            },
          },
        },
      },
      client,
      logger: { error: mock.fn() },
    });
    assert.equal(store.listHuddleSubscriptionsForUser('USTRANGER').length, 0);
    assert(JSON.stringify(client.views.publish.mock.calls.at(-1).arguments[0].view).includes('not available'));
    store.close();
  });
});

describe('App Home robustness', () => {
  it('splits long log lists into Slack-safe sections instead of rejecting the view', () => {
    const logs = Array.from({ length: 40 }, (_, index) => ({
      created_at: '2026-12-29 12:00:00',
      user_id: 'U1',
      action: 'huddle_channel_config',
      channel_id: 'C1',
      detail: `${index} ${'x'.repeat(120)}`,
    }));
    const view = buildHomeView({
      tab: 'more',
      page: 'logs',
      settings: { timezone: 'UTC', personal_channel_owner_id: 'UOWNER' },
      syncSettings: {},
      draft: null,
      questionPreview: '',
      recentQuestions: [],
      notice: '',
      isOwner: true,
      isAdmin: true,
      leaderboard: [],
      logs,
    });
    const sections = view.blocks.filter((block) => block.type === 'section');
    assert(sections.length > 1, 'long logs become multiple section blocks');
    for (const block of sections) {
      assert(block.text.text.length <= 3000, 'every section stays under the 3000 character cap');
    }
    assert(view.blocks.length <= 100, 'and the view stays under the block cap');
  });

  it('logs a Slack view rejection instead of throwing out of the handler', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });
    const client = createClient();
    client.views.publish = mock.fn(async () => {
      const error = new Error('An API error occurred: invalid_blocks');
      error.data = { error: 'invalid_blocks' };
      throw error;
    });
    const handlers = createHandlerTestHarness({ store });
    const ok = await handlers.publishTab(client, 'UOWNER', 'channels', 'daily');
    assert.equal(ok, false, 'failure is returned, not thrown');
    store.close();
  });

  it('says so when there is no channel to show', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER', timezone: 'UTC' });
    const client = createClient();
    const harness = createHandlerTestHarness({ store, botChannelIds: [] });
    await harness.publishTab(client, 'UOWNER', 'channels', 'daily');
    assert(lastText(client).includes('No channels yet'));
    store.close();
  });
});

describe('App Home: things that used to go wrong once more people used it', () => {
  async function setup({ botChannelIds = ['Crandom', 'Csecond', 'C123'] } = {}) {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-home-scale-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      timezone: 'UTC',
    });
    store.updateDailySettings('C123', { daily_update_ping_user_group_id: 'S123' });
    return { store, handlers: createHandlerTestHarness({ store, botChannelIds }), client: createClient() };
  }

  const lastHome = (client) => client.views.publish.mock.calls.at(-1).arguments[0].view;

  it('removes the person who pressed Opt out, whoever the button says it was for', async () => {
    const { store, handlers, client } = await setup();
    client.usergroups.users = {
      list: mock.fn(async () => ({ users: ['UVICTIM', 'UPRESSER'] })),
      update: mock.fn(async () => ({})),
    };
    client.chat.postEphemeral = mock.fn(async () => ({}));
    client.conversations = { open: mock.fn(async () => ({ channel: { id: 'D1' } })) };

    await handlers['action:opt_out_of_dag']({
      ack: mock.fn(),
      // A button whose value was written for somebody else.
      body: {
        user: { id: 'UPRESSER' },
        channel: { id: 'C123' },
        actions: [{ value: JSON.stringify({ userId: 'UVICTIM', userGroupId: 'S123' }) }],
      },
      client,
      logger: { error: mock.fn(), warn: mock.fn(), info: mock.fn() },
    });

    assert.equal(store.hasGroupOptOut({ userId: 'UVICTIM', userGroupId: 'S123' }), false);
    assert.equal(store.hasGroupOptOut({ userId: 'UPRESSER', userGroupId: 'S123' }), true);
    assert.equal(client.usergroups.users.update.mock.callCount(), 1);
    assert.equal(client.usergroups.users.update.mock.calls[0].arguments[0].users, 'UVICTIM');
    store.close();
  });

  it('adds two people who join in the same moment, and loses neither', async () => {
    const { addUserToUserGroup } = await import('../src/services/slack.js');
    let members = ['UFIRST'];
    const client = {
      usergroups: {
        users: {
          list: mock.fn(async () => {
            const snapshot = [...members];
            await new Promise((resolve) => setTimeout(resolve, 5));
            return { users: snapshot };
          }),
          update: mock.fn(async ({ users }) => {
            members = users.split(',');
            return {};
          }),
        },
      },
    };

    await Promise.all([addUserToUserGroup(client, 'S9', 'UA'), addUserToUserGroup(client, 'S9', 'UB')]);

    assert.deepEqual([...members].sort(), ['UA', 'UB', 'UFIRST']);
  });

  it('does not tell a new member they were added when the add failed', async () => {
    const { store, handlers, client } = await setup();
    store.updateDailySettings('C123', { welcomer_enabled: true, welcome_message_content: 'Welcome!' });
    client.usergroups.users = {
      list: mock.fn(async () => {
        throw new Error('permission_denied');
      }),
      update: mock.fn(async () => ({})),
    };
    client.chat.postEphemeral = mock.fn(async () => ({}));

    await handlers['event:member_joined_channel']({
      event: { user: 'UNEW', channel: 'C123', event_ts: '1.1' },
      client,
      logger: { error: mock.fn() },
    });

    assert.equal(client.chat.postMessage.mock.callCount(), 1, 'the welcome still goes out');
    assert.equal(client.chat.postEphemeral.mock.callCount(), 0);
    store.close();
  });

  it('turns tracking off on the first press for a channel nobody has configured yet', async () => {
    const { store, handlers, client } = await setup();
    assert.equal(store.getHuddleChannel('Crandom'), null);

    await handlers.handleHuddleChannelAction('toggle_tracking', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Crandom' }] },
      client,
    });

    assert.equal(store.getHuddleChannel('Crandom').enabled, 0);
    const log = store.listTriggerLog(5, ['Crandom']).find((entry) => entry.action === 'huddle_channel_config');
    assert(log.detail.includes('tracking off'), log.detail);
    store.close();
  });

  it('leaves a running pause alone when the dialog is saved for something else', async () => {
    const { store, handlers, client } = await setup();
    const until = Math.floor(Date.now() / 1000) + 40 * 60;
    store.upsertHuddleChannel({ channelId: 'Crandom', ownerIds: ['UOWNER'], pausedUntil: until });

    const modal = buildHuddleChannelModal({
      channel: { channelId: 'Crandom', enabled: true, autoReplies: true, pausedUntil: until, ownerIds: ['UOWNER'] },
    });
    const pause = modal.blocks.find((block) => block.block_id === 'huddle_channel_pause_block').element;
    assert.equal(pause.initial_option.value, 'keep');

    await handlers['view:huddle_channel_config_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOWNER' },
        view: {
          private_metadata: 'Crandom',
          state: {
            values: {
              huddle_channel_owners_block: { huddle_channel_owners_value: { selected_users: ['UOWNER'] } },
              huddle_channel_pause_block: { huddle_channel_pause_value: { selected_option: pause.initial_option } },
            },
          },
        },
      },
      view: { private_metadata: 'Crandom' },
      client,
    });

    assert.equal(store.getHuddleChannel('Crandom').paused_until, until);
    store.close();
  });

  it('offers no Keep option when nothing is paused', () => {
    const modal = buildHuddleChannelModal({ channel: { channelId: 'Crandom', enabled: true, ownerIds: [] } });
    const pause = modal.blocks.find((block) => block.block_id === 'huddle_channel_pause_block').element;
    assert.equal(pause.initial_option.value, '0');
    assert(!pause.options.some((option) => option.value === 'keep'));
  });

  it('never sends a saved token or secret back to the screen, and keeps it when the box is left blank', async () => {
    const { store, handlers, client } = await setup();
    store.updateSettings({ home_assistant_url: 'https://ha.example', home_assistant_token: 'ha-secret-token' });
    store.updateSyncSettings({ todoist_api_token: 'todoist-secret-token', webhook_secret: 'hook-secret-value' });

    await handlers.publishTab(client, 'UOWNER', 'more', 'sync');
    assert(!JSON.stringify(lastHome(client)).includes('todoist-secret-token'));
    assert(!JSON.stringify(lastHome(client)).includes('hook-secret-value'));
    await handlers.publishTab(client, 'UOWNER', 'more', 'home-assistant');
    assert(!JSON.stringify(lastHome(client)).includes('ha-secret-token'));

    await handlers['view:edit_sync_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOWNER' },
        view: {
          state: {
            values: {
              sync_todoist_api_token_block: { sync_todoist_api_token: { value: null } },
              sync_webhook_secret_block: { sync_webhook_secret: { value: '' } },
              sync_slack_list_id_block: { sync_slack_list_id: { value: 'F123' } },
            },
          },
        },
      },
      client,
    });
    assert.equal(store.getSyncSettings().todoist_api_token, 'todoist-secret-token');
    assert.equal(store.getSyncSettings().webhook_secret, 'hook-secret-value');
    assert.equal(store.getSyncSettings().slack_list_id, 'F123');

    await handlers['view:edit_home_assistant_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOWNER' },
        view: {
          state: {
            values: {
              home_assistant_url_block: { home_assistant_url: { value: 'https://ha2.example' } },
              home_assistant_token_block: { home_assistant_token: { value: null } },
            },
          },
        },
      },
      client,
    });
    assert.equal(store.getSettings().home_assistant_token, 'ha-secret-token');
    assert.equal(store.getSettings().home_assistant_url, 'https://ha2.example');

    await handlers['view:edit_home_assistant_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOWNER' },
        view: { state: { values: { home_assistant_token_block: { home_assistant_token: { value: 'new-token' } } } } },
      },
      client,
    });
    assert.equal(store.getSettings().home_assistant_token, 'new-token');
    store.close();
  });

  it('trims a view Slack would refuse instead of publishing nothing', async () => {
    const { store, handlers, client } = await setup();
    store.saveDraft('C123', { main_update_text: 'x'.repeat(9000) });
    await handlers.publishTab(client, 'UOWNER', 'channels', 'daily');
    for (const block of lastHome(client).blocks) {
      if (block.type === 'section' && block.text) {
        assert(block.text.text.length <= 3000, `section of ${block.text.text.length} characters`);
      }
    }

    const many = fitHomeView({
      type: 'home',
      blocks: Array.from({ length: 240 }, (_unused, index) => ({
        type: 'section',
        text: { type: 'mrkdwn', text: `row ${index}` },
      })),
    });
    assert.equal(many.blocks.length, 100);
    assert(many.blocks.at(-1).elements[0].text.includes('141 more'));
    store.close();
  });

  it('keeps a busy Channels tab inside the block limit', async () => {
    const ids = Array.from({ length: 60 }, (_unused, index) => `C${String(index).padStart(4, '0')}`);
    const { store, handlers, client } = await setup({ botChannelIds: ids });
    for (const id of ids) {
      store.upsertHuddleChannel({ channelId: id, name: `chan-${id}`, ownerIds: ['UOWNER'] });
    }
    await handlers.publishTab(client, 'UOWNER', 'channels', 'huddles');
    assert(lastHome(client).blocks.length <= 100, `${lastHome(client).blocks.length} blocks`);
    store.close();
  });

  it('opens the App Home on the tab the person was last on', async () => {
    const { store, handlers, client } = await setup();
    await handlers['event:app_home_opened']({ event: { tab: 'home', user: 'UOWNER' }, client });
    assert.equal(lastHome(client).callback_id, 'asteria_home_home');

    await handlers.publishTab(client, 'UOWNER', 'channels', 'daily');
    const daily = lastHome(client).callback_id;
    await handlers['event:app_home_opened']({ event: { tab: 'home', user: 'UOWNER' }, client });
    assert.equal(lastHome(client).callback_id, daily);
    assert.equal(daily, 'asteria_home_channels_daily');
    store.close();
  });

  it('does not read the whole huddle table to draw a tab that shows no huddles', async () => {
    const { store, handlers, client } = await setup();
    const listHuddles = mock.method(store, 'listHuddles');
    const listRecent = mock.method(store, 'listRecentHuddles');
    const passthrough = mock.method(store, 'listPassthroughRequests');

    await handlers.publishTab(client, 'UOWNER', 'more', 'general');
    await handlers.publishTab(client, 'UMEMBER', 'home');
    assert.equal(listHuddles.mock.callCount(), 0);
    assert.equal(listRecent.mock.callCount(), 0);
    assert.equal(passthrough.mock.callCount(), 0);

    await handlers.publishTab(client, 'UOWNER', 'more', 'recent');
    assert.equal(listHuddles.mock.callCount(), 0);
    assert.equal(listRecent.mock.callCount(), 1);
    store.close();
  });

  it('does not show a manager of one channel the private channels they are not in', async () => {
    const { store, handlers, client } = await setup({ botChannelIds: ['Cmine', 'Csecret'] });
    store.upsertHuddleChannel({ channelId: 'Cmine', name: 'mine', isPrivate: true, ownerIds: ['UMANAGER'] });
    store.upsertHuddleChannel({ channelId: 'Csecret', name: 'secret', isPrivate: true, ownerIds: ['USOMEONE'] });
    client.conversations = {
      info: mock.fn(async ({ channel }) => ({ channel: { id: channel, is_private: true } })),
      members: mock.fn(async () => ({ members: ['USOMEONE'] })),
    };

    await handlers['action:open_huddle_notification_modal']({
      ack: mock.fn(),
      body: { user: { id: 'UMANAGER' }, trigger_id: 'T1', actions: [{ action_id: 'open_huddle_notification_modal' }] },
      client,
      logger: { error: mock.fn() },
    });
    const modalText = JSON.stringify(client.views.open.mock.calls.at(-1).arguments[0].view);
    assert(modalText.includes('#mine'));
    assert(!modalText.includes('#secret'));

    await handlers['view:huddle_notification_submit']({
      ack: mock.fn(),
      body: {
        user: { id: 'UMANAGER' },
        view: {
          state: {
            values: {
              huddle_sub_channel_block: { huddle_sub_channel: { selected_option: { value: 'Csecret' } } },
              huddle_sub_mode_block: { huddle_sub_mode: { selected_option: { value: 'dm' } } },
            },
          },
        },
      },
      client,
      logger: { error: mock.fn() },
    });
    assert.equal(store.listHuddleSubscriptionsForUser('UMANAGER').length, 0);
    store.close();
  });

  it('counts the Daily Update as sent when only the follow-up message fails', async () => {
    const { store, handlers, client } = await setup();
    store.updateDailySettings('C123', {
      daily_update_thread_enabled: true,
      daily_update_thread_message: 'thread here',
    });
    store.saveDraft('C123', { main_update_text: 'Today update' });
    let posts = 0;
    client.chat.postMessage = mock.fn(async () => {
      posts += 1;
      if (posts === 2) {
        throw new Error('ratelimited');
      }
      return { ts: '111.222' };
    });

    await handlers['action:send_daily_update']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'C123' }] },
      client,
      logger: { error: mock.fn() },
    });

    assert.equal(store.getDraft('C123').main_update_text, '', 'the draft is cleared, so Send cannot post it twice');
    assert(JSON.stringify(lastHome(client)).includes('follow-up message could not be posted'));
    store.close();
  });
});

describe('App Home: what a second review found', () => {
  async function setup({ botChannelIds = ['Crandom', 'Csecret'] } = {}) {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-home-review-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER', personal_channel_id: 'C123', timezone: 'UTC' });
    return { store, handlers: createHandlerTestHarness({ store, botChannelIds }), client: createClient() };
  }
  const lastHome = (client) => JSON.stringify(client.views.publish.mock.calls.at(-1).arguments[0].view);

  it('removes a notification for a private channel the person is not in, when their tab is drawn', async () => {
    const { store, handlers, client } = await setup();
    store.upsertHuddleChannel({ channelId: 'Crandom', name: 'random', isPrivate: false });
    store.upsertHuddleChannel({ channelId: 'Csecret', name: 'secret', isPrivate: true, ownerIds: ['USOMEONE'] });
    // Saved under the old rule, which let a manager of any channel pick every
    // private one. Still stored, so still sent, until somebody takes it out.
    store.upsertHuddleSubscription({ userId: 'UMANAGER', channelId: 'Csecret', mode: 'dm', message: '' });
    store.upsertHuddleSubscription({ userId: 'UMANAGER', channelId: 'Crandom', mode: 'dm', message: '' });
    client.conversations = {
      info: mock.fn(async ({ channel }) => ({ channel: { id: channel, is_private: channel === 'Csecret' } })),
      members: mock.fn(async () => ({ members: ['USOMEONE'] })),
    };

    await handlers.publishTab(client, 'UMANAGER', 'notifications');

    assert.deepEqual(
      store.listHuddleSubscriptionsForUser('UMANAGER').map((sub) => sub.channelId),
      ['Crandom'],
      'the private one is gone, the public one is kept',
    );
    assert(!lastHome(client).includes('Csecret'), 'and it is not on the tab');
    store.close();
  });

  it('removes nothing when Slack cannot say who is in the channel', async () => {
    const { store, handlers, client } = await setup();
    store.upsertHuddleChannel({ channelId: 'Csecret', name: 'secret', isPrivate: true, ownerIds: ['USOMEONE'] });
    store.upsertHuddleSubscription({ userId: 'UMEMBER', channelId: 'Csecret', mode: 'dm', message: '' });
    client.conversations = {
      info: mock.fn(async ({ channel }) => ({ channel: { id: channel, is_private: true } })),
      members: mock.fn(async () => {
        throw new Error('ratelimited');
      }),
    };

    await handlers.publishTab(client, 'UMEMBER', 'notifications');

    assert.equal(store.listHuddleSubscriptionsForUser('UMEMBER').length, 1, 'a blip is not a reason to delete it');
    store.close();
  });

  it('loads the page it is going to draw, not the one that was asked for', async () => {
    const { store, handlers, client } = await setup();
    store.awardHuddlePoints('UTOP', 30, 'Crandom');
    await handlers.publishTab(client, 'UMEMBER', 'channels', 'daily');
    const asked = lastHome(client);
    await handlers.publishTab(client, 'UMEMBER', 'home');
    assert(asked.includes('UTOP'));
    assert.equal(asked, lastHome(client), 'the same view either way');
    store.close();
  });

  it('puts Add above a long list of notifications, where it cannot be cut off', async () => {
    const { store, handlers, client } = await setup({
      botChannelIds: Array.from({ length: 70 }, (_, index) => `C${String(index).padStart(3, '0')}`),
    });
    for (let index = 0; index < 70; index += 1) {
      const channelId = `C${String(index).padStart(3, '0')}`;
      store.upsertHuddleChannel({ channelId, name: `c${index}`, isPrivate: false });
      store.upsertHuddleSubscription({ userId: 'UMEMBER', channelId, mode: 'dm', message: '' });
    }

    await handlers.publishTab(client, 'UMEMBER', 'notifications');

    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    assert(view.blocks.length <= 100);
    assert(JSON.stringify(view).includes('open_huddle_notification_modal'), 'Add is still there');
    store.close();
  });
});
