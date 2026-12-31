import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it, mock } from 'node:test';
import { createHomeHandlers } from '../src/app-home/handlers.js';
import {
  buildDailyUpdateModal,
  buildHuddleChannelModal,
  buildPersonalChannelModal,
  buildPingGroupModal,
  buildQuestionPreviewModal,
  buildQuestionTestErrorModal,
  buildQuestionTestModal,
  buildThreadMessageModal,
  buildWelcomeMessageModal,
} from '../src/app-home/modals.js';
import {
  buildHomeView,
  buildNavigationBlocks,
  fitHomeView,
  SUB_TABS,
  subNavigationActionId,
} from '../src/app-home/views.js';
import { createStore } from '../src/database/store.js';

let createdPaths = [];

afterEach(() => {
  for (const databasePath of createdPaths) {
    fs.rmSync(path.dirname(databasePath), { recursive: true, force: true });
  }
  createdPaths = [];
});

function createHandlerTestHarness({ store, aiService, botChannelIds = ['Crandom', 'Csecond'], publicUrl = '' }) {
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

const THREAD_TOGGLE_STATE = {
  daily_update_thread_toggle_block: {
    daily_update_thread_enabled: {
      selected_options: [{ value: 'enabled' }],
    },
  },
};

describe('App Home handlers', () => {
  it('sends the Daily Update from the saved draft and clears it on success', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_update_ping_user_group_id: 'S123',
      daily_update_thread_enabled: true,
      daily_update_thread_message: ':thread: here please!!',
    });
    store.saveDraft({
      main_update_text: 'Today update',
      song_text: 'Song',
      event_text: 'Event',
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['action:send_daily_update']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOWNER' },
        view: {
          state: {
            values: THREAD_TOGGLE_STATE,
          },
        },
      },
      client,
      logger: { error: mock.fn() },
    });

    const settings = store.getSettings();
    assert.equal(settings.daily_update_thread_enabled, true);
    assert.equal(settings.daily_update_thread_message, ':thread: here please!!');

    assert.equal(client.chat.postMessage.mock.callCount(), 2);
    const mainCall = client.chat.postMessage.mock.calls[0].arguments[0];
    assert.equal(mainCall.username, 'Jordan');
    assert.equal(mainCall.icon_url, 'https://example.com/avatar-192.png');
    assert(mainCall.text.includes('Today update'));
    const threadCall = client.chat.postMessage.mock.calls[1].arguments[0];
    assert.equal(threadCall.thread_ts, undefined);
    assert.equal(threadCall.username, 'Asteria');
    assert.equal(store.getDraft().main_update_text, '');
    store.close();
  });

  it('does not send a second Daily Update while the first is still sending', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_update_ping_user_group_id: 'S123',
    });
    store.saveDraft({ main_update_text: 'Today update', song_text: '', event_text: '' });

    const client = createClient();
    // Hold the channel post open so the first click is still in flight when
    // the second one arrives, which is exactly the double-click case.
    let releasePost;
    const postGate = new Promise((resolve) => {
      releasePost = resolve;
    });
    client.chat.postMessage = mock.fn(async () => {
      await postGate;
      return { ts: '111.222' };
    });

    const handlers = createHandlerTestHarness({ store });
    const click = () =>
      handlers['action:send_daily_update']({
        ack: mock.fn(),
        body: { user: { id: 'UOWNER' }, view: { state: { values: {} } } },
        client,
        logger: { error: mock.fn() },
      });

    const firstClick = click();
    await click();
    releasePost();
    await firstClick;

    assert.equal(client.chat.postMessage.mock.callCount(), 1, 'only one Daily Update was posted');
    const published = client.views.publish.mock.calls.map((call) => JSON.stringify(call.arguments[0].view.blocks));
    assert(
      published.some((blocks) => blocks.includes('still sending')),
      'the second click is told the send is already running',
    );

    // The guard clears when the send finishes, so a later click works again.
    store.saveDraft({ main_update_text: 'Second update', song_text: '', event_text: '' });
    await click();
    assert.equal(client.chat.postMessage.mock.callCount(), 2, 'a fresh click sends again afterwards');
    store.close();
  });

  it('registers a handler for every navigation button in both menus', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    const handlers = createHandlerTestHarness({ store });

    // Every sub tab, straight from the source the buttons are built from.
    for (const entries of Object.values(SUB_TABS)) {
      for (const entry of entries) {
        const actionId = subNavigationActionId(entry.id);
        assert.equal(typeof handlers[`action:${actionId}`], 'function', `${entry.id} tab has no handler`);
      }
    }

    // And every button the nav actually renders resolves to a handler.
    for (const isAppOwner of [true, false]) {
      for (const category of Object.keys(SUB_TABS)) {
        const nav = buildNavigationBlocks({
          category,
          sub: SUB_TABS[category][0].id,
          isAppOwner,
          isChannelOwner: !isAppOwner,
        });
        for (const block of nav) {
          for (const button of block.elements || []) {
            assert.equal(
              typeof handlers[`action:${button.action_id}`],
              'function',
              `${button.action_id} button has no handler`,
            );
          }
        }
      }
    }
    store.close();
  });

  it('requires a composed draft before sending the Daily Update', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_update_ping_user_group_id: 'S123',
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['action:send_daily_update']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOWNER' },
        view: { state: { values: {} } },
      },
      client,
      logger: { error: mock.fn() },
    });

    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    const publishArgs = client.views.publish.mock.calls[0].arguments[0];
    assert(publishArgs.view.blocks.some((block) => block.elements?.[0]?.text?.includes('Compose a Daily Update')));
    store.close();
  });

  it('does not let a non-owner send the Daily Update', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_update_ping_user_group_id: 'S123',
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['action:send_daily_update']({
      ack: mock.fn(),
      body: {
        user: { id: 'UNOTOWNER' },
        view: { state: { values: {} } },
      },
      client,
      logger: { error: mock.fn() },
    });

    assert.equal(client.views.publish.mock.callCount(), 1);
    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    const publishArgs = client.views.publish.mock.calls[0].arguments[0];
    assert.equal(publishArgs.view.callback_id, 'asteria_home_leaderboard');
    const navActionIds = publishArgs.view.blocks
      .flatMap((block) => (block.elements || []).map((element) => element.action_id))
      .filter(Boolean);
    assert(navActionIds.includes('navigate_sub_leaderboard'), 'non-owners can still switch between leaderboard');
    assert(navActionIds.includes('navigate_sub_notifications'), 'and their own notifications tab');
    assert(!navActionIds.includes('navigate_sub_huddle_channels'), 'but not manager tabs');
    store.close();
  });

  it('opens the Compose Daily Update modal with a rich text editor', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['action:open_daily_update_modal']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, trigger_id: 'trig-1' },
      client,
    });

    const callArgs = client.views.open.mock.calls[0].arguments[0];
    assert.equal(callArgs.trigger_id, 'trig-1');
    assert.equal(callArgs.view.type, 'modal');
    assert(callArgs.view.blocks.some((block) => block.element?.type === 'rich_text_input'));
    store.close();
  });

  it('saves the Daily Update draft from the compose modal', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });

    const richTextValue = JSON.stringify([
      {
        type: 'rich_text_section',
        elements: [
          { type: 'text', text: 'Shipped ', bold: true },
          { type: 'text', text: 'Asteria' },
        ],
      },
    ]);

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['view:compose_daily_update_submit']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' } },
      view: {
        state: {
          values: {
            daily_update_main_block: {
              daily_update_main_text: {
                type: 'rich_text_input',
                rich_text_value: { type: 'rich_text', elements: JSON.parse(richTextValue) },
              },
            },
            daily_update_song_block: { daily_update_song_text: { value: 'Song' } },
            daily_update_event_block: { daily_update_event_text: { value: 'Event' } },
          },
        },
      },
      client,
    });

    const draft = store.getDraft();
    assert.equal(draft.main_update_text, richTextValue);
    assert.equal(draft.song_text, 'Song');
    assert.equal(draft.event_text, 'Event');
    assert.equal(client.views.publish.mock.callCount(), 1);
    store.close();
  });

  it('saves the thread message from the edit modal', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });

    const richTextValue = JSON.stringify([
      {
        type: 'rich_text_section',
        elements: [{ type: 'text', text: ':thread: ', bold: true }],
      },
    ]);

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['view:edit_thread_message_submit']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' } },
      view: {
        state: {
          values: {
            thread_message_block: {
              thread_message_content: {
                type: 'rich_text_input',
                rich_text_value: { type: 'rich_text', elements: JSON.parse(richTextValue) },
              },
            },
          },
        },
      },
      client,
    });

    assert.equal(store.getSettings().daily_update_thread_message, richTextValue);
    store.close();
  });

  it('saves the welcome message from the edit modal', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });

    const richTextValue = JSON.stringify([
      {
        type: 'rich_text_section',
        elements: [{ type: 'text', text: 'Welcome to the club!' }],
      },
    ]);

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['view:edit_welcome_message_submit']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' } },
      view: {
        state: {
          values: {
            welcome_message_block: {
              welcome_message_content: {
                type: 'rich_text_input',
                rich_text_value: { type: 'rich_text', elements: JSON.parse(richTextValue) },
              },
            },
          },
        },
      },
      client,
    });

    assert.equal(store.getSettings().welcome_message_content, richTextValue);
    store.close();
  });

  it('saves the personal channel from the settings modal', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['view:edit_personal_channel_submit']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' } },
      view: {
        state: {
          values: {
            personal_channel_block: { personal_channel_id: { selected_conversation: 'C456' } },
          },
        },
      },
      client,
    });

    assert.equal(store.getSettings().personal_channel_id, 'C456');
    store.close();
  });

  it('keeps selects out of the Settings home view and uses modal buttons instead', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers.publishTab(client, 'UOWNER', 'channels', 'settings');

    const publishArgs = client.views.publish.mock.calls[0].arguments[0];
    const viewJson = JSON.stringify(publishArgs.view);
    assert(!viewJson.includes('conversations_select'));
    assert(!viewJson.includes('static_select'));
    assert(publishArgs.view.blocks.some((block) => block.accessory?.action_id === 'open_personal_channel_modal'));
    assert(publishArgs.view.blocks.some((block) => block.accessory?.action_id === 'open_ping_group_modal'));
    store.close();
  });

  it('opens the ping group modal with the current group preselected', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      daily_update_ping_user_group_id: 'S123',
    });

    const client = createClient();
    client.usergroups.list = mock.fn(async () => ({
      usergroups: [{ id: 'S123', name: 'Members', handle: 'members' }],
    }));

    const handlers = createHandlerTestHarness({ store });

    await handlers['action:open_ping_group_modal']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, trigger_id: 'trig-2' },
      client,
    });

    const callArgs = client.views.open.mock.calls[0].arguments[0];
    assert.equal(callArgs.view.callback_id, 'edit_ping_group_submit');
    const select = callArgs.view.blocks.find((block) => block.element?.type === 'external_select');
    assert(select);
    assert.equal(select.element.initial_option.value, 'S123');
    store.close();
  });

  it('returns matching user group options for the searchable select', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });

    const client = createClient();
    client.usergroups.list = mock.fn(async () => ({
      usergroups: [
        { id: 'S111', name: 'Hack Clubbers', handle: 'clubbers' },
        { id: 'S222', name: 'Leads', handle: 'leads' },
      ],
    }));

    const handlers = createHandlerTestHarness({ store });
    // The list is fetched when the dialog opens. Typing in the box then
    // searches that list, and does not ask Slack again on every keystroke.
    await handlers['action:open_ping_group_modal']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, trigger_id: 'T1' },
      client,
    });
    const listCallsAfterOpening = client.usergroups.list.mock.callCount();
    assert.equal(listCallsAfterOpening, 1);

    let ackedOptions = null;
    await handlers['options:select_ping_user_group']({
      ack: (options) => {
        ackedOptions = options;
      },
      payload: { value: 'leads' },
      client,
    });

    assert.equal(ackedOptions.options.length, 1);
    assert.equal(ackedOptions.options[0].value, 'S222');
    assert.equal(client.usergroups.list.mock.callCount(), listCallsAfterOpening);
    store.close();
  });

  it('saves the ping group from the modal', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['view:edit_ping_group_submit']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' } },
      view: {
        state: {
          values: {
            ping_group_block: {
              select_ping_user_group: { type: 'external_select', selected_option: { value: 'S999' } },
            },
          },
        },
      },
      client,
    });

    assert.equal(store.getSettings().daily_update_ping_user_group_id, 'S999');
    store.close();
  });

  it('opens the Daily Question test modal with preview and send options', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_question_enabled: true,
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['action:open_question_test_modal']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, trigger_id: 'trig-9' },
      client,
    });

    const callArgs = client.views.open.mock.calls[0].arguments[0];
    assert.equal(callArgs.view.callback_id, 'test_daily_question_submit');
    const radio = callArgs.view.blocks.find((block) => block.element?.type === 'radio_buttons');
    assert(radio);
    assert.deepEqual(radio.element.options.map((option) => option.value).sort(), ['preview', 'send']);
    store.close();
  });

  it('does not let a non-owner open the Daily Question test modal', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });

    const client = createClient();
    const handlers = createHandlerTestHarness({
      store,
      aiService: {
        generateDailyQuestion: mock.fn(),
      },
    });

    await handlers['action:open_question_test_modal']({
      ack: mock.fn(),
      body: { user: { id: 'UNOTOWNER' }, trigger_id: 'trig-9' },
      client,
    });

    assert.equal(client.views.open.mock.callCount(), 0);
    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    store.close();
  });

  it('previews a generated Daily Question without posting or recording it', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_question_enabled: true,
    });

    const client = createClient();
    const generateDailyQuestion = mock.fn(async () => ({
      questionText: 'What are you curious about?',
      questionHash: 'hash123',
    }));
    const handlers = createHandlerTestHarness({ store, aiService: { generateDailyQuestion } });

    let ackArgs = null;
    let generatedBeforeAck = null;
    await handlers['view:test_daily_question_submit']({
      ack: (args) => {
        ackArgs = args;
        generatedBeforeAck = generateDailyQuestion.mock.callCount();
      },
      body: { user: { id: 'UOWNER' }, view: { id: 'V1' } },
      view: {
        id: 'V1',
        state: {
          values: {
            question_test_mode_block: {
              question_test_mode: { selected_option: { value: 'preview' } },
            },
          },
        },
      },
      client,
      logger: { error: mock.fn(), warn: mock.fn() },
    });

    // Slack is answered before the AI is asked, so a slow answer cannot turn
    // into a "trouble connecting" error on a request that then succeeds.
    assert.equal(generatedBeforeAck, 0);
    assert.equal(ackArgs.response_action, 'update');
    assert.equal(ackArgs.view.callback_id, 'question_test_working_view');
    assert.equal(client.views.update.mock.callCount(), 1);
    const shown = client.views.update.mock.calls[0].arguments[0];
    assert.equal(shown.view_id, 'V1');
    assert.equal(shown.view.callback_id, 'question_preview_view');
    assert(shown.view.blocks.some((block) => block.text?.text.includes('What are you curious about?')));
    assert.equal(client.chat.postMessage.mock.callCount(), 0);
    assert.equal(store.getRecentDailyQuestionTexts(5).length, 0);
    store.close();
  });

  it('sends a generated Daily Question to the channel when send is chosen', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_question_enabled: true,
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({
      store,
      aiService: {
        generateDailyQuestion: mock.fn(async () => ({
          questionText: 'What are you curious about?',
          questionHash: 'hash123',
        })),
      },
    });

    await handlers['view:test_daily_question_submit']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' } },
      view: {
        state: {
          values: {
            question_test_mode_block: {
              question_test_mode: { selected_option: { value: 'send' } },
            },
          },
        },
      },
      client,
      logger: { error: mock.fn() },
    });

    assert.equal(client.chat.postMessage.mock.callCount(), 1);
    const callArgs = client.chat.postMessage.mock.calls[0].arguments[0];
    assert(callArgs.text.includes('❓ Daily Question'));
    assert(callArgs.text.includes('What are you curious about?'));
    assert.equal(callArgs.icon_emoji, undefined);

    const recentQuestions = store.getRecentDailyQuestionTexts(5);
    assert(recentQuestions.some((question) => question.includes('What are you curious about?')));

    const publishArgs = client.views.publish.mock.calls[0].arguments[0];
    assert(publishArgs.view.blocks.some((block) => block.elements?.[0]?.text?.includes('Test Daily Question sent')));
    store.close();
  });

  it('saves the AI prompt from the Daily Question tab', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      daily_question_enabled: true,
      daily_question_send_time: '09:00',
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['action:save_daily_question_settings']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOWNER' },
        view: {
          state: {
            values: {
              daily_question_enabled_block: {
                daily_question_enabled: { selected_options: [{ value: 'enabled' }] },
              },
              daily_question_prompt_block: {
                daily_question_prompt: { value: 'Ask a question about sailing in one sentence.' },
              },
              daily_question_include_block: { daily_question_include_in_update: { selected_options: [] } },
              daily_question_send_time_block: { daily_question_send_time: { value: '10:30' } },
            },
          },
        },
      },
      client,
    });

    const settings = store.getSettings();
    assert.equal(settings.daily_question_prompt, 'Ask a question about sailing in one sentence.');
    assert.equal(settings.daily_question_send_time, '10:30');
    assert.equal(settings.daily_question_enabled, true);
    store.close();
  });

  it('saves the bot name from the general settings tab', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      timezone: 'UTC',
      daily_update_reminder_enabled: true,
      daily_update_reminder_time: '17:00',
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers['action:save_general_settings']({
      ack: mock.fn(),
      body: {
        user: { id: 'UOWNER' },
        view: {
          state: {
            values: {
              bot_name_block: { bot_display_name: { value: '  Stella  ' } },
              timezone_block: { timezone: { value: 'UTC' } },
              daily_update_reminder_enabled_block: {
                daily_update_reminder_enabled: { selected_options: [{ value: 'enabled' }] },
              },
              daily_update_reminder_time_block: { daily_update_reminder_time: { value: '17:00' } },
            },
          },
        },
      },
      client,
    });

    assert.equal(store.getSettings().bot_display_name, 'Stella');
    store.close();
  });

  it('shows the bot name input in the settings tab', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER', bot_display_name: 'Stella' });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers.publishTab(client, 'UOWNER', 'channels', 'settings');

    const publishArgs = client.views.publish.mock.calls[0].arguments[0];
    const botNameInput = publishArgs.view.blocks.find((block) => block.block_id === 'bot_name_block');
    assert(botNameInput);
    assert.equal(botNameInput.element.action_id, 'bot_display_name');
    assert.equal(botNameInput.element.initial_value, 'Stella');
    store.close();
  });

  it('shows the editable AI prompt and no topic selectors in the Daily Question tab', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER' });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers.publishTab(client, 'UOWNER', 'channels', 'daily-question');

    const publishArgs = client.views.publish.mock.calls[0].arguments[0];
    const viewJson = JSON.stringify(publishArgs.view);
    assert(!viewJson.includes('multi_static_select'));
    assert(!viewJson.includes('daily_question_tone'));
    assert(!viewJson.includes('daily_question_custom_instructions'));

    const promptInput = publishArgs.view.blocks.find((block) => block.block_id === 'daily_question_prompt_block');
    assert(promptInput);
    assert.equal(promptInput.element.action_id, 'daily_question_prompt');
    assert.equal(promptInput.element.multiline, true);
    assert(promptInput.element.initial_value.length > 0);

    const testButton = publishArgs.view.blocks.find((block) =>
      block.elements?.some((element) => element.action_id === 'open_question_test_modal'),
    );
    assert(testButton);
    store.close();
  });

  it('generates a fresh AI question for every Daily Update even when the automatic Daily Question is off', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_update_ping_user_group_id: 'S123',
      daily_question_enabled: false,
      daily_question_include_in_daily_update: true,
    });
    store.saveDraft({ main_update_text: 'Today update' });

    const generateDailyQuestion = mock.fn(async () => ({
      questionText: 'What did you ship today?',
      questionHash: 'hash-fresh',
    }));

    const client = createClient();
    const handlers = createHandlerTestHarness({ store, aiService: { generateDailyQuestion } });

    await handlers['action:send_daily_update']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, view: { state: { values: {} } } },
      client,
      logger: { error: mock.fn() },
    });

    assert.equal(generateDailyQuestion.mock.callCount(), 1);
    const mainCall = client.chat.postMessage.mock.calls[0].arguments[0];
    assert(mainCall.text.includes('What did you ship today?'));
    assert(store.getRecentDailyQuestionTexts(5).some((question) => question.includes('What did you ship today?')));
    store.close();
  });

  it('does not ask the AI for a question at all when Include in Daily Update is off', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_update_ping_user_group_id: 'S123',
      daily_question_enabled: false,
      daily_question_include_in_daily_update: false,
    });
    store.saveDraft({ main_update_text: 'Today update' });

    const generateDailyQuestion = mock.fn(async () => ({
      questionText: 'What did you ship today?',
      questionHash: 'hash-fresh',
    }));

    const client = createClient();
    const handlers = createHandlerTestHarness({ store, aiService: { generateDailyQuestion } });

    await handlers['action:send_daily_update']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, view: { state: { values: {} } } },
      client,
      logger: { error: mock.fn() },
    });

    assert.equal(generateDailyQuestion.mock.callCount(), 0);
    const mainCall = client.chat.postMessage.mock.calls[0].arguments[0];
    assert(!mainCall.text.includes('What did you ship today?'));
    assert.equal(store.getRecentDailyQuestionTexts(5).length, 0);
    store.close();
  });

  it('falls back to the last recorded question when AI generation fails during a Daily Update', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_update_ping_user_group_id: 'S123',
      daily_question_include_in_daily_update: true,
    });
    store.saveDraft({ main_update_text: 'Today update' });
    store.recordDailyQuestion({
      localDate: '2026-01-01',
      questionText: 'Previous question?',
      topics: [],
      tone: '',
      customInstructions: '',
      questionHash: 'hash-past',
      messageTs: '1.1',
      sentAtUtc: '2026-01-01T10:00:00.000Z',
    });

    const generateDailyQuestion = mock.fn(async () => {
      throw new Error('AI down');
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store, aiService: { generateDailyQuestion } });

    await handlers['action:send_daily_update']({
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, view: { state: { values: {} } } },
      client,
      logger: { error: mock.fn() },
    });

    const mainCall = client.chat.postMessage.mock.calls[0].arguments[0];
    assert(mainCall.text.includes('Previous question?'));
    store.close();
  });

  it('only lists huddles in channels Asteria is a member of on the huddles tab', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
    });

    store.upsertHuddle({
      callId: 'R1',
      channelId: 'C123',
      startedAt: 1754300000,
      endedAt: 1754301000,
    });
    store.upsertHuddle({
      callId: 'R2',
      startedAt: 1754213600,
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store });

    await handlers.publishTab(client, 'UOWNER', 'huddles', 'huddles');

    const publishArgs = client.views.publish.mock.calls[0].arguments[0];
    const messageText = publishArgs.view.blocks.filter((block) => block.type === 'section').at(-1).text.text;
    assert(messageText.includes('<#C123>'));
    assert(!messageText.includes('unknown channel'));
    store.close();
  });

  it('links each huddle to its own page when a public host is configured', async () => {
    const { store } = await (async () => {
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-overview-'));
      const databasePath = path.join(tempDir, 'asteria.sqlite');
      createdPaths.push(databasePath);
      const created = await createStore(databasePath);
      created.updateSettings({ personal_channel_owner_id: 'UOWNER', timezone: 'UTC' });
      return { store: created };
    })();
    store.upsertHuddle({
      callId: 'R2',
      channelId: 'C123',
      channelName: 'general',
      startedAt: 1754213600,
      endedAt: 1754217200,
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({
      store,
      publicUrl: 'https://asteria.test',
    });
    await handlers.publishTab(client, 'UOWNER', 'huddles', 'huddles');

    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    const text = view.blocks.filter((block) => block.type === 'section').at(-1).text.text;
    assert(text.includes('<https://asteria.test/R2|open stats>'), 'the overview links to the huddle page');
    assert(!text.includes('DM prompt'), 'and does not claim a prompt arrives by DM');
    store.close();
  });

  it('shows no link rather than a broken one when no public host is set', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-overview-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER', timezone: 'UTC' });
    store.upsertHuddle({
      callId: 'R2',
      channelId: 'C123',
      channelName: 'general',
      startedAt: 1754213600,
      endedAt: 1754217200,
    });

    const client = createClient();
    const handlers = createHandlerTestHarness({ store, publicUrl: '' });
    await handlers.publishTab(client, 'UOWNER', 'huddles', 'huddles');

    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    const text = view.blocks.filter((block) => block.type === 'section').at(-1).text.text;
    assert(!text.includes('/huddle/'), 'no link at all, rather than one that 404s');
    store.close();
  });
});

describe('App Home categories and huddle channel controls', () => {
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

  it('gives the app owner two category tabs, each with sub-tabs', async () => {
    const { store, handlers, client } = await createHarness();

    await handlers.publishTab(client, 'UOWNER', 'channels', 'daily-update');
    let labels = buttonLabels(client.views.publish.mock.calls.at(-1).arguments[0].view.blocks);
    assert(labels.includes('Asteria Channel Management'), 'category tab');
    assert(labels.includes('Asteria Huddles'), 'category tab');
    assert(labels.includes('Daily Update'), 'sub-category tab');
    assert(labels.includes('Daily Question'));
    assert(!labels.includes('Logs'), 'the channels category has no Logs sub-tab');

    await handlers.publishTab(client, 'UOWNER', 'huddles', 'huddle-channels');
    labels = buttonLabels(client.views.publish.mock.calls.at(-1).arguments[0].view.blocks);
    assert(labels.includes('Channels'), 'huddle channel controls sub-tab');
    assert(labels.includes('Leaderboard'));
    assert(labels.includes('Logs'));
    assert(!labels.includes('Welcomer'), 'no channel-manager sub-tabs leak into huddles');
    store.close();
  });

  it('shows a non-owner who owns a channel the huddle category only', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', ownerIds: ['UOWNER', 'UOTHER'] });

    await handlers.publishTab(client, 'UOTHER', 'huddles', 'huddle-channels');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    const labels = buttonLabels(view.blocks);
    assert.equal(view.callback_id, 'asteria_home_huddle_channels');
    assert(labels.includes('Asteria Huddles'));
    assert(!labels.includes('Asteria Channel Management'), 'no channel manager for a non app owner');
    assert(!labels.includes('Logs'), 'logs stay app-owner only');
    store.close();
  });

  it('never repeats a block_id, which Slack rejects with invalid_arguments', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', name: 'random', ownerIds: ['UOWNER'] });
    store.upsertHuddleChannel({ channelId: 'Csecond', name: 'second', ownerIds: ['UOWNER'] });

    const subTabs = [
      'daily-update',
      'daily-question',
      'welcomer',
      'home-assistant',
      'sync',
      'settings',
      'delete',
      'huddle-channels',
      'huddles',
      'leaderboard',
      'logs',
    ];
    for (const sub of subTabs) {
      for (const category of ['channels', 'huddles']) {
        await handlers.publishTab(client, 'UOWNER', category, sub);
        const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
        const ids = view.blocks.map((block) => block.block_id).filter(Boolean);
        const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
        assert.deepEqual(duplicates, [], `${category}/${sub} repeats a block_id`);

        const actionIds = view.blocks.flatMap((block) =>
          (block.elements || []).map((element) => element.action_id).filter(Boolean),
        );
        const duplicateActions = actionIds.filter((id, index) => actionIds.indexOf(id) !== index);
        assert.deepEqual(duplicateActions, [], `${category}/${sub} repeats an action_id`);
      }
    }
    store.close();
  });

  it('scopes the logs tab to the channels the bot is actually in', async () => {
    const { store, handlers, client } = await createHarness();
    const owner = store.getSettings().personal_channel_owner_id;
    store.recordTriggerLog({ userId: 'U1', action: 'huddle_join', detail: 'Rin', channelId: 'Crandom' });
    store.recordTriggerLog({ userId: 'U2', action: 'huddle_join', detail: 'Rout', channelId: 'Celsewhere' });

    await handlers.publishTab(client, owner, 'huddles', 'logs');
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

    await handlers.publishTab(client, owner, 'huddles', 'logs');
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

    await handlers.publishTab(client, owner, 'huddles', 'leaderboard');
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

    await handlers.publishTab(client, 'USTRANGER', 'huddles', 'leaderboard');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    const text = JSON.stringify(view);

    assert(text.includes('Ubotchannel'), 'non-owners still get a leaderboard');
    assert(!text.includes('Uelsewhere'), 'but only for the channels the bot is in');
    store.close();
  });

  it('explains an empty leaderboard when the bot memberships cannot be checked', async () => {
    const { handlers, client } = await createHarness({ botChannelIds: [] });

    await handlers.publishTab(client, 'UOWNER', 'huddles', 'leaderboard');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;

    assert(JSON.stringify(view).includes("couldn't check which channels I'm in"), 'says why it is empty');
  });

  it('gives a random non-owner the leaderboard plus their notifications tab', async () => {
    const { store, handlers, client } = await createHarness();

    await handlers.publishTab(client, 'USTRANGER', 'huddles', 'leaderboard');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    assert.equal(view.callback_id, 'asteria_home_leaderboard');
    const labels = buttonLabels(view.blocks);
    assert(labels.includes('Leaderboard'), 'can open the leaderboard');
    assert(labels.includes('Notifications'), 'can manage huddle notifications');
    assert(!labels.includes('Channels'), 'no manager tabs for someone with nothing to manage');
    assert(!labels.includes('Huddles'), 'no manager tabs for someone with nothing to manage');
    store.close();
  });

  it('only shows a channel owner the channels they own', async () => {
    const { store, handlers, client } = await createHarness({
      botChannelIds: ['Cmine', 'Ctheirs', 'Cunconfigured'],
    });
    store.upsertHuddleChannel({ channelId: 'Cmine', ownerIds: ['UOTHER'] });
    store.upsertHuddleChannel({ channelId: 'Ctheirs', ownerIds: ['USOMEONE'] });
    store.upsertHuddle({ callId: 'R1', channelId: 'Cunconfigured', startedAt: 1000 });

    await handlers.publishTab(client, 'UOTHER', 'huddles', 'huddle-channels');
    let viewText = JSON.stringify(client.views.publish.mock.calls.at(-1).arguments[0].view);
    assert(viewText.includes('Cmine'), 'sees their own channel');
    assert(!viewText.includes('Ctheirs'), 'never sees a channel they do not own');

    await handlers.publishTab(client, 'UOWNER', 'huddles', 'huddle-channels');
    viewText = JSON.stringify(client.views.publish.mock.calls.at(-1).arguments[0].view);
    assert(viewText.includes('Ctheirs'), 'the app owner sees every tracked channel');
    assert(viewText.includes('Cunconfigured'), 'including ones nobody configured yet');
    store.close();
  });

  it('renders per-channel controls for tracking, replies, pause and permissions', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', ownerIds: ['UOWNER'] });

    await handlers.publishTab(client, 'UOWNER', 'huddles', 'huddle-channels');
    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    const actionIds = view.blocks
      .flatMap((block) => (block.elements || []).map((element) => element.action_id))
      .filter(Boolean);
    assert(actionIds.includes('huddle_channel_configure_Crandom'));
    assert(actionIds.includes('huddle_channel_toggle_tracking_Crandom'));
    assert(actionIds.includes('huddle_channel_toggle_auto_replies_Crandom'));
    assert(actionIds.includes('huddle_channel_toggle_restrict_Crandom'));
    assert(actionIds.includes('huddle_channel_toggle_condensed_Crandom'));
    assert(actionIds.includes('huddle_channel_pause_Crandom_15'));
    assert(!actionIds.some((id) => id.startsWith('huddle_channel_resume')), 'no resume while not paused');

    const viewText = JSON.stringify(view);
    assert(viewText.includes('channel owner(s): <@UOWNER>'), 'shows who owns the channel');
    assert(viewText.includes('Pause 15m'), 'offers a temporary pause');
    store.close();
  });

  it('toggles tracking, pauses and resumes from the app home, logging each change', async () => {
    const { store, handlers, client } = await createHarness();
    store.upsertHuddleChannel({ channelId: 'Crandom', ownerIds: ['UOWNER'] });

    await handlers.handleHuddleChannelAction('toggle_tracking', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Crandom' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Crandom').enabled, 0, 'tracking off');

    await handlers.handleHuddleChannelAction('toggle_auto_replies', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Crandom' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Crandom').auto_replies, 0, 'replies off');

    await handlers.handleHuddleChannelAction('toggle_restrict', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Crandom' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Crandom').restrict_triggers, 1, 'owners only');

    await handlers.handleHuddleChannelAction('toggle_condensed', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Crandom' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Crandom').condensed_review, 1, 'condensed on');

    await handlers.handleHuddleChannelAction('pause', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Crandom:60' }] },
      client,
    });
    assert(store.getHuddleChannel('Crandom').paused_until > Math.floor(Date.now() / 1000), 'paused for an hour');

    await handlers.handleHuddleChannelAction('resume', {
      ack: mock.fn(),
      body: { user: { id: 'UOWNER' }, actions: [{ value: 'Crandom' }] },
      client,
    });
    assert.equal(store.getHuddleChannel('Crandom').paused_until, 0, 'resumed');

    const logs = store.listTriggerLog(50, ['Crandom']);
    const configLogs = logs.filter((entry) => entry.action === 'huddle_channel_config');
    assert.equal(configLogs.length, 6, 'every change is logged');
    assert.equal(configLogs[0].user_id, 'UOWNER');
    assert(configLogs.some((entry) => entry.detail.includes('tracking off')));
    assert(configLogs.some((entry) => entry.detail.includes('auto replies off')));
    assert(configLogs.some((entry) => entry.detail.includes('trigger access owners only')));
    assert(configLogs.some((entry) => entry.detail.includes('condensed reviews on')));
    assert(configLogs.some((entry) => entry.detail.includes('paused')));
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
                huddle_channel_owners_value: { value: 'UOTHER, <@UTHIRD>' },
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
    assert.deepEqual(JSON.parse(row.owner_ids), ['UOTHER', 'UTHIRD'], 'parses ids out of messy input');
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
      threadMessage: buildThreadMessageModal({ settings }),
      welcomeMessage: buildWelcomeMessageModal({ settings }),
      pingGroup: buildPingGroupModal({}),
      personalChannel: buildPersonalChannelModal({ settings }),
      questionTest: buildQuestionTestModal(),
      questionPreview: buildQuestionPreviewModal({ questionText: 'q' }),
      questionTestError: buildQuestionTestErrorModal({ text: 'e' }),
    };

    for (const [name, view] of Object.entries(modals)) {
      for (const block of view.blocks || []) {
        const element = block.element;
        if (!element) {
          continue;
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
    assert(modalText.includes('owners'), 'can restrict triggers to owners');

    // Slack rejects the whole modal with invalid_arguments ("missing required field: text
    // [json-pointer:/view/blocks/N/element/initial_option]") and nothing opens, so every
    // pre-selected option has to be a real option object.
    const selects = modal.blocks.filter((block) => block.element?.type === 'static_select');
    assert.equal(selects.length, 4, 'the modal has four selects');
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

    await handlers.publishTab(client, 'USTRANGER', 'huddles', 'notifications');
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
      category: 'huddles',
      sub: 'logs',
      settings: { timezone: 'UTC', personal_channel_owner_id: 'UOWNER' },
      syncSettings: {},
      draft: null,
      questionPreview: '',
      recentQuestions: [],
      notice: '',
      isOwner: true,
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
    const ok = await handlers.publishTab(client, 'UOWNER', 'channels', 'daily-update');
    assert.equal(ok, false, 'failure is returned, not thrown');
    store.close();
  });

  it('does not touch Slack channel lists to publish the default daily update tab', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-apphome-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({ personal_channel_owner_id: 'UOWNER', timezone: 'UTC' });
    const client = createClient();
    const harness = createHandlerTestHarness({ store, botChannelIds: ['Crandom'] });
    await harness.publishTab(client, 'UOWNER', 'channels', 'daily-update');
    assert.equal(harness.botChannels.list.mock.callCount(), 0, 'daily update needs no channel lookup');
    store.close();
  });
});

describe('App Home: things that used to go wrong once more people used it', () => {
  async function setup({ botChannelIds = ['Crandom', 'Csecond'] } = {}) {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-home-scale-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      daily_update_ping_user_group_id: 'S123',
      timezone: 'UTC',
    });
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
    store.updateSettings({ welcomer_enabled: true, welcome_message_content: 'Welcome!' });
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
              huddle_channel_owners_block: { huddle_channel_owners_value: { value: 'UOWNER' } },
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

    await handlers.publishTab(client, 'UOWNER', 'channels', 'sync');
    assert(!JSON.stringify(lastHome(client)).includes('todoist-secret-token'));
    assert(!JSON.stringify(lastHome(client)).includes('hook-secret-value'));
    await handlers.publishTab(client, 'UOWNER', 'channels', 'home-assistant');
    assert(!JSON.stringify(lastHome(client)).includes('ha-secret-token'));

    await handlers['action:save_sync_settings']({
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

    await handlers['action:save_home_assistant_settings']({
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

    await handlers['action:save_home_assistant_settings']({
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
    store.saveDraft({ main_update_text: 'x'.repeat(9000) });
    await handlers.publishTab(client, 'UOWNER', 'channels', 'daily-update');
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
    await handlers.publishTab(client, 'UOWNER', 'huddles', 'huddle-channels');
    assert(lastHome(client).blocks.length <= 100, `${lastHome(client).blocks.length} blocks`);
    store.close();
  });

  it('opens the App Home on the tab the person was last on', async () => {
    const { store, handlers, client } = await setup();
    await handlers['event:app_home_opened']({ event: { tab: 'home', user: 'UOWNER' }, client });
    assert.equal(lastHome(client).callback_id, 'asteria_home_daily_update');

    await handlers.publishTab(client, 'UOWNER', 'channels', 'welcomer');
    const welcomer = lastHome(client).callback_id;
    await handlers['event:app_home_opened']({ event: { tab: 'home', user: 'UOWNER' }, client });
    assert.equal(lastHome(client).callback_id, welcomer);
    assert.notEqual(welcomer, 'asteria_home_daily_update');
    store.close();
  });

  it('does not read the whole huddle table to draw a tab that shows no huddles', async () => {
    const { store, handlers, client } = await setup();
    const listHuddles = mock.method(store, 'listHuddles');
    const listRecent = mock.method(store, 'listRecentHuddles');
    const passthrough = mock.method(store, 'listPassthroughRequests');

    await handlers.publishTab(client, 'UOWNER', 'channels', 'settings');
    await handlers.publishTab(client, 'UMEMBER', 'huddles', 'leaderboard');
    assert.equal(listHuddles.mock.callCount(), 0);
    assert.equal(listRecent.mock.callCount(), 0);
    assert.equal(passthrough.mock.callCount(), 0);

    await handlers.publishTab(client, 'UOWNER', 'huddles', 'huddles');
    assert.equal(listHuddles.mock.callCount(), 0);
    assert.equal(listRecent.mock.callCount(), 1);
    store.close();
  });

  it('gives a channel manager the Huddles list only if they are the owner', () => {
    const managerTabs = buildNavigationBlocks({
      category: 'huddles',
      sub: 'huddle-channels',
      isAppOwner: false,
      isChannelOwner: true,
    })
      .flatMap((block) => block.elements)
      .map((element) => element.text.text);
    assert(!managerTabs.includes('Huddles'));
    assert(managerTabs.includes('Channels'));

    const ownerTabs = buildNavigationBlocks({ category: 'huddles', sub: 'huddles', isAppOwner: true })
      .flatMap((block) => block.elements)
      .map((element) => element.text.text);
    assert(ownerTabs.includes('Huddles'));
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
    store.updateSettings({ daily_update_thread_enabled: true, daily_update_thread_message: 'thread here' });
    store.saveDraft({ main_update_text: 'Today update' });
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
      body: { user: { id: 'UOWNER' }, view: { state: { values: THREAD_TOGGLE_STATE } } },
      client,
      logger: { error: mock.fn() },
    });

    assert.equal(store.getDraft().main_update_text, '', 'the draft is cleared, so Send cannot post it twice');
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

    await handlers.publishTab(client, 'UMANAGER', 'huddles', 'notifications');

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

    await handlers.publishTab(client, 'UMEMBER', 'huddles', 'notifications');

    assert.equal(store.listHuddleSubscriptionsForUser('UMEMBER').length, 1, 'a blip is not a reason to delete it');
    store.close();
  });

  it('loads the tab it is going to draw, not the one that was asked for', async () => {
    const { store, handlers, client } = await setup({ botChannelIds: ['Cmine'] });
    store.upsertHuddleChannel({ channelId: 'Cmine', name: 'mine', isPrivate: false, ownerIds: ['UMANAGER'] });

    // A manager has no Channel Management tabs. Sent to one, they are shown
    // their channels, which used to be drawn empty because nothing was loaded.
    await handlers.publishTab(client, 'UMANAGER', 'channels', 'daily-update');
    const asked = lastHome(client);
    await handlers.publishTab(client, 'UMANAGER', 'huddles', 'huddle-channels');
    const direct = lastHome(client);

    assert(!asked.includes('No huddle channels yet'));
    assert.equal(asked, direct, 'the same view either way');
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

    await handlers.publishTab(client, 'UMEMBER', 'huddles', 'notifications');

    const view = client.views.publish.mock.calls.at(-1).arguments[0].view;
    assert(view.blocks.length <= 100);
    assert(JSON.stringify(view).includes('open_huddle_notification_modal'), 'Add is still there');
    store.close();
  });
});
