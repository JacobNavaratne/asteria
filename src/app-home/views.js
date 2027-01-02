import { DateTime } from 'luxon';
import { huddlePageUrl } from '../huddles/urls.js';
import { contentToMrkdwn } from '../utils/messages.js';

// Names, order and icons follow the website's menu, so the two read as one thing.
const TABS = [
  { id: 'home', label: '📊 Home' },
  { id: 'channels', label: '#️⃣ Channels', managerOnly: true },
  { id: 'notifications', label: '🔔 Notifications' },
  { id: 'more', label: '⚙️ More', adminOnly: true },
];

const CHANNEL_PAGES = [
  { id: 'huddles', label: '🎧 Huddles' },
  { id: 'daily', label: '📣 Daily update' },
];

export const MORE_PAGES = [
  { id: 'general', label: 'General', about: "Asteria's name, the default timezone and the owner's channel." },
  { id: 'passthrough', label: 'Pass-through', about: 'Channels people can ask to be let into.' },
  { id: 'recent', label: 'Recent huddles', about: 'The last ten huddles in every channel.' },
  { id: 'logs', label: 'Logs', about: 'Who changed or triggered what.' },
  { id: 'delete', label: 'Delete a message', about: 'Remove something Asteria posted.' },
  // These two hold passwords for the owner's own accounts.
  { id: 'sync', label: 'Todoist sync', about: 'Keep a Slack List and Todoist in step.', ownerOnly: true },
  { id: 'home-assistant', label: 'Home Assistant', about: 'Your step count in the Daily Update.', ownerOnly: true },
];

function buildActionRow(buttons, blockId) {
  return {
    type: 'actions',
    block_id: blockId,
    elements: buttons,
  };
}

function button(actionId, label, { value = '', primary = false, ...extra } = {}) {
  return {
    type: 'button',
    action_id: actionId,
    text: { type: 'plain_text', text: label },
    ...(value ? { value } : {}),
    ...(primary ? { style: 'primary' } : {}),
    ...extra,
  };
}

function text(value) {
  return { type: 'section', text: { type: 'mrkdwn', text: value } };
}

function context(value) {
  return { type: 'context', elements: [{ type: 'mrkdwn', text: value }] };
}

/** Every navigation button carries where it goes as `tab/page`. */
function navButton(tab, page, label, options = {}) {
  const id = ['navigate', tab, page].filter(Boolean).join('_').replace(/-/g, '_');
  return button(id, label, { ...options, value: `${tab}/${page}` });
}

export function buildNavigationBlocks({ tab, isAdmin = false, isManager = false }) {
  const shown = TABS.filter((entry) => (!entry.adminOnly || isAdmin) && (!entry.managerOnly || isManager));
  return [
    buildActionRow(
      shown.map((entry) => navButton(entry.id, '', entry.label, { primary: entry.id === tab })),
      'navigation',
    ),
  ];
}

/** Title, any message about what just happened, the tabs, then the page itself. */
function page({ name, title, notice, navigation, blocks }) {
  return {
    type: 'home',
    callback_id: `asteria_home_${name}`,
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: title } },
      ...buildBanner(notice),
      ...(navigation ?? []),
      ...blocks,
    ],
  };
}

function buildBanner(notice) {
  if (!notice) {
    return [];
  }

  return [
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: notice,
        },
      ],
    },
  ];
}

/**
 * Slack caps a single mrkdwn section at 3000 characters and a Home view at
 * 100 blocks. A list made of user/channel text (logs, huddle lines) can grow
 * past that, and the whole publish is rejected with invalid_blocks, so it is
 * split into safe section blocks instead.
 */
function mrkdwnSections(lines, emptyText) {
  if (!lines || lines.length === 0) {
    return [{ type: 'section', text: { type: 'mrkdwn', text: emptyText } }];
  }
  const chunks = [];
  let current = '';
  for (const raw of lines) {
    const line = String(raw ?? '').slice(0, 2800);
    if (current && current.length + 1 + line.length > 2800) {
      chunks.push(current);
      current = line;
    } else {
      current = current ? `${current}\n${line}` : line;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks.slice(0, 80).map((text) => ({ type: 'section', text: { type: 'mrkdwn', text } }));
}

export function buildStartView({
  standing = {},
  leaderboard = [],
  notice,
  navigation,
  isManager = false,
  baseUrl = '',
}) {
  const points = Number(standing.points) || 0;
  const ranked = leaderboard.map((row, index) => `${index + 1}. <@${row.user_id}> · *${row.points}*`);
  return page({
    name: 'home',
    title: 'Home',
    notice,
    navigation,
    blocks: [
      text(
        points > 0 && standing.rank > 0
          ? `*You have ${points} points*\nYou are number ${standing.rank} of ${standing.ranked}.`
          : '*You have no points yet*\nJoin a huddle in a channel Asteria is in to start scoring.',
      ),
      buildActionRow(
        [
          ...(isManager ? [navButton('channels', 'daily', 'Write a daily update', { primary: true })] : []),
          button('open_huddle_notification_modal', 'Tell me about huddles', { primary: !isManager }),
          ...(baseUrl ? [button('open_dashboard', 'Open the dashboard', { url: `${baseUrl}/dashboard` })] : []),
        ],
        'home_actions',
      ),
      { type: 'divider' },
      text('*Leaderboard*'),
      ...mrkdwnSections(ranked, '_No points yet._'),
      context('1 point a minute in a huddle, 5 for starting one, and 5, 3 and 1 for the longest stays.'),
    ],
  });
}

const PICKER_GROUP_SIZE = 100;

/** Slack takes 100 options in a menu, or 100 groups of 100. */
function buildChannelPicker(channels, selectedId) {
  const options = channels.map((channel) => ({
    text: { type: 'plain_text', text: clipText(`#${channel.name || channel.channelId}`, 75) },
    value: channel.channelId,
  }));
  const groups = [];
  for (let index = 0; index < options.length; index += PICKER_GROUP_SIZE) {
    const part = options.slice(index, index + PICKER_GROUP_SIZE);
    groups.push({
      label: { type: 'plain_text', text: clipText(`${part[0].text.text} to ${part.at(-1).text.text}`, 75) },
      options: part,
    });
  }
  return {
    type: 'static_select',
    action_id: 'select_channel',
    placeholder: { type: 'plain_text', text: 'Pick a channel' },
    initial_option: options.find((option) => option.value === selectedId),
    ...(groups.length > 1 ? { option_groups: groups } : { options }),
  };
}

function onOff(value) {
  return value ? 'On' : 'Off';
}

function buildChannelHuddleBlocks(channel, now) {
  const value = channel.channelId;
  const pausedUntil = Number(channel.pausedUntil) || 0;
  const paused = pausedUntil > now;
  const managers = (channel.ownerIds || []).map((id) => `<@${id}>`).join(' ') || '_nobody yet_';
  const status = paused
    ? `:double_vertical_bar: *Paused* until <!date^${pausedUntil}^{date_short_pretty} at {time}|later>`
    : channel.enabled
      ? ':large_green_circle: *Tracking huddles*'
      : ':red_circle: *Not tracking huddles*';
  return [
    text(
      [
        status,
        `Bot replies: *${onOff(channel.autoReplies)}*`,
        `Trigger words + responses: *${onOff(channel.triggersEnabled ?? true)}*`,
        `Managers only: *${onOff(channel.restrictTriggers)}*`,
        `Condensed review: *${onOff(channel.condensed)}*`,
        `Managers: ${managers}`,
      ].join('\n'),
    ),
    buildActionRow(
      [
        button(`huddle_channel_configure_${value}`, 'Change settings', { value, primary: true }),
        button(`huddle_channel_triggers_${value}`, 'Advanced triggers', { value }),
        ...(paused ? [button(`huddle_channel_resume_${value}`, 'Resume now', { value })] : []),
        button(`huddle_channel_toggle_tracking_${value}`, channel.enabled ? 'Turn tracking off' : 'Turn tracking on', {
          value,
        }),
      ],
      'huddle_channel_actions',
    ),
  ];
}

function settingRow(title, detail, actionId, value) {
  return { ...text(`*${title}*\n${detail}`), accessory: button(actionId, 'Change', { value }) };
}

function buildChannelDailyBlocks({ settings, draft, isAdmin }) {
  const value = settings.channel_id;
  const written = contentToMrkdwn(draft?.main_update_text).trim();
  const extras = [
    draft?.song_text ? `*Song:* ${contentToMrkdwn(draft.song_text)}` : '',
    draft?.event_text ? `*Event:* ${contentToMrkdwn(draft.event_text)}` : '',
  ].filter(Boolean);
  const group = settings.daily_update_ping_user_group_id;
  return [
    text(
      written
        ? ['*Your draft*', clipText(written, 2000), ...extras].join('\n')
        : "*Today's update*\nNothing written yet.",
    ),
    buildActionRow(
      written
        ? [
            button('send_daily_update', 'Send update', {
              value,
              primary: true,
              confirm: {
                title: { type: 'plain_text', text: 'Send this update?' },
                text: {
                  type: 'mrkdwn',
                  text: `It goes to <#${value}> now, under your name${group ? `, and pings <!subteam^${group}>` : ''}.`,
                },
                confirm: { type: 'plain_text', text: 'Send' },
                deny: { type: 'plain_text', text: 'Not yet' },
              },
            }),
            button('open_daily_update_modal', 'Edit', { value }),
          ]
        : [button('open_daily_update_modal', 'Write update', { value, primary: true })],
      'daily_update_actions',
    ),
    { type: 'divider' },
    settingRow(
      'Daily question',
      settings.daily_question_enabled
        ? settings.daily_question_include_in_daily_update
          ? 'On, inside the daily update'
          : `On, every day at ${settings.daily_question_send_time}`
        : 'Off',
      'open_daily_question_modal',
      value,
    ),
    settingRow(
      'Welcome message',
      settings.welcomer_enabled ? 'On, for everyone who joins' : 'Off',
      'open_welcome_message_modal',
      value,
    ),
    settingRow(
      'Reminder',
      `${
        settings.daily_update_reminder_enabled
          ? `On, at ${settings.daily_update_reminder_time}${settings.contact_user_id ? ` to <@${settings.contact_user_id}>` : ''}`
          : 'Off'
      } · times are ${settings.timezone}`,
      'open_reminder_modal',
      value,
    ),
    settingRow(
      'Follow-up message',
      settings.daily_update_thread_enabled ? 'On, straight after the update' : 'Off',
      'open_thread_message_modal',
      value,
    ),
    ...(isAdmin
      ? [settingRow('Ping group', group ? `<!subteam^${group}>` : 'Nobody is pinged', 'open_ping_group_modal', value)]
      : []),
    buildActionRow([button('open_question_test_modal', 'Try a daily question', { value })], 'daily_question_actions'),
  ];
}

export function buildChannelsView({
  channels = [],
  channel = null,
  channelPage = 'huddles',
  daily = null,
  draft = null,
  notice,
  navigation,
  isAdmin = false,
}) {
  if (!channel) {
    return page({
      name: 'channels',
      title: 'Channels',
      notice,
      navigation,
      blocks: [text('_No channels yet. Add Asteria to a channel you manage and it will show up here._')],
    });
  }
  const now = Math.floor(Date.now() / 1000);
  return page({
    name: `channels_${channelPage}`,
    title: 'Channels',
    notice,
    navigation,
    blocks: [
      buildActionRow(
        [
          buildChannelPicker(channels, channel.channelId),
          ...CHANNEL_PAGES.map((entry) =>
            navButton('channels', entry.id, entry.label, { primary: entry.id === channelPage }),
          ),
        ],
        // The picker keeps what was last chosen in it for as long as its block
        // keeps its name, so the name follows the channel being shown.
        `channel_picker_${channel.channelId}`,
      ),
      text(`*<#${channel.channelId}>*`),
      ...(channel.banned ? [text(':no_entry: An admin has switched Asteria off in this channel.')] : []),
      ...(channelPage === 'daily'
        ? buildChannelDailyBlocks({ settings: daily, draft, isAdmin })
        : buildChannelHuddleBlocks(channel, now)),
    ],
  });
}

function buildMoreView({ notice, navigation, isOwner }) {
  return page({
    name: 'more',
    title: 'More',
    notice,
    navigation,
    blocks: MORE_PAGES.filter((entry) => isOwner || !entry.ownerOnly).map((entry) => ({
      ...text(`*${entry.label}*\n${entry.about}`),
      accessory: navButton('more', entry.id, 'Open'),
    })),
  });
}

function buildGeneralView({ settings, notice, navigation }) {
  const channelId = settings.personal_channel_id;
  return page({
    name: 'general',
    title: 'General',
    notice,
    navigation,
    blocks: [
      text(
        [
          `*Name:* ${settings.bot_display_name || 'Asteria'}`,
          `*Default timezone:* ${settings.timezone}`,
          `*Owner:* ${settings.personal_channel_owner_id ? `<@${settings.personal_channel_owner_id}>` : '_not set_'}`,
          `*Owner's channel:* ${channelId ? `<#${channelId}>` : '_not set_'}`,
        ].join('\n'),
      ),
      context("The owner's channel also gets their steps, OpenCode spend and status changes."),
      buildActionRow([button('open_general_modal', 'Change settings', { primary: true })], 'general_actions'),
    ],
  });
}

function buildSyncView({ settings, notice, navigation }) {
  const configured = Boolean(settings.todoist_api_token && settings.slack_list_id);
  return page({
    name: 'sync',
    title: 'Todoist sync',
    notice,
    navigation,
    blocks: [
      text('New items in the Slack List become Todoist tasks. Finishing a task ticks it off in the list.'),
      text(`*Status:* ${configured ? onOff(settings.enabled) : 'Not set up'}`),
      buildActionRow([button('open_sync_modal', 'Change settings', { primary: true })], 'sync_actions'),
    ],
  });
}

function buildHomeAssistantView({ settings, notice, navigation }) {
  const configured = Boolean(
    settings.home_assistant_url && settings.home_assistant_token && settings.home_assistant_steps_entity,
  );
  return page({
    name: 'home_assistant',
    title: 'Home Assistant',
    notice,
    navigation,
    blocks: [
      text('Adds your step count to the Daily Update in your own channel.'),
      text(`*Status:* ${configured ? 'Set up' : 'Not set up'}`),
      buildActionRow(
        [
          button('open_home_assistant_modal', 'Change settings', { primary: true }),
          ...(configured ? [button('test_home_assistant_steps', 'Test it')] : []),
        ],
        'home_assistant_actions',
      ),
    ],
  });
}

function formatHuddleSummary(huddle, timezone, baseUrl = '') {
  const startLabel = huddle.started_at
    ? DateTime.fromSeconds(huddle.started_at, { zone: timezone || 'UTC' }).toFormat('d LLL yyyy, HH:mm')
    : 'unknown date';
  const channelId = huddle.channel_id || '';
  // A private channel is not named or linked. `<#id>` resolves to the channel
  // name for anyone who is in it, which is the leak, so the owner gets the raw
  // id and everyone else gets a neutral label.
  const channel = huddle.privateChannel
    ? huddle.isOwnerUser
      ? `private channel (${channelId})`
      : 'a private channel'
    : channelId.startsWith('D') || channelId.startsWith('G')
      ? 'a DM'
      : channelId
        ? `<#${channelId}>`
        : 'unknown channel';
  const status = huddle.status === 'active' ? ' · :large_blue_circle: active now' : '';
  // The link only exists for a huddle we can prove a host for, and only for a
  // huddle that has actually got a call id, so it is never a dead link.
  const link = huddle.call_id && baseUrl ? ` · <${huddlePageUrl(baseUrl, huddle.call_id)}|open stats>` : '';
  return `• ${channel} · ${startLabel}${status}${link}`;
}

export function buildHuddlesView({ huddles, notice, timezone, navigation, baseUrl = '' }) {
  return {
    type: 'home',
    callback_id: 'asteria_home_huddles',
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: 'Recent huddles' } },
      ...buildBanner(notice),
      ...(navigation ?? []),
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          // The old copy said a review could be generated from a DM prompt.
          // Prompts are thread-only now, so anyone reading it would have gone
          // looking for a button that is not there.
          text: "Huddles from channels Asteria is in, most recent first. Open the stats for any huddle; the review prompt, if one was sent, is in that huddle's Slack thread.",
        },
      },
      ...mrkdwnSections(
        huddles.map((huddle) => formatHuddleSummary(huddle, timezone, baseUrl)),
        '_No huddles recorded yet._',
      ),
    ],
  };
}

const NOTIFICATION_MODE_LABELS = {
  thread: 'Thread ping',
  dm: 'DM only',
  both: 'Thread ping + DM',
};

export function buildNotificationsView({ subscriptions = [], channels = [], notice, navigation }) {
  const channelById = new Map((channels || []).map((channel) => [channel.id, channel]));
  const rows = (subscriptions || []).flatMap((sub) => {
    const channel = channelById.get(sub.channelId);
    const label = `<#${sub.channelId}>${channel?.name ? ` · _#${channel.name}_` : ''}`;
    const modeLabel = NOTIFICATION_MODE_LABELS[sub.mode] || sub.mode;
    const custom = sub.message ? `\n_Custom message:_ ${sub.message}` : '';
    return [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*${label}*\n${modeLabel}${custom}`,
        },
      },
      buildActionRow(
        [
          {
            type: 'button',
            action_id: `huddle_sub_edit_${sub.channelId}`,
            text: { type: 'plain_text', text: 'Change' },
            value: sub.channelId,
          },
          {
            type: 'button',
            action_id: `huddle_sub_remove_${sub.channelId}`,
            text: { type: 'plain_text', text: 'Turn off' },
            value: sub.channelId,
            style: 'danger',
          },
        ],
        `huddle_sub_actions_${sub.channelId}`,
      ),
    ];
  });
  const canAdd = (channels || []).length > 0;

  return {
    type: 'home',
    callback_id: 'asteria_home_notifications',
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: 'Notifications' } },
      ...buildBanner(notice),
      ...(navigation ?? []),
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: 'Choose a channel and I will ping you when a huddle starts there. Pick a thread ping, a DM, or both, and add your own message if you want.',
        },
      },
      // Above the list, not under it. A view holds a hundred blocks, and the
      // end of a long list is the part that gets cut.
      ...(canAdd
        ? [
            buildActionRow(
              [
                {
                  type: 'button',
                  action_id: 'open_huddle_notification_modal',
                  text: { type: 'plain_text', text: 'Add notifications' },
                  style: 'primary',
                },
              ],
              'huddle_sub_add_actions',
            ),
          ]
        : [
            {
              type: 'section',
              text: { type: 'mrkdwn', text: '_No channels available yet. Add Asteria to a channel first._' },
            },
          ]),
      ...(rows.length > 0
        ? rows
        : [
            {
              type: 'section',
              text: { type: 'mrkdwn', text: '_No notifications set up yet._' },
            },
          ]),
    ],
  };
}

function formatTriggerLogEntry(entry, timezone) {
  const timeLabel = entry.created_at
    ? DateTime.fromSQL(entry.created_at, { zone: timezone || 'UTC' }).toFormat('d LLL HH:mm')
    : 'unknown time';
  const actor = entry.user_id ? `<@${entry.user_id}>` : '_the bot_';
  const channel = entry.channel_id ? ` · <#${entry.channel_id}>` : '';
  const detail = entry.detail ? ` · ${entry.detail}` : '';
  return `• ${timeLabel} · ${actor} · *${entry.action}*${channel}${detail}`;
}

export function buildLogsView({ logs, notice, timezone, navigation }) {
  const lines = (logs || []).map((entry) => formatTriggerLogEntry(entry, timezone));

  return {
    type: 'home',
    callback_id: 'asteria_home_logs',
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: 'Logs' } },
      ...buildBanner(notice),
      ...(navigation ?? []),
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: 'Recent triggers in the channels I am in — who joined, left, opted out, asked for huddles stuff, or had a message deleted.',
        },
      },
      ...mrkdwnSections(lines, '_No triggers logged yet._'),
    ],
  };
}

export function buildDeleteView({ notice, navigation }) {
  return {
    type: 'home',
    callback_id: 'asteria_home_delete',
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: 'Delete a message' } },
      ...buildBanner(notice),
      ...(navigation ?? []),
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: 'Paste a link to any message I (Asteria) sent and I will delete it — no matter what it is or where it lives.',
        },
      },
      {
        type: 'input',
        block_id: 'delete_message_link_block',
        label: {
          type: 'plain_text',
          text: 'Message link',
        },
        element: {
          type: 'plain_text_input',
          action_id: 'delete_message_link',
          placeholder: {
            type: 'plain_text',
            text: 'https://hackclub.slack.com/archives/C09RQFJCJ4U/p1790380910506989',
          },
        },
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            action_id: 'delete_message_submit',
            text: { type: 'plain_text', text: 'Delete it' },
            style: 'danger',
          },
        ],
      },
    ],
  };
}

export function buildPassthroughView({ channels = [], requests = [], notice, navigation }) {
  const open = (requests || []).filter((request) => request.status === 'open').slice(0, 10);
  const configured = channels || [];

  const channelBlocks = configured.flatMap((channel) => {
    const questions = channel.questions || [];
    const questionLine =
      questions.length === 0 ? '_no questions yet_' : questions.map((question) => question.label).join(' · ');
    const posted = channel.anchor_ts ? 'button posted' : 'button not posted yet';
    return [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*<#${channel.channel_id}>*${channel.label ? ` · ${channel.label}` : ''}\n${questionLine}\n_${questions.length} question${questions.length === 1 ? '' : 's'} · ${posted}${channel.main_channel_id ? ` · announced in <#${channel.main_channel_id}>` : ''}_`,
        },
      },
      buildActionRow(
        [
          {
            type: 'button',
            action_id: `passthrough_edit_${channel.channel_id}`,
            text: { type: 'plain_text', text: 'Edit form' },
            value: channel.channel_id,
          },
          {
            type: 'button',
            action_id: `passthrough_post_${channel.channel_id}`,
            text: { type: 'plain_text', text: channel.anchor_ts ? 'Repost button' : 'Post button' },
            value: channel.channel_id,
          },
          {
            type: 'button',
            action_id: `passthrough_test_${channel.channel_id}`,
            text: { type: 'plain_text', text: 'Send test' },
            value: channel.channel_id,
          },
          {
            type: 'button',
            action_id: `passthrough_remove_${channel.channel_id}`,
            text: { type: 'plain_text', text: 'Remove' },
            value: channel.channel_id,
            style: 'danger',
          },
        ],
        `passthrough_actions_${channel.channel_id}`,
      ),
    ];
  });

  return {
    type: 'home',
    callback_id: 'asteria_home_passthrough',
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: 'Pass-through' } },
      ...buildBanner(notice),
      ...(navigation ?? []),
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: 'Channels people can ask to be let into. Everyone who joins one gets their own entry form, and only they can open it. The request lands in the main channel with the answers and an anonymous yes/no vote in the thread. You approve or deny it.',
        },
      },
      buildActionRow(
        [
          {
            type: 'button',
            action_id: 'passthrough_add',
            text: { type: 'plain_text', text: 'Add a pass-through channel' },
            style: 'primary',
          },
        ],
        'passthrough_add_actions',
      ),
      { type: 'divider' },
      ...(channelBlocks.length > 0
        ? channelBlocks
        : [
            {
              type: 'section',
              text: { type: 'mrkdwn', text: '_No pass-through channels yet._' },
            },
          ]),
      ...(open.length > 0
        ? [
            { type: 'divider' },
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: `*Open requests (${open.length})*\n${open
                  .map(
                    (request) => `· <@${request.user_id}> for <#${request.channel_id}> · ${request.created_at || ''}`,
                  )
                  .join('\n')}`,
              },
            },
          ]
        : []),
    ],
  };
}

// Slack refuses a whole view over these, and what the person sees is an App
// Home that never updates. A long draft, a busy log or a lot of channels is
// enough to cross one.
const SLACK_MAX_BLOCKS = 100;
const SLACK_MAX_TEXT = 3000;
const SLACK_MAX_FIELD_TEXT = 2000;
const SLACK_MAX_HEADER = 150;

function clipText(text, max) {
  const value = String(text ?? '');
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

/** Trim a home view until Slack will accept it, rather than have it refused. */
export function fitHomeView(view) {
  const blocks = (view?.blocks || []).map((block) => {
    if (block.type === 'header' && typeof block.text?.text === 'string') {
      return { ...block, text: { ...block.text, text: clipText(block.text.text, SLACK_MAX_HEADER) } };
    }
    if (block.type === 'section') {
      return {
        ...block,
        ...(typeof block.text?.text === 'string'
          ? { text: { ...block.text, text: clipText(block.text.text, SLACK_MAX_TEXT) } }
          : {}),
        ...(Array.isArray(block.fields)
          ? {
              fields: block.fields
                .slice(0, 10)
                .map((field) => ({ ...field, text: clipText(field.text, SLACK_MAX_FIELD_TEXT) })),
            }
          : {}),
      };
    }
    if (block.type === 'context' && Array.isArray(block.elements)) {
      return {
        ...block,
        elements: block.elements
          .slice(0, 10)
          .map((element) =>
            typeof element?.text === 'string' ? { ...element, text: clipText(element.text, SLACK_MAX_TEXT) } : element,
          ),
      };
    }
    return block;
  });
  if (blocks.length <= SLACK_MAX_BLOCKS) {
    return { ...view, blocks };
  }
  const hidden = blocks.length - (SLACK_MAX_BLOCKS - 1);
  return {
    ...view,
    blocks: [
      ...blocks.slice(0, SLACK_MAX_BLOCKS - 1),
      {
        type: 'context',
        elements: [{ type: 'mrkdwn', text: `_There is more than fits here. ${hidden} more rows are not shown._` }],
      },
    ],
  };
}

export function buildHomeView(options) {
  return fitHomeView(selectHomeView(options));
}

/**
 * The page that will actually be drawn for a request.
 *
 * A page that does not exist, or is not this person's, falls back to a default.
 * Whoever loads the data for a page has to ask this first: loading for the one
 * that was asked for and drawing a different one left it with nothing in it.
 */
export function resolveHomeTab({ tab, page: requested = '', isOwner = false, isAdmin = false, isManager = false }) {
  if (tab === 'channels' && isManager) {
    return { tab, page: CHANNEL_PAGES.some((entry) => entry.id === requested) ? requested : 'huddles' };
  }
  if (tab === 'more' && isAdmin) {
    const entry = MORE_PAGES.find((candidate) => candidate.id === requested);
    return { tab, page: entry && (isOwner || !entry.ownerOnly) ? requested : '' };
  }
  return { tab: tab === 'notifications' ? tab : 'home', page: '' };
}

function selectHomeView({ tab, page: requested, isOwner = false, isAdmin = false, isManager = false, ...data }) {
  const active = resolveHomeTab({ tab, page: requested, isOwner, isAdmin, isManager });
  const navigation = buildNavigationBlocks({ tab: active.tab, isAdmin, isManager });
  const { settings = {}, notice, baseUrl = '' } = data;
  const common = { notice, navigation };
  if (active.tab === 'channels') {
    return buildChannelsView({ ...common, ...data.channelData, channelPage: active.page, isAdmin });
  }
  if (active.tab === 'notifications') {
    return buildNotificationsView({
      ...common,
      subscriptions: data.notificationSubscriptions,
      channels: data.notificationChannels,
    });
  }
  if (active.tab === 'more') {
    switch (active.page) {
      case 'general':
        return buildGeneralView({ ...common, settings });
      case 'passthrough':
        return buildPassthroughView({
          ...common,
          channels: data.passthroughChannels,
          requests: data.passthroughRequests,
        });
      case 'recent':
        return buildHuddlesView({ ...common, huddles: data.huddles || [], timezone: settings.timezone, baseUrl });
      case 'logs':
        return buildLogsView({ ...common, logs: data.logs, timezone: settings.timezone });
      case 'delete':
        return buildDeleteView(common);
      case 'sync':
        return buildSyncView({ ...common, settings: data.syncSettings || {} });
      case 'home-assistant':
        return buildHomeAssistantView({ ...common, settings });
      default:
        return buildMoreView({ ...common, isOwner });
    }
  }
  return buildStartView({ ...common, standing: data.standing, leaderboard: data.leaderboard, isManager, baseUrl });
}
