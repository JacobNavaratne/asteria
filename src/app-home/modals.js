import { toRichTextInitialValue } from '../utils/messages.js';
import { normalizeTimeValue } from '../utils/time.js';

function buildRichTextInput({ blockId, actionId, label, initialValue, placeholder, optional = false }) {
  return {
    type: 'input',
    block_id: blockId,
    optional,
    label: {
      type: 'plain_text',
      text: label,
    },
    element: {
      type: 'rich_text_input',
      action_id: actionId,
      ...(initialValue ? { initial_value: initialValue } : {}),
      placeholder: {
        type: 'plain_text',
        text: placeholder,
      },
    },
  };
}

function buildPlainTextInput({ blockId, actionId, label, initialValue, placeholder, optional = false }) {
  return {
    type: 'input',
    block_id: blockId,
    optional,
    label: {
      type: 'plain_text',
      text: label,
    },
    element: {
      type: 'plain_text_input',
      action_id: actionId,
      initial_value: initialValue || '',
      placeholder: {
        type: 'plain_text',
        text: placeholder,
      },
    },
  };
}

function toSelectOption(option) {
  return {
    text: { type: 'plain_text', text: option.label },
    value: option.value,
  };
}

function buildStaticSelect({ blockId, actionId, label, options }) {
  const initial = options.find((option) => option.initial) || options[0];
  return {
    type: 'input',
    block_id: blockId,
    label: {
      type: 'plain_text',
      text: label,
    },
    element: {
      type: 'static_select',
      action_id: actionId,
      // Slack requires initial_option to carry `text`; without it views.open fails with
      // invalid_arguments and the modal never appears, so it has to be the same shape
      // as a real option object rather than our internal { value, label } option.
      initial_option: initial ? toSelectOption(initial) : undefined,
      options: options.map(toSelectOption),
    },
  };
}

/** One tick box. Optional, because Slack otherwise insists that it is ticked. */
function buildToggle({ blockId, actionId, label, text, checked }) {
  const option = { text: { type: 'plain_text', text }, value: 'enabled' };
  return {
    type: 'input',
    block_id: blockId,
    optional: true,
    label: { type: 'plain_text', text: label },
    element: {
      type: 'checkboxes',
      action_id: actionId,
      options: [option],
      ...(checked ? { initial_options: [option] } : {}),
    },
  };
}

function buildTimeInput({ blockId, actionId, label, value, fallback }) {
  return {
    type: 'input',
    block_id: blockId,
    label: { type: 'plain_text', text: label },
    element: { type: 'timepicker', action_id: actionId, initial_time: normalizeTimeValue(value, fallback) },
  };
}

export function timezoneOption(zone) {
  return { text: { type: 'plain_text', text: zone.replaceAll('_', ' ') }, value: zone };
}

/** A timezone found by typing a city. */
function buildTimezoneInput({ label, value }) {
  return {
    type: 'input',
    block_id: 'timezone_block',
    label: { type: 'plain_text', text: label },
    element: {
      type: 'external_select',
      action_id: 'timezone',
      min_query_length: 2,
      initial_option: timezoneOption(value || 'UTC'),
      placeholder: { type: 'plain_text', text: 'Type a city, like London' },
    },
  };
}

function buildNote(text) {
  return { type: 'context', elements: [{ type: 'mrkdwn', text }] };
}

/** A settings form. `channelId` travels with it, so Save knows which channel it was for. */
function buildForm({ callbackId, title, channelId = '', submit = 'Save', blocks }) {
  return {
    type: 'modal',
    callback_id: callbackId,
    private_metadata: channelId,
    title: { type: 'plain_text', text: title },
    submit: { type: 'plain_text', text: submit },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks,
  };
}

export const HUDDLE_PAUSE_KEEP = 'keep';

const HuddlePauseOptions = [
  { value: '0', label: 'Not paused' },
  { value: '15', label: 'Paused for 15 minutes' },
  { value: '60', label: 'Paused for 1 hour' },
  { value: '240', label: 'Paused for 4 hours' },
  { value: '1440', label: 'Paused for 1 day' },
];

export function buildHuddleChannelModal({ channel, nowSeconds = Math.floor(Date.now() / 1000) }) {
  const pausedUntil = Number(channel.pausedUntil) || 0;
  const pauseIsActive = pausedUntil > nowSeconds;
  // A pause that is already running is left exactly as it is unless somebody
  // picks something else. The dialog used to preselect the nearest length, so
  // opening it to change an unrelated setting and pressing Save turned "40
  // minutes left" into a fresh hour.
  const pauseOptions = pauseIsActive
    ? [{ value: HUDDLE_PAUSE_KEEP, label: 'Keep the current pause' }, ...HuddlePauseOptions]
    : HuddlePauseOptions;
  const selectedPause = pauseIsActive ? HUDDLE_PAUSE_KEEP : '0';
  const managers = channel.ownerIds || [];

  return {
    type: 'modal',
    callback_id: 'huddle_channel_config_submit',
    private_metadata: channel.channelId,
    title: { type: 'plain_text', text: 'Huddle settings' },
    submit: { type: 'plain_text', text: 'Save' },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks: [
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `Settings for <#${channel.channelId}>. Every change is logged.`,
          },
        ],
      },
      {
        type: 'input',
        block_id: 'huddle_channel_owners_block',
        optional: true,
        label: { type: 'plain_text', text: 'Managers' },
        element: {
          type: 'multi_users_select',
          action_id: 'huddle_channel_owners_value',
          ...(managers.length > 0 ? { initial_users: managers } : {}),
          placeholder: { type: 'plain_text', text: 'Who runs this channel' },
        },
      },
      buildStaticSelect({
        blockId: 'huddle_channel_tracking_block',
        actionId: 'huddle_channel_tracking_value',
        label: 'Track huddles in this channel',
        options: [
          { value: 'on', label: 'On — track, announce and review huddles', initial: !!channel.enabled },
          { value: 'off', label: 'Off — no announcements, reviews or points', initial: !channel.enabled },
        ],
      }),
      buildStaticSelect({
        blockId: 'huddle_channel_replies_block',
        actionId: 'huddle_channel_replies_value',
        label: 'Reply when mentioned',
        options: [
          { value: 'on', label: 'On — answer mentions, even with tracking off', initial: !!channel.autoReplies },
          { value: 'off', label: 'Off — never reply to mentions', initial: !channel.autoReplies },
        ],
      }),
      // The master switch for the configurable trigger words. Separate from
      // "Reply when mentioned": one is the bot's banter, the other is it
      // answering a ping, and a manager may want only one of them silenced.
      buildStaticSelect({
        blockId: 'huddle_channel_trigger_words_block',
        actionId: 'huddle_channel_trigger_words_value',
        label: 'Trigger words + responses',
        options: [
          {
            value: 'on',
            label: 'On - answer the configured trigger words',
            initial: channel.triggersEnabled !== false,
          },
          {
            value: 'off',
            label: 'Off - never answer trigger words here',
            initial: channel.triggersEnabled === false,
          },
        ],
      }),
      buildStaticSelect({
        blockId: 'huddle_channel_restrict_block',
        actionId: 'huddle_channel_restrict_value',
        label: 'Who can trigger me',
        options: [
          { value: 'anyone', label: 'Anyone in the channel', initial: !channel.restrictTriggers },
          { value: 'owners', label: 'Managers only', initial: !!channel.restrictTriggers },
        ],
      }),
      buildStaticSelect({
        blockId: 'huddle_channel_condensed_block',
        actionId: 'huddle_channel_condensed_value',
        label: 'Huddle reviews',
        options: [
          { value: 'off', label: 'Full', initial: !channel.condensed },
          { value: 'on', label: 'Condensed', initial: !!channel.condensed },
        ],
      }),
      buildStaticSelect({
        blockId: 'huddle_channel_pause_block',
        actionId: 'huddle_channel_pause_value',
        label: 'Pause tracking temporarily',
        options: pauseOptions.map((option) => ({
          ...option,
          initial: option.value === selectedPause,
        })),
      }),
    ],
  };
}

/** Slack cuts option text off; keep the whole label readable instead. */
function clipOptionLabel(value, max = 75) {
  const text = String(value || '').trim();
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/**
 * The advanced menu: one tick box per configured trigger, so a manager can
 * silence a single trigger in this channel without turning off every other
 * trigger, and can turn one back on that is off everywhere else.
 *
 * Block and action ids deliberately avoid the `huddle_channel_<op>_` prefix:
 * that pattern is registered as a button handler, and an input action id that
 * matched it would open a modal when the box is ticked.
 */
export function buildChannelTriggersModal({ channelId, triggers = [], overrides = [], triggersEnabled = true }) {
  const enabledById = new Map(overrides.map((entry) => [entry.triggerId, entry.enabled]));
  const entries = triggers.map((trigger) => {
    const words = Array.isArray(trigger.trigger_words) ? trigger.trigger_words : [];
    const label = clipOptionLabel(
      `${trigger.name || words[0] || 'trigger'}${words.length ? ` (${words.join(', ')})` : ''}`,
    );
    return {
      option: { text: { type: 'plain_text', text: label }, value: String(trigger.id) },
      enabled: enabledById.has(Number(trigger.id)) ? enabledById.get(Number(trigger.id)) : !!trigger.enabled,
    };
  });
  const initialOptions = entries.filter((entry) => entry.enabled).map((entry) => entry.option);

  return {
    type: 'modal',
    callback_id: 'huddle_channel_triggers_submit',
    private_metadata: channelId,
    title: { type: 'plain_text', text: 'Trigger words' },
    submit: { type: 'plain_text', text: 'Save' },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks: [
      buildNote(
        `Tick the trigger words that may answer in <#${channelId}>. ` +
          `Master switch: *${triggersEnabled ? 'on' : 'off'}* in Change settings. Every change is logged.`,
      ),
      ...(entries.length > 0
        ? [
            {
              type: 'input',
              block_id: 'channel_triggers_block',
              // Optional, because "none of them" is a valid answer and Slack
              // would otherwise refuse to save an emptied box.
              optional: true,
              label: { type: 'plain_text', text: 'Triggers allowed in this channel' },
              element: {
                type: 'checkboxes',
                action_id: 'channel_triggers_value',
                options: entries.map((entry) => entry.option),
                ...(initialOptions.length > 0 ? { initial_options: initialOptions } : {}),
              },
            },
          ]
        : [
            {
              type: 'section',
              text: { type: 'mrkdwn', text: '_No triggers configured yet. Add one in the admin panel first._' },
            },
          ]),
    ],
  };
}

export function buildDailyUpdateModal({ draft, channelId = '' }) {
  return buildForm({
    callbackId: 'compose_daily_update_submit',
    title: 'Daily update',
    channelId,
    submit: 'Save draft',
    blocks: [
      buildNote(`For <#${channelId}>. Nothing is posted until you press Send.`),
      buildRichTextInput({
        blockId: 'daily_update_main_block',
        actionId: 'daily_update_main_text',
        label: 'Update',
        initialValue: toRichTextInitialValue(draft?.main_update_text),
        placeholder: "Write today's update here",
      }),
      buildPlainTextInput({
        blockId: 'daily_update_song_block',
        actionId: 'daily_update_song_text',
        label: 'Song',
        initialValue: draft?.song_text,
        placeholder: 'A track title or link',
        optional: true,
      }),
      buildPlainTextInput({
        blockId: 'daily_update_event_block',
        actionId: 'daily_update_event_text',
        label: 'Event',
        initialValue: draft?.event_text,
        placeholder: 'Anything you want to announce',
        optional: true,
      }),
    ],
  });
}

export function buildDailyQuestionModal({ settings }) {
  const prompt = buildPlainTextInput({
    blockId: 'daily_question_prompt_block',
    actionId: 'daily_question_prompt',
    label: 'What should the AI ask about?',
    initialValue: settings.daily_question_prompt,
    placeholder: 'Leave empty for the usual prompt',
    optional: true,
  });
  return buildForm({
    callbackId: 'edit_daily_question_submit',
    title: 'Daily question',
    channelId: settings.channel_id,
    blocks: [
      buildToggle({
        blockId: 'daily_question_enabled_block',
        actionId: 'daily_question_enabled',
        label: 'Daily question',
        text: 'Ask a new question every day',
        checked: settings.daily_question_enabled,
      }),
      buildTimeInput({
        blockId: 'daily_question_send_time_block',
        actionId: 'daily_question_send_time',
        label: `Time (${settings.timezone})`.slice(0, 150),
        value: settings.daily_question_send_time,
        fallback: '09:00',
      }),
      buildToggle({
        blockId: 'daily_question_include_block',
        actionId: 'daily_question_include_in_update',
        label: 'Where it goes',
        text: 'Put it inside the daily update, not in its own message',
        checked: settings.daily_question_include_in_daily_update,
      }),
      { ...prompt, element: { ...prompt.element, multiline: true, max_length: 3000 } },
      buildPlainTextInput({
        blockId: 'daily_question_reply_block',
        actionId: 'daily_question_reply_text',
        label: 'Line under the question',
        initialValue: settings.daily_question_reply_text,
        placeholder: 'Reply to this message in a thread!',
        optional: true,
      }),
    ],
  });
}

export function buildReminderModal({ settings }) {
  return buildForm({
    callbackId: 'edit_reminder_submit',
    title: 'Reminder',
    channelId: settings.channel_id,
    blocks: [
      buildToggle({
        blockId: 'daily_update_reminder_enabled_block',
        actionId: 'daily_update_reminder_enabled',
        label: 'Reminder',
        text: 'DM whoever switches this on if no update has been sent',
        checked: settings.daily_update_reminder_enabled,
      }),
      buildTimeInput({
        blockId: 'daily_update_reminder_time_block',
        actionId: 'daily_update_reminder_time',
        label: 'Remind me at',
        value: settings.daily_update_reminder_time,
        fallback: '17:00',
      }),
      buildTimezoneInput({ label: 'Timezone for this channel', value: settings.timezone }),
    ],
  });
}

export function buildThreadMessageModal({ settings }) {
  return buildForm({
    callbackId: 'edit_thread_message_submit',
    title: 'Follow-up message',
    channelId: settings.channel_id,
    blocks: [
      buildToggle({
        blockId: 'daily_update_thread_toggle_block',
        actionId: 'daily_update_thread_enabled',
        label: 'Follow-up message',
        text: 'Post this straight after the daily update',
        checked: settings.daily_update_thread_enabled,
      }),
      buildRichTextInput({
        blockId: 'thread_message_block',
        actionId: 'thread_message_content',
        label: 'Message',
        initialValue: toRichTextInitialValue(settings.daily_update_thread_message),
        placeholder: 'For example: :thread: here please!!',
      }),
    ],
  });
}

export function buildWelcomeMessageModal({ settings }) {
  return buildForm({
    callbackId: 'edit_welcome_message_submit',
    title: 'Welcome message',
    channelId: settings.channel_id,
    blocks: [
      buildToggle({
        blockId: 'welcomer_enabled_block',
        actionId: 'welcomer_enabled',
        label: 'Welcome message',
        text: 'Welcome everyone who joins the channel',
        checked: settings.welcomer_enabled,
      }),
      buildRichTextInput({
        blockId: 'welcome_message_block',
        actionId: 'welcome_message_content',
        label: 'Message',
        initialValue: toRichTextInitialValue(settings.welcome_message_content),
        placeholder: 'Welcome to the channel!',
      }),
      buildNote('Type `{user}` where you want their name.'),
      buildPlainTextInput({
        blockId: 'rules_canvas_block',
        actionId: 'rules_canvas_url',
        label: 'Link to the rules',
        initialValue: settings.rules_canvas_url,
        placeholder: 'https://...',
        optional: true,
      }),
    ],
  });
}

export function buildPingGroupModal({ selectedGroup = null, channelId = '' }) {
  return {
    type: 'modal',
    callback_id: 'edit_ping_group_submit',
    private_metadata: channelId,
    title: { type: 'plain_text', text: 'Ping group' },
    submit: { type: 'plain_text', text: 'Save' },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks: [
      {
        type: 'input',
        block_id: 'ping_group_block',
        optional: true,
        label: { type: 'plain_text', text: 'Ping group' },
        element: {
          type: 'external_select',
          action_id: 'select_ping_user_group',
          min_query_length: 1,
          placeholder: {
            type: 'plain_text',
            text: 'Start typing a user group name or handle',
          },
          ...(selectedGroup
            ? {
                initial_option: {
                  text: { type: 'plain_text', text: selectedGroup.label },
                  value: selectedGroup.id,
                },
              }
            : {}),
        },
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: 'Everyone who joins the channel is added to this group, and can opt out. Leave it empty to ping nobody.',
          },
        ],
      },
    ],
  };
}

export function buildGeneralModal({ settings }) {
  return buildForm({
    callbackId: 'edit_general_submit',
    title: 'General',
    blocks: [
      buildPlainTextInput({
        blockId: 'bot_name_block',
        actionId: 'bot_display_name',
        label: 'Name',
        initialValue: settings.bot_display_name || 'Asteria',
        placeholder: 'Asteria',
      }),
      buildTimezoneInput({ label: 'Default timezone', value: settings.timezone }),
      {
        type: 'input',
        block_id: 'personal_channel_block',
        optional: true,
        label: { type: 'plain_text', text: "Owner's channel" },
        element: {
          type: 'conversations_select',
          action_id: 'personal_channel_id',
          filter: { include: ['public', 'private'], exclude_bot_users: true },
          ...(settings.personal_channel_id ? { initial_conversation: settings.personal_channel_id } : {}),
          placeholder: { type: 'plain_text', text: 'Pick a channel' },
        },
      },
    ],
  });
}

export function buildSyncModal({ settings }) {
  return buildForm({
    callbackId: 'edit_sync_submit',
    title: 'Todoist sync',
    blocks: [
      {
        type: 'input',
        block_id: 'sync_enabled_block',
        optional: true,
        label: { type: 'plain_text', text: 'Enable Two-way Sync' },
        element: {
          type: 'checkboxes',
          action_id: 'sync_enabled',
          options: [
            {
              text: { type: 'plain_text', text: 'Enable sync between Slack List and Todoist' },
              value: 'enabled',
            },
          ],
          initial_options: settings.enabled
            ? [
                {
                  text: { type: 'plain_text', text: 'Enable sync between Slack List and Todoist' },
                  value: 'enabled',
                },
              ]
            : [],
        },
      },
      {
        type: 'input',
        block_id: 'sync_todoist_api_token_block',
        label: { type: 'plain_text', text: 'Todoist API token' },
        element: {
          type: 'plain_text_input',
          action_id: 'sync_todoist_api_token',
          // Never sent back to the screen once saved. Blank keeps it.
          placeholder: {
            type: 'plain_text',
            text: settings.todoist_api_token
              ? 'Saved. Leave blank to keep it, or paste a new one.'
              : 'Create one in Todoist App Management (read/write scopes)',
          },
        },
      },
      {
        type: 'input',
        block_id: 'sync_slack_list_id_block',
        label: { type: 'plain_text', text: 'Slack List link' },
        element: {
          type: 'plain_text_input',
          action_id: 'sync_slack_list_id',
          initial_value: settings.slack_list_id || '',
          placeholder: { type: 'plain_text', text: 'Paste the link to the list, or its ID' },
        },
      },
      {
        type: 'input',
        block_id: 'sync_todoist_project_name_block',
        label: { type: 'plain_text', text: 'Todoist project name' },
        element: {
          type: 'plain_text_input',
          action_id: 'sync_todoist_project_name',
          initial_value: settings.todoist_project_name || 'Public Slack To Do List',
          placeholder: { type: 'plain_text', text: 'Project that tasks are created in' },
        },
      },
      {
        type: 'input',
        block_id: 'sync_notification_channel_id_block',
        optional: true,
        label: { type: 'plain_text', text: 'Channel for Task Completed messages' },
        element: {
          type: 'conversations_select',
          action_id: 'sync_notification_channel_id',
          filter: { include: ['public', 'private'], exclude_bot_users: true },
          ...(settings.notification_channel_id ? { initial_conversation: settings.notification_channel_id } : {}),
          placeholder: { type: 'plain_text', text: 'Pick a channel' },
        },
      },
      {
        type: 'input',
        block_id: 'sync_poll_interval_block',
        label: { type: 'plain_text', text: 'Poll interval (seconds)' },
        element: {
          type: 'plain_text_input',
          action_id: 'sync_poll_interval',
          initial_value: String(settings.poll_interval_seconds || 300),
          placeholder: { type: 'plain_text', text: 'How often Slack is checked for new items' },
        },
      },
      {
        type: 'input',
        block_id: 'sync_webhook_secret_block',
        label: { type: 'plain_text', text: 'Webhook secret' },
        element: {
          type: 'plain_text_input',
          action_id: 'sync_webhook_secret',
          placeholder: {
            type: 'plain_text',
            text: settings.webhook_secret
              ? 'Saved. Leave blank to keep it, or paste a new one.'
              : 'Shared secret used to verify Todoist webhooks (HMAC)',
          },
        },
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: 'For instant updates, create a Todoist webhook pointing at `{public base URL}/webhooks/todoist` with the secret above as the HMAC key.',
          },
        ],
      },
    ],
  });
}

export function buildHomeAssistantModal({ settings }) {
  return buildForm({
    callbackId: 'edit_home_assistant_submit',
    title: 'Home Assistant',
    blocks: [
      {
        type: 'input',
        block_id: 'home_assistant_url_block',
        label: { type: 'plain_text', text: 'Home Assistant URL' },
        element: {
          type: 'plain_text_input',
          action_id: 'home_assistant_url',
          initial_value: settings.home_assistant_url || '',
          placeholder: { type: 'plain_text', text: 'https://home.example.com' },
        },
      },
      {
        type: 'input',
        block_id: 'home_assistant_token_block',
        label: { type: 'plain_text', text: 'Long-lived access token' },
        element: {
          type: 'plain_text_input',
          action_id: 'home_assistant_token',
          // Never sent back to the screen once saved. Blank keeps it.
          placeholder: {
            type: 'plain_text',
            text: settings.home_assistant_token
              ? 'Saved. Leave blank to keep it, or paste a new one.'
              : 'Long-lived access token',
          },
        },
      },
      {
        type: 'input',
        block_id: 'home_assistant_steps_entity_block',
        label: { type: 'plain_text', text: 'Steps counter entity ID' },
        element: {
          type: 'plain_text_input',
          action_id: 'home_assistant_steps_entity',
          initial_value: settings.home_assistant_steps_entity || '',
          placeholder: { type: 'plain_text', text: 'sensor.step_counter' },
        },
      },
    ],
  });
}

export function buildQuestionTestModal({ channelId = '' } = {}) {
  return {
    type: 'modal',
    callback_id: 'test_daily_question_submit',
    private_metadata: channelId,
    title: { type: 'plain_text', text: 'Try a question' },
    submit: { type: 'plain_text', text: 'Generate' },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks: [
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `Writes a new question for <#${channelId}>, then shows it to you or posts it.`,
          },
        ],
      },
      {
        type: 'input',
        block_id: 'question_test_mode_block',
        label: { type: 'plain_text', text: 'What should happen with the question?' },
        element: {
          type: 'radio_buttons',
          action_id: 'question_test_mode',
          options: [
            {
              text: { type: 'plain_text', text: 'Just show me' },
              value: 'preview',
            },
            {
              text: { type: 'plain_text', text: 'Post it in the channel' },
              value: 'send',
            },
          ],
          initial_option: {
            text: { type: 'plain_text', text: 'Just show me' },
            value: 'preview',
          },
        },
      },
    ],
  };
}

export function buildQuestionPreviewModal({ questionText }) {
  return {
    type: 'modal',
    callback_id: 'question_preview_view',
    title: { type: 'plain_text', text: 'Your question' },
    close: { type: 'plain_text', text: 'Close' },
    blocks: [
      {
        type: 'section',
        text: { type: 'mrkdwn', text: questionText || '_No question was generated._' },
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: 'This is only a preview. Nothing was posted to the channel.',
          },
        ],
      },
    ],
  };
}

/** Shown at once while the question is being written, which can take a while. */
export function buildQuestionWorkingModal() {
  return {
    type: 'modal',
    callback_id: 'question_test_working_view',
    title: { type: 'plain_text', text: 'Try a question' },
    close: { type: 'plain_text', text: 'Close' },
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: ':hourglass_flowing_sand: Writing a question. This usually takes a few seconds.',
        },
      },
    ],
  };
}

export function buildQuestionTestErrorModal({ text }) {
  return {
    type: 'modal',
    callback_id: 'question_test_error_view',
    title: { type: 'plain_text', text: 'Try a question' },
    close: { type: 'plain_text', text: 'Close' },
    blocks: [{ type: 'section', text: { type: 'mrkdwn', text } }],
  };
}

/**
 * The owner's side: pick the pass-through channel and write its form.
 *
 * `questions` is one question per line; a line ending in `| required` has to be
 * answered before the form submits.
 */
export function buildPassthroughChannelModal({ channel = null, mainChannelId = '' } = {}) {
  const editing = Boolean(channel?.channel_id);
  const questionLines =
    (channel?.questions || []).length > 0
      ? channel.questions
          .map((question) => (question.required ? `${question.label} | required` : question.label))
          .join('\n')
      : '';
  const blocks = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: editing
          ? `Editing the entry form for <#${channel.channel_id}>. Requests are announced in the main channel and voted on in the thread.`
          : 'Pick the channel people should be able to request access to. Requests are announced in the main channel and voted on in the thread.',
      },
    },
    {
      type: 'input',
      block_id: 'passthrough_channel_block',
      label: { type: 'plain_text', text: 'Channel' },
      element: {
        type: 'conversations_select',
        action_id: 'passthrough_channel_value',
        ...(editing ? { initial_conversation: channel.channel_id } : {}),
        filter: { include: ['public', 'private'], exclude_bot_users: true },
        placeholder: { type: 'plain_text', text: 'Pick a channel' },
      },
    },
    {
      type: 'input',
      block_id: 'passthrough_label_block',
      optional: true,
      label: { type: 'plain_text', text: 'Label (optional)' },
      element: {
        type: 'plain_text_input',
        action_id: 'passthrough_label_value',
        initial_value: channel?.label || '',
        placeholder: { type: 'plain_text', text: 'What this channel is for' },
      },
    },
    {
      type: 'input',
      block_id: 'passthrough_questions_block',
      label: { type: 'plain_text', text: 'Entry form questions' },
      element: {
        type: 'plain_text_input',
        action_id: 'passthrough_questions_value',
        multiline: true,
        initial_value: questionLines,
        placeholder: {
          type: 'plain_text',
          text: 'One question per line.\nWhy do you want in?\nWhat do you build | required',
        },
      },
      hint: {
        type: 'plain_text',
        text: 'One question per line. Add "| required" to a line to make it mandatory. Up to 10.',
      },
    },
    {
      type: 'input',
      block_id: 'passthrough_main_block',
      optional: true,
      label: { type: 'plain_text', text: 'Announce requests in (optional)' },
      element: {
        type: 'conversations_select',
        action_id: 'passthrough_main_value',
        ...(channel?.main_channel_id || mainChannelId
          ? { initial_conversation: channel?.main_channel_id || mainChannelId }
          : {}),
        filter: { include: ['public', 'private'], exclude_bot_users: true },
        placeholder: { type: 'plain_text', text: 'The main channel' },
      },
      hint: { type: 'plain_text', text: 'Leave empty to use the main channel.' },
    },
  ];

  return {
    type: 'modal',
    callback_id: 'passthrough_channel_submit',
    private_metadata: channel?.channel_id || '',
    title: { type: 'plain_text', text: editing ? 'Edit entry form' : 'Pass-through channel' },
    submit: { type: 'plain_text', text: 'Save' },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks,
  };
}

/** The person's side: whatever questions the owner wrote, as real inputs. */
export function buildPassthroughRequestModal({ channel, meta = '' }) {
  const questions = channel?.questions || [];
  const blocks = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `Your answers go to the owner of <#${channel.channel_id}> and anyone they ask to vote. They are not posted in the channel.`,
      },
    },
    ...questions.map((question) => ({
      type: 'input',
      block_id: `passthrough_answer_${question.id}`,
      optional: !question.required,
      label: { type: 'plain_text', text: question.label.slice(0, 150) },
      element: {
        type: 'plain_text_input',
        action_id: 'passthrough_answer_value',
        multiline: true,
        max_length: 500,
      },
    })),
  ];

  if (questions.length === 0) {
    blocks.push({
      type: 'section',
      text: { type: 'mrkdwn', text: '_This channel has no questions yet, so there is nothing to ask._' },
    });
  }

  return {
    type: 'modal',
    callback_id: 'passthrough_request_submit',
    private_metadata: meta || channel?.channel_id || '',
    title: { type: 'plain_text', text: 'Request access' },
    submit: { type: 'plain_text', text: 'Send request' },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks,
  };
}

/**
 * The owner's test run: one field, who to send it to. Everything else about the
 * form is already decided by the channel's settings.
 */
export function buildPassthroughTestModal({ channel, defaultUserId = '' } = {}) {
  return {
    type: 'modal',
    callback_id: 'passthrough_test_submit',
    private_metadata: channel?.channel_id || '',
    title: { type: 'plain_text', text: 'Send a test form' },
    submit: { type: 'plain_text', text: 'Send test' },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `Asteria will DM that person a real copy of the entry form for <#${channel?.channel_id}>. Filling it in shows you what a submission looks like, and files nothing.`,
        },
      },
      {
        type: 'input',
        block_id: 'passthrough_test_user_block',
        label: { type: 'plain_text', text: 'Send the test to' },
        element: {
          type: 'users_select',
          action_id: 'passthrough_test_user',
          ...(defaultUserId ? { initial_user: defaultUserId } : {}),
          placeholder: { type: 'plain_text', text: 'Pick a person' },
        },
      },
    ],
  };
}

const HUDDLE_NOTIFICATION_MODES = [
  {
    value: 'thread',
    label: 'Thread ping',
    description: 'Mention me in the huddle thread',
  },
  {
    value: 'dm',
    label: 'DM only',
    description: 'Send me a direct message',
  },
  {
    value: 'both',
    label: 'Thread ping + DM',
    description: 'Both the thread mention and a DM',
  },
];

export { HUDDLE_NOTIFICATION_MODES };

/** Set up (or change) huddle-start notifications for one channel. */
export function buildHuddleNotificationModal({ channels = [], existing = null } = {}) {
  const options = (channels || []).slice(0, 100).map((channel) => ({
    text: { type: 'plain_text', text: `#${String(channel.name || channel.id).slice(0, 70)}` },
    value: channel.id,
  }));
  const existingIndex = existing?.channelId ? options.findIndex((option) => option.value === existing.channelId) : -1;
  const selectedChannel = existingIndex >= 0 ? options[existingIndex] : options[0];
  const selectedMode =
    HUDDLE_NOTIFICATION_MODES.find((mode) => mode.value === existing?.mode) || HUDDLE_NOTIFICATION_MODES[0];

  return {
    type: 'modal',
    callback_id: 'huddle_notification_submit',
    private_metadata: existing?.channelId || '',
    title: { type: 'plain_text', text: 'Huddle notifications' },
    submit: { type: 'plain_text', text: 'Save' },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks: [
      {
        type: 'input',
        block_id: 'huddle_sub_channel_block',
        label: { type: 'plain_text', text: 'Channel' },
        element: {
          type: 'static_select',
          action_id: 'huddle_sub_channel',
          placeholder: { type: 'plain_text', text: 'Pick a channel' },
          options,
          ...(selectedChannel ? { initial_option: selectedChannel } : {}),
        },
      },
      {
        type: 'input',
        block_id: 'huddle_sub_mode_block',
        label: { type: 'plain_text', text: 'How should I notify you?' },
        element: {
          type: 'static_select',
          action_id: 'huddle_sub_mode',
          options: HUDDLE_NOTIFICATION_MODES.map((mode) => ({
            text: { type: 'plain_text', text: mode.label },
            description: { type: 'plain_text', text: mode.description },
            value: mode.value,
          })),
          initial_option: {
            text: { type: 'plain_text', text: selectedMode.label },
            description: { type: 'plain_text', text: selectedMode.description },
            value: selectedMode.value,
          },
        },
      },
      {
        type: 'input',
        block_id: 'huddle_sub_message_block',
        optional: true,
        label: { type: 'plain_text', text: 'Custom message' },
        element: {
          type: 'plain_text_input',
          action_id: 'huddle_sub_message',
          max_length: 200,
          initial_value: existing?.message || '',
          placeholder: { type: 'plain_text', text: 'e.g. jump in! (empty sends the default message)' },
        },
      },
    ],
  };
}
