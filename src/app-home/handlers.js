import { createDailyService } from '../daily/service.js';
import { describeHuddleChannels } from '../huddles/channels.js';
import { buildAnchorMessage, buildJoinMessage, parseQuestionLines } from '../passthrough/requests.js';
import { createChannelMembers } from '../services/channel-members.js';
import {
  addUserToUserGroup,
  fetchUserGroups,
  removeUserFromUserGroup,
  sendDirectMessage,
  sendWelcomeMessage,
} from '../services/slack.js';
import { parseMessageLink } from '../utils/messages.js';
import { isValidTimeZone, searchTimeZones } from '../utils/time.js';
import {
  buildChannelTriggersModal,
  buildDailyQuestionModal,
  buildDailyUpdateModal,
  buildGeneralModal,
  buildHomeAssistantModal,
  buildHuddleChannelModal,
  buildHuddleNotificationModal,
  buildPassthroughChannelModal,
  buildPassthroughTestModal,
  buildPingGroupModal,
  buildQuestionPreviewModal,
  buildQuestionTestErrorModal,
  buildQuestionTestModal,
  buildQuestionWorkingModal,
  buildReminderModal,
  buildSyncModal,
  buildThreadMessageModal,
  buildWelcomeMessageModal,
  HUDDLE_PAUSE_KEEP,
  timezoneOption,
} from './modals.js';
import { createChannelPermissions, parseOwnerIdList } from './permissions.js';
import { buildHomeView, resolveHomeTab } from './views.js';

/** A Slack List id, from the id itself or from the link to the list. */
function listIdFrom(text) {
  const typed = String(text || '').trim();
  return /\/lists\/[^/\s]+\/(F[A-Z0-9]+)/.exec(typed)?.[1] || typed;
}

function getInputValue(viewState, blockId, actionId) {
  return viewState?.[blockId]?.[actionId]?.value ?? '';
}

function getRichTextInputValue(viewState, blockId, actionId) {
  const stateValue = viewState?.[blockId]?.[actionId];
  if (stateValue?.rich_text_value) {
    return JSON.stringify(stateValue.rich_text_value.elements ?? []);
  }
  return stateValue?.value ?? '';
}

function getCheckboxEnabled(viewState, blockId, actionId) {
  return (viewState?.[blockId]?.[actionId]?.selected_options ?? []).length > 0;
}

function getTimeValue(viewState, blockId, actionId) {
  return viewState?.[blockId]?.[actionId]?.selected_time ?? '';
}

function getSelectValue(viewState, blockId, actionId) {
  return viewState?.[blockId]?.[actionId]?.selected_option?.value ?? '';
}

const HUDDLE_CHANNEL_OPS = ['configure', 'toggle_tracking', 'resume', 'triggers'];

/**
 * Per-channel huddle controls suffix their action_id with the channel. The
 * channel itself travels in the button value.
 */
const HUDDLE_CHANNEL_ACTION_PATTERN = new RegExp(`^huddle_channel_(?:${HUDDLE_CHANNEL_OPS.join('|')})(?:_[A-Z0-9]+)*$`);

function huddleChannelOpFromActionId(actionId) {
  const rest = String(actionId ?? '').replace(/^huddle_channel_/, '');
  return HUDDLE_CHANNEL_OPS.find((op) => rest === op || rest.startsWith(`${op}_`)) ?? '';
}

function getConversationSelectValue(viewState, blockId, actionId) {
  return viewState?.[blockId]?.[actionId]?.selected_conversation ?? '';
}

async function openModal(client, triggerId, view) {
  await client.views.open({
    trigger_id: triggerId,
    view,
  });
}

export function createHomeHandlers({
  app,
  store,
  aiService,
  // Only publicUrl is read here, and only to build huddle links, so a caller
  // without an environment should get no links rather than a crash.
  environment = {},
  botChannels,
  // Asks new channel managers whether they want to join the backstage channel.
  backstage = null,
  permissions = createChannelPermissions({ store }),
  // Shared with the dashboard, so a channel's member list is read once for both.
  channelMembers: injectedChannelMembers = null,
  // Shared with the dashboard, so one channel cannot be sent to from both at once.
  daily: injectedDaily = null,
}) {
  const { isOwner, isAdmin, isChannelOwner, mayConfigureChannel } = permissions;
  const logger = app.logger || console;
  let daily = injectedDaily;
  function dailyVia(client) {
    daily ||= createDailyService({ store, client, aiService, permissions, logger });
    return daily;
  }

  /**
   * Logs and the leaderboard only ever cover the channels the bot is in. If that
   * cannot be verified we show nothing rather than every channel we have a huddle in.
   */
  async function botChannelScope() {
    if (!botChannels) {
      return { ids: [], verified: false };
    }
    const ids = await botChannels.list();
    return { ids, verified: ids.length > 0 };
  }

  /**
   * The channels this person can configure, from the same builder the dashboard
   * uses. An admin can also pick one that has no settings yet: it behaves with
   * the defaults, so that is what its page shows.
   */
  async function pickableChannels(userId) {
    const { channels, available } = await describeHuddleChannels({ store, botChannels, userId });
    return [
      ...channels,
      ...available.map((channel) => ({ ...channel, ...currentChannelState(channel.channelId), name: channel.name })),
    ].map((channel) => ({ ...channel, name: channel.name === 'Unknown channel' ? '' : channel.name }));
  }

  // "Is this person in that private channel" is answered from one member list
  // per channel, read from Slack every few minutes and shared by everyone.
  // Made on first use when it was not handed in, with the client of the
  // request that needed it.
  let channelMembers = injectedChannelMembers;
  function membersVia(client) {
    channelMembers ||= createChannelMembers({ client, logger });
    return channelMembers;
  }

  // Asked of Slack directly only for a channel nothing else could place, and
  // then remembered, so one such channel is not a lookup on every draw.
  const lookedUpPrivacy = new Map();
  const PRIVACY_TTL_MS = 10 * 60 * 1000;

  async function resolveChannelPrivacy(client, channelId, row) {
    // What Slack says now comes first. The bot's own channel list carries it,
    // and a channel that was public when its row was saved may not be any more.
    const listed = botChannels?.privacy?.(channelId);
    if (listed === 0 || listed === 1) {
      return listed;
    }
    const stored = Number(row?.is_private);
    if (stored === 0 || stored === 1) {
      return stored;
    }
    const hit = lookedUpPrivacy.get(channelId);
    if (hit && Date.now() - hit.at < PRIVACY_TTL_MS) {
      return hit.value;
    }
    try {
      const response = await client.conversations.info({ channel: channelId });
      if (typeof response?.channel?.is_private === 'boolean') {
        const value = response.channel.is_private ? 1 : 0;
        if (lookedUpPrivacy.size > 2000) {
          lookedUpPrivacy.clear();
        }
        lookedUpPrivacy.set(channelId, { at: Date.now(), value });
        return value;
      }
    } catch {
      // Fall through: unknown privacy is treated like private.
    }
    return -1;
  }

  /**
   * May this person be notified about huddles in this channel?
   *
   * An admin, yes. A manager, for the channels they manage. Anyone, for a
   * public channel. Otherwise only somebody Slack says is a member. Managing
   * one channel used to unlock every private channel the bot is in.
   *
   * true or false, or null when Slack could not say whether they are in it.
   */
  async function notificationVerdict(client, userId, channelId, row) {
    if (mayConfigureChannel(userId, channelId)) {
      return true;
    }
    if ((await resolveChannelPrivacy(client, channelId, row)) === 0) {
      return true;
    }
    return membersVia(client).check(channelId, userId);
  }

  async function mayBeNotifiedFor(client, userId, channelId, row) {
    return (await notificationVerdict(client, userId, channelId, row)) === true;
  }

  /**
   * This person's notifications, less any for a channel they may no longer be
   * told about: one they have left, or one they could only pick under the old
   * rule. Those are removed, not just hidden, because a notification that is
   * still stored is still sent. Nothing is removed on a lookup that failed.
   */
  async function currentSubscriptions(client, userId) {
    const subscriptions = store.listHuddleSubscriptionsForUser?.(userId) || [];
    const kept = [];
    for (const subscription of subscriptions) {
      const row = store.getHuddleChannel?.(subscription.channelId) || null;
      const verdict = await notificationVerdict(client, userId, subscription.channelId, row).catch(() => null);
      if (verdict === false) {
        store.deleteHuddleSubscription?.(userId, subscription.channelId);
        logger.info?.(`Removed a huddle notification for ${userId} in ${subscription.channelId}: not a member`);
        continue;
      }
      kept.push(subscription);
    }
    return kept;
  }

  /**
   * Channels a person may pick for huddle-start notifications, so the picker
   * does not expose private channels they are not in.
   */
  async function listNotificationChannels(client, userId) {
    const scope = await botChannelScope();
    const rows = store.listHuddleChannels?.() || [];
    const known = new Map(rows.map((row) => [row.channel_id, row]));
    const ids = [...new Set([...scope.ids, ...rows.map((row) => row.channel_id)])].filter(
      (id) => id && !String(id).startsWith('D'),
    );
    let names = {};
    if (typeof botChannels?.names === 'function' && ids.length > 0) {
      names = await botChannels.names(ids).catch(() => ({}));
    }
    // Checked a handful at a time. One after another made the tab wait on
    // every channel in turn; all at once is a burst Slack rate limits.
    const allowed = new Array(ids.length).fill(false);
    for (let index = 0; index < ids.length; index += 8) {
      await Promise.all(
        ids.slice(index, index + 8).map(async (id, offset) => {
          allowed[index + offset] = await mayBeNotifiedFor(client, userId, id, known.get(id));
        }),
      );
    }
    return ids
      .filter((_id, index) => allowed[index])
      .map((id) => ({ id, name: known.get(id)?.name || names[id] || '' }));
  }

  /**
   * Publish a tab without letting a Slack validation error escape as an
   * unhandled Bolt error. App Home is the first thing people open, and a
   * failed publish used to leave the old/empty view with only a stack trace
   * in the log. Log the real Slack reason, and let the caller carry on.
   */
  async function publishHome(client, userId, view) {
    try {
      await client.views.publish({ user_id: userId, view });
      return true;
    } catch (error) {
      logger.error(
        `Could not publish Asteria's App Home for ${userId}: ${error?.data?.error || error?.message || error}`,
        error?.data?.response_metadata?.messages || '',
      );
      return false;
    }
  }

  // Where each person was last, so opening the App Home again shows that page
  // and that channel with fresh numbers, not the first page every time.
  const places = new Map();
  const PLACES_LIMIT = 5000;

  function rememberPlace(userId, place) {
    const next = { ...places.get(userId), ...place };
    places.delete(userId);
    places.set(userId, next);
    if (places.size > PLACES_LIMIT) {
      places.delete(places.keys().next().value);
    }
  }

  /** What the Channels tab needs for whichever channel this person is on. */
  async function loadChannelData(userId, page) {
    const channels = await pickableChannels(userId);
    const find = (id) => channels.find((channel) => channel.channelId === id);
    const channel =
      find(places.get(userId)?.channelId) || find(store.getSettings().personal_channel_id) || channels[0] || null;
    if (!channel) {
      return { channels };
    }
    rememberPlace(userId, { channelId: channel.channelId });
    const onDaily = page === 'daily';
    return {
      channels,
      channel,
      daily: onDaily ? store.getDailySettings(channel.channelId) : null,
      draft: onDaily ? store.getDraft(channel.channelId) : null,
    };
  }

  async function publishTab(client, userId, requestedTab, requestedPage = '', notice = '') {
    const settings = store.getSettings();
    const viewer = { isOwner: isOwner(userId), isAdmin: isAdmin(userId) };
    const roles = { ...viewer, isManager: viewer.isAdmin || isChannelOwner(userId) };
    // Load for the page that will be drawn, which is not always the one asked
    // for: somebody sent to a page that is not theirs is shown a default.
    const { tab, page } = resolveHomeTab({ tab: requestedTab, page: requestedPage, ...roles });
    rememberPlace(userId, { tab, page });
    // Each page is given what it shows and nothing else. Every tab used to load
    // the whole huddle table, the channel list, the pass-through queue and the
    // rest, whichever one was being drawn, on every click.
    const data = {};
    let scopeNotice = notice;
    const onMore = (name) => tab === 'more' && page === name;
    if (tab === 'home' || onMore('logs')) {
      const scope = await botChannelScope();
      if (!scope.verified && !notice) {
        scopeNotice = "I couldn't check which channels I'm in, so this is empty for now. Try again in a moment.";
      }
      if (tab === 'home') {
        data.leaderboard = store.listHuddleLeaderboard(10, scope.ids);
        data.standing = store.getHuddleLeaderboardEntry(userId, scope.ids);
      } else {
        data.logs = store.listTriggerLog(30, scope.ids);
      }
    } else if (tab === 'channels') {
      data.channelData = await loadChannelData(userId, page);
    } else if (tab === 'notifications') {
      data.notificationSubscriptions = await currentSubscriptions(client, userId);
      data.notificationChannels = await listNotificationChannels(client, userId);
    } else if (onMore('sync')) {
      data.syncSettings = store.getSyncSettings();
    } else if (onMore('passthrough')) {
      data.passthroughChannels = store.listPassthroughChannels();
      data.passthroughRequests = store.listPassthroughRequests({ limit: 25, status: 'open' });
    } else if (onMore('recent')) {
      // Only a positive private answer hides the channel here. Slack renders
      // `<#C...>` as the name for members and as a generic string for everyone
      // else, so an unchecked channel is already gated by Slack itself.
      data.huddles = store.listRecentHuddles(10).map((huddle) => ({
        ...huddle,
        privateChannel: Number(store.getHuddleChannel?.(huddle.channel_id)?.is_private ?? -1) === 1,
        isOwnerUser: true,
      }));
    }

    return publishHome(
      client,
      userId,
      buildHomeView({
        tab,
        page,
        ...roles,
        ...data,
        settings,
        notice: scopeNotice,
        baseUrl: environment.publicUrl || '',
      }),
    );
  }

  /** Draw one channel's page, and stay on that channel. */
  async function publishChannel(client, userId, page, channelId, notice = '') {
    rememberPlace(userId, { channelId });
    return publishTab(client, userId, 'channels', page, notice);
  }

  async function handleNavigation({ ack, body, client }) {
    await ack();
    const [tab, page = ''] = String(body?.actions?.[0]?.value || '').split('/');
    await publishTab(client, body.user.id, tab, page);
  }

  async function handleSelectChannel({ ack, body, client }) {
    await ack();
    const userId = body.user.id;
    const channelId = body?.actions?.[0]?.selected_option?.value || '';
    if (!mayConfigureChannel(userId, channelId)) {
      await publishTab(client, userId, 'channels');
      return;
    }
    const place = places.get(userId);
    await publishChannel(client, userId, place?.tab === 'channels' ? place.page : 'huddles', channelId);
  }

  function describeChannelChange(before, after) {
    const changes = [];
    if (before.enabled !== after.enabled) {
      changes.push(`tracking ${after.enabled ? 'on' : 'off'}`);
    }
    if (before.autoReplies !== after.autoReplies) {
      changes.push(`auto replies ${after.autoReplies ? 'on' : 'off'}`);
    }
    if (before.restrictTriggers !== after.restrictTriggers) {
      changes.push(`trigger access ${after.restrictTriggers ? 'owners only' : 'anyone'}`);
    }
    if (before.triggersEnabled !== after.triggersEnabled) {
      changes.push(`trigger words + responses ${after.triggersEnabled ? 'on' : 'off'}`);
    }
    if (before.condensed !== after.condensed) {
      changes.push(`condensed reviews ${after.condensed ? 'on' : 'off'}`);
    }
    if (before.pausedUntil !== after.pausedUntil) {
      changes.push(after.pausedUntil > Math.floor(Date.now() / 1000) ? 'paused' : 'resumed');
    }
    if (before.ownerIds.join(',') !== after.ownerIds.join(',')) {
      changes.push(
        after.ownerIds.length > 0
          ? `owners set to ${after.ownerIds.map((id) => `<@${id}>`).join(' ')}`
          : 'owners cleared',
      );
    }
    return changes.join(', ') || 'no changes';
  }

  function currentChannelState(channelId) {
    const row = store.getHuddleChannel(channelId);
    return {
      // A channel nobody has configured yet tracks huddles and answers
      // mentions, and its card says so. Reading "no row" as off meant the
      // first press of either switch turned it on, which it already was, and
      // the button looked broken.
      enabled: row ? !!row.enabled : true,
      autoReplies: row ? !!row.auto_replies : true,
      restrictTriggers: !!row?.restrict_triggers,
      condensed: !!row?.condensed_review,
      pausedUntil: Number(row?.paused_until) || 0,
      ownerIds: parseOwnerIdList(row?.owner_ids),
      name: row?.name || '',
      // No row means nobody has ever switched it off, so it is on.
      triggersEnabled: row ? Number(row.triggers_enabled ?? 1) === 1 : true,
    };
  }

  function logChannelConfigChange(userId, channelId, before, after) {
    store.recordTriggerLog({
      userId,
      action: 'huddle_channel_config',
      detail: `${channelId}: ${describeChannelChange(before, after)}`,
      channelId,
    });
  }

  async function applyChannelConfigChange({ ack, body, client, channelId, mutate }) {
    await ack();
    if (!channelId) {
      return;
    }
    if (!mayConfigureChannel(body.user.id, channelId)) {
      return;
    }
    const before = currentChannelState(channelId);
    mutate();
    const after = currentChannelState(channelId);
    logChannelConfigChange(body.user.id, channelId, before, after);
    await publishChannel(client, body.user.id, 'huddles', channelId, ':white_check_mark: Saved.');
  }

  async function handleToggleTracking({ ack, body, client }) {
    const channelId = body?.actions?.[0]?.value;
    const next = !currentChannelState(channelId).enabled;
    await applyChannelConfigChange({
      ack,
      body,
      client,
      channelId,
      mutate: () => store.setHuddleChannelFlag(channelId, 'enabled', next),
    });
  }

  async function handleResumeChannel({ ack, body, client }) {
    const channelId = body?.actions?.[0]?.value;
    await applyChannelConfigChange({
      ack,
      body,
      client,
      channelId,
      mutate: () => store.setHuddleChannelFlag(channelId, 'paused_until', 0),
    });
  }

  const HUDDLE_CHANNEL_HANDLERS = {
    configure: handleOpenHuddleChannelConfig,
    toggle_tracking: handleToggleTracking,
    resume: handleResumeChannel,
    triggers: handleOpenTriggersMenu,
  };

  async function handleHuddleChannelAction(op, payload) {
    const handler = HUDDLE_CHANNEL_HANDLERS[op];
    if (!handler) {
      return undefined;
    }
    return handler(payload);
  }

  async function handleOpenHuddleChannelConfig({ ack, body, client }) {
    await ack();
    const channelId = body?.actions?.[0]?.value;
    if (!channelId || !mayConfigureChannel(body.user.id, channelId)) {
      return;
    }
    const state = currentChannelState(channelId);
    try {
      await openModal(
        client,
        body.trigger_id,
        buildHuddleChannelModal({
          channel: { channelId, ...state },
        }),
      );
    } catch (error) {
      // Slack rejecting the modal used to look like the button doing nothing at all.
      const reason = String(error?.data?.error || error?.message || error);
      logger.error(`Failed to open the huddle channel modal for ${channelId}`, error);
      await publishChannel(
        client,
        body.user.id,
        'huddles',
        channelId,
        `:x: Couldn't open the settings dialog (${reason}).`,
      );
    }
  }

  async function handleHuddleChannelConfigSubmit({ ack, body, client, view }) {
    await ack();
    const channelId = view?.private_metadata || body?.view?.private_metadata || '';
    if (!channelId || !mayConfigureChannel(body.user.id, channelId)) {
      return;
    }
    const values = body?.view?.state?.values || {};
    const ownerIds = values.huddle_channel_owners_block?.huddle_channel_owners_value?.selected_users || [];
    const tracking = values.huddle_channel_tracking_block?.huddle_channel_tracking_value?.selected_option?.value;
    const replies = values.huddle_channel_replies_block?.huddle_channel_replies_value?.selected_option?.value;
    const restrict = values.huddle_channel_restrict_block?.huddle_channel_restrict_value?.selected_option?.value;
    const condensed = values.huddle_channel_condensed_block?.huddle_channel_condensed_value?.selected_option?.value;
    const triggerWords =
      values.huddle_channel_trigger_words_block?.huddle_channel_trigger_words_value?.selected_option?.value;
    const pauseChoice = values.huddle_channel_pause_block?.huddle_channel_pause_value?.selected_option?.value ?? '0';
    const pauseMinutes = Number(pauseChoice);
    const before = currentChannelState(channelId);
    store.upsertHuddleChannel({
      channelId,
      name: before.name,
      enabled: tracking !== 'off',
      autoReplies: replies !== 'off',
      restrictTriggers: restrict === 'owners',
      ...(condensed ? { condensedReview: condensed === 'on' } : {}),
      // Only written when the select was actually submitted, so a save from an
      // older open tab cannot silently switch every trigger back on.
      ...(triggerWords ? { triggersEnabled: triggerWords !== 'off' } : {}),
      ownerIds,
      pausedUntil:
        pauseChoice === HUDDLE_PAUSE_KEEP
          ? before.pausedUntil
          : Number.isFinite(pauseMinutes) && pauseMinutes > 0
            ? Math.floor(Date.now() / 1000) + pauseMinutes * 60
            : 0,
    });
    const after = currentChannelState(channelId);
    logChannelConfigChange(body.user.id, channelId, before, after);
    for (const userId of after.ownerIds.filter((id) => !before.ownerIds.includes(id))) {
      void backstage?.ask({ userId, managedChannelId: channelId, addedBy: body.user.id });
    }
    await publishChannel(client, body.user.id, 'huddles', channelId, ':white_check_mark: Saved.');
  }

  /** The advanced menu: one tick box per trigger, for this channel only. */
  async function handleOpenTriggersMenu({ ack, body, client }) {
    await ack();
    const channelId = body?.actions?.[0]?.value;
    if (!channelId || !mayConfigureChannel(body.user.id, channelId)) {
      return;
    }
    try {
      await openModal(
        client,
        body.trigger_id,
        buildChannelTriggersModal({
          channelId,
          triggers: store.listBotTriggers(),
          overrides: store.listChannelTriggerOverrides(channelId),
          triggersEnabled: currentChannelState(channelId).triggersEnabled,
        }),
      );
    } catch (error) {
      const reason = String(error?.data?.error || error?.message || error);
      logger.error(`Failed to open the trigger menu for ${channelId}`, error);
      await publishChannel(
        client,
        body.user.id,
        'huddles',
        channelId,
        `:x: Couldn't open the trigger menu (${reason}).`,
      );
    }
  }

  async function handleChannelTriggersSubmit({ ack, body, client, view }) {
    await ack();
    const channelId = view?.private_metadata || body?.view?.private_metadata || '';
    if (!channelId || !mayConfigureChannel(body.user.id, channelId)) {
      return;
    }
    const values = body?.view?.state?.values || {};
    const selected = (values.channel_triggers_block?.channel_triggers_value?.selected_options || []).map((option) =>
      String(option.value),
    );
    const triggers = store.listBotTriggers();
    const before = new Map(
      store.listChannelTriggerOverrides(channelId).map((entry) => [entry.triggerId, entry.enabled]),
    );
    const overrides = triggers.map((trigger) => ({
      triggerId: Number(trigger.id),
      enabled: selected.includes(String(trigger.id)),
    }));
    store.setChannelTriggerOverrides(channelId, overrides);

    // Only what actually changed, so the log reads as a decision, not a dump
    // of every trigger in the workspace.
    const wasEnabled = (trigger) =>
      before.has(Number(trigger.id)) ? before.get(Number(trigger.id)) : !!trigger.enabled;
    const turnedOff = triggers.filter((trigger) => wasEnabled(trigger) && !selected.includes(String(trigger.id)));
    const turnedOn = triggers.filter((trigger) => !wasEnabled(trigger) && selected.includes(String(trigger.id)));
    const parts = [];
    if (turnedOff.length) {
      parts.push(`off: ${turnedOff.map((trigger) => trigger.name || trigger.id).join(', ')}`);
    }
    if (turnedOn.length) {
      parts.push(`on: ${turnedOn.map((trigger) => trigger.name || trigger.id).join(', ')}`);
    }
    store.recordTriggerLog({
      userId: body.user.id,
      action: 'huddle_channel_triggers',
      detail: `${channelId}: ${parts.join('; ') || 'no changes'}`,
      channelId,
    });
    await publishChannel(client, body.user.id, 'huddles', channelId, ':white_check_mark: Saved.');
  }

  /** The channel a button or a form is about, if this person may change it. */
  function channelFor(body, channelId) {
    return channelId && mayConfigureChannel(body.user.id, channelId) ? channelId : '';
  }

  /** A button that opens one of a channel's daily forms. */
  function opensDailyForm(build) {
    return async ({ ack, body, client }) => {
      await ack();
      const channelId = channelFor(body, body?.actions?.[0]?.value);
      if (!channelId) {
        return;
      }
      await openModal(client, body.trigger_id, build(channelId));
    };
  }

  const handleOpenDailyUpdateModal = opensDailyForm((channelId) =>
    buildDailyUpdateModal({ draft: store.getDraft(channelId), channelId }),
  );
  const handleOpenDailyQuestionModal = opensDailyForm((channelId) =>
    buildDailyQuestionModal({ settings: store.getDailySettings(channelId) }),
  );
  const handleOpenReminderModal = opensDailyForm((channelId) =>
    buildReminderModal({ settings: store.getDailySettings(channelId) }),
  );
  const handleOpenThreadMessageModal = opensDailyForm((channelId) =>
    buildThreadMessageModal({ settings: store.getDailySettings(channelId) }),
  );
  const handleOpenWelcomeMessageModal = opensDailyForm((channelId) =>
    buildWelcomeMessageModal({ settings: store.getDailySettings(channelId) }),
  );
  const handleOpenQuestionTestModal = opensDailyForm((channelId) => buildQuestionTestModal({ channelId }));

  /** Save one of those forms. `read` turns what was typed into settings. */
  function savesDailyForm(read) {
    return async ({ ack, body, view, client }) => {
      const channelId = channelFor(body, view?.private_metadata);
      const { patch, errors } = read(view?.state?.values || {});
      if (channelId && errors) {
        await ack({ response_action: 'errors', errors });
        return;
      }
      await ack();
      if (!channelId) {
        return;
      }
      const result = dailyVia(client).saveSettings({ channelId, userId: body.user.id, patch });
      const notice = !result.ok
        ? `:warning: ${result.error}`
        : result.startsTomorrow
          ? ':white_check_mark: Saved. Today’s time has passed, so it starts tomorrow.'
          : ':white_check_mark: Saved.';
      await publishChannel(client, body.user.id, 'daily', channelId, notice);
    };
  }

  const handleDailyQuestionSubmit = savesDailyForm((values) => ({
    patch: {
      daily_question_enabled: getCheckboxEnabled(values, 'daily_question_enabled_block', 'daily_question_enabled'),
      daily_question_prompt: getInputValue(values, 'daily_question_prompt_block', 'daily_question_prompt'),
      daily_question_include_in_daily_update: getCheckboxEnabled(
        values,
        'daily_question_include_block',
        'daily_question_include_in_update',
      ),
      daily_question_send_time: getTimeValue(values, 'daily_question_send_time_block', 'daily_question_send_time'),
      daily_question_reply_text: getInputValue(values, 'daily_question_reply_block', 'daily_question_reply_text'),
    },
  }));

  const handleReminderSubmit = savesDailyForm((values) => {
    const timezone = getSelectValue(values, 'timezone_block', 'timezone');
    if (!isValidTimeZone(timezone)) {
      return { errors: { timezone_block: 'Use a name like Europe/London or America/New_York.' } };
    }
    return {
      patch: {
        timezone,
        daily_update_reminder_enabled: getCheckboxEnabled(
          values,
          'daily_update_reminder_enabled_block',
          'daily_update_reminder_enabled',
        ),
        daily_update_reminder_time: getTimeValue(
          values,
          'daily_update_reminder_time_block',
          'daily_update_reminder_time',
        ),
      },
    };
  });

  const handleEditThreadMessageSubmit = savesDailyForm((values) => ({
    patch: {
      daily_update_thread_enabled: getCheckboxEnabled(
        values,
        'daily_update_thread_toggle_block',
        'daily_update_thread_enabled',
      ),
      daily_update_thread_message: getRichTextInputValue(values, 'thread_message_block', 'thread_message_content'),
    },
  }));

  const handleEditWelcomeMessageSubmit = savesDailyForm((values) => ({
    patch: {
      welcomer_enabled: getCheckboxEnabled(values, 'welcomer_enabled_block', 'welcomer_enabled'),
      welcome_message_content: getRichTextInputValue(values, 'welcome_message_block', 'welcome_message_content'),
      rules_canvas_url: getInputValue(values, 'rules_canvas_block', 'rules_canvas_url').trim(),
    },
  }));

  const handleEditPingGroupSubmit = savesDailyForm((values) => ({
    patch: {
      daily_update_ping_user_group_id: getSelectValue(values, 'ping_group_block', 'select_ping_user_group'),
    },
  }));

  async function handleOpenPingGroupModal({ ack, body, client }) {
    await ack();
    const channelId = channelFor(body, body?.actions?.[0]?.value);
    if (!channelId || !isAdmin(body.user.id)) {
      return;
    }

    const current = store.getDailySettings(channelId).daily_update_ping_user_group_id;
    // Asked fresh here, once, so a group made a minute ago is in the list.
    const groups = await fetchUserGroups(client, { forceRefresh: true });
    const selectedGroup = groups.find((group) => group.id === current);
    await openModal(
      client,
      body.trigger_id,
      buildPingGroupModal({
        channelId,
        selectedGroup: current
          ? {
              id: current,
              // Shown even when Slack does not list it, so Save cannot clear it unseen.
              label: selectedGroup?.handle ? `@${selectedGroup.handle}` : selectedGroup?.name || current,
            }
          : null,
      }),
    );
  }

  async function handlePingGroupOptions({ ack, payload, client }) {
    const query = (payload.value || '').trim().toLowerCase();
    // This runs on every keystroke and has three seconds to answer, so it
    // reads the list the dialog fetched when it opened.
    const groups = await fetchUserGroups(client);
    const matches = groups.filter((group) =>
      `${group.name} ${group.handle} ${group.description}`.toLowerCase().includes(query),
    );

    await ack({
      options: matches.slice(0, 100).map((group) => ({
        text: {
          type: 'plain_text',
          text: group.handle ? `@${group.handle}` : group.name,
        },
        value: group.id,
      })),
    });
  }

  async function handleTimezoneOptions({ ack, payload }) {
    await ack({ options: searchTimeZones(payload.value).map(timezoneOption) });
  }

  async function handleComposeDailyUpdateSubmit({ ack, body, view, client }) {
    await ack();
    const channelId = channelFor(body, view?.private_metadata);
    if (!channelId) {
      return;
    }

    const viewState = view?.state?.values || {};
    store.saveDraft(channelId, {
      main_update_text: getRichTextInputValue(viewState, 'daily_update_main_block', 'daily_update_main_text'),
      song_text: getInputValue(viewState, 'daily_update_song_block', 'daily_update_song_text'),
      event_text: getInputValue(viewState, 'daily_update_event_block', 'daily_update_event_text'),
    });
    await publishChannel(
      client,
      body.user.id,
      'daily',
      channelId,
      ':white_check_mark: Draft saved. Press *Send update* when it is ready.',
    );
  }

  async function handleSendDailyUpdate({ ack, body, client }) {
    await ack();
    const userId = body.user.id;
    const channelId = body?.actions?.[0]?.value || '';
    const result = await dailyVia(client).sendUpdate({ channelId, userId });
    if (result.status === 403 && !mayConfigureChannel(userId, channelId)) {
      await publishTab(client, userId, 'home', '', `:warning: ${result.error}`);
      return;
    }
    const notice = !result.ok
      ? `:x: ${result.error}`
      : result.followUpFailed
        ? ':white_check_mark: Update sent. :warning: The follow-up message could not be posted.'
        : ':white_check_mark: Update sent.';
    await publishChannel(client, userId, 'daily', channelId, notice);
  }

  async function handleQuestionTestSubmit({ ack, body, view, client, logger }) {
    const channelId = channelFor(body, view?.private_metadata);
    if (!channelId) {
      await ack();
      return;
    }
    const service = dailyVia(client);
    const settings = store.getDailySettings(channelId);

    if (!aiService) {
      await ack({
        response_action: 'update',
        view: buildQuestionTestErrorModal({
          text: ':x: There is no Hack Club AI key set, so there is nothing to write a question with. Set HACKCLUB_AI_KEY and restart me.',
        }),
      });
      return;
    }

    const viewState = view.state.values;
    const mode = getSelectValue(viewState, 'question_test_mode_block', 'question_test_mode') || 'preview';

    // Slack gives a dialog three seconds to be answered and the AI takes
    // longer than that, so the dialog is answered first and filled in after.
    // Waiting on the AI before answering showed "We had some trouble
    // connecting" on a request that then went on to succeed.
    await ack({ response_action: 'update', view: buildQuestionWorkingModal() });
    const viewId = body?.view?.id || view?.id || '';
    const showInDialog = async (nextView) => {
      if (!viewId) {
        return;
      }
      try {
        await client.views.update({ view_id: viewId, view: nextView });
      } catch (error) {
        // Closed in the meantime. Nothing to show it in.
        logger.warn?.('Could not update the test Daily Question dialog', error);
      }
    };

    let aiResult;
    try {
      aiResult = await service.generateQuestion(settings);
    } catch (error) {
      logger.error('Failed to generate a test Daily Question', error);
      await showInDialog(buildQuestionTestErrorModal({ text: ':x: Could not generate a question. Please try again.' }));
      return;
    }

    if (mode === 'preview') {
      await showInDialog(buildQuestionPreviewModal({ questionText: aiResult.questionText }));
      return;
    }

    if (service.isBanned(channelId)) {
      await showInDialog(buildQuestionTestErrorModal({ text: ':x: Asteria is switched off in that channel.' }));
      return;
    }
    try {
      await service.postQuestion(settings, aiResult);
      await showInDialog(
        buildQuestionTestErrorModal({ text: `:white_check_mark: Sent. It is in <#${channelId}> now.` }),
      );
    } catch (error) {
      logger.error('Failed to send a test Daily Question', error);
      await showInDialog(
        buildQuestionTestErrorModal({ text: `:x: I could not post in <#${channelId}>. Am I in that channel?` }),
      );
    }
  }

  async function handleOpenGeneralModal({ ack, body, client }) {
    await ack();
    if (isAdmin(body.user.id)) {
      await openModal(client, body.trigger_id, buildGeneralModal({ settings: store.getSettings() }));
    }
  }

  async function handleGeneralSubmit({ ack, body, view, client }) {
    if (!isAdmin(body.user.id)) {
      await ack();
      return;
    }
    const values = view?.state?.values || {};
    const timezone = getSelectValue(values, 'timezone_block', 'timezone');
    if (!isValidTimeZone(timezone)) {
      await ack({
        response_action: 'errors',
        errors: { timezone_block: 'Use a name like Europe/London or America/New_York.' },
      });
      return;
    }
    await ack();
    store.updateSettings({
      bot_display_name: getInputValue(values, 'bot_name_block', 'bot_display_name'),
      timezone,
      personal_channel_id: getConversationSelectValue(values, 'personal_channel_block', 'personal_channel_id'),
    });
    await publishTab(client, body.user.id, 'more', 'general', ':white_check_mark: Saved.');
  }

  async function handleOpenSyncModal({ ack, body, client }) {
    await ack();
    if (isOwner(body.user.id)) {
      await openModal(client, body.trigger_id, buildSyncModal({ settings: store.getSyncSettings() }));
    }
  }

  async function handleOpenHomeAssistantModal({ ack, body, client }) {
    await ack();
    if (isOwner(body.user.id)) {
      await openModal(client, body.trigger_id, buildHomeAssistantModal({ settings: store.getSettings() }));
    }
  }

  async function handleSaveSyncSettings({ ack, body, client }) {
    await ack();
    if (!isOwner(body.user.id)) {
      return;
    }

    const viewState = body?.view?.state?.values || {};
    const patch = {
      enabled: getCheckboxEnabled(viewState, 'sync_enabled_block', 'sync_enabled'),
      slack_list_id: listIdFrom(getInputValue(viewState, 'sync_slack_list_id_block', 'sync_slack_list_id')),
      todoist_project_name: getInputValue(viewState, 'sync_todoist_project_name_block', 'sync_todoist_project_name'),
      notification_channel_id:
        viewState?.sync_notification_channel_id_block?.sync_notification_channel_id?.selected_conversation || '',
      poll_interval_seconds: getInputValue(viewState, 'sync_poll_interval_block', 'sync_poll_interval'),
    };
    // Secrets are not shown back on the form, so an empty box means "leave
    // the saved one alone", not "erase it".
    const todoistTokenInput = getInputValue(viewState, 'sync_todoist_api_token_block', 'sync_todoist_api_token').trim();
    if (todoistTokenInput) {
      patch.todoist_api_token = todoistTokenInput;
    }
    const webhookSecretInput = getInputValue(viewState, 'sync_webhook_secret_block', 'sync_webhook_secret').trim();
    if (webhookSecretInput) {
      patch.webhook_secret = webhookSecretInput;
    }
    store.updateSyncSettings(patch);

    await publishTab(client, body.user.id, 'more', 'sync', ':white_check_mark: Sync settings saved.');
  }

  async function handleSaveHomeAssistantSettings({ ack, body, client }) {
    await ack();
    if (!isOwner(body.user.id)) {
      return;
    }

    const viewState = body.view.state.values;
    const homeAssistantToken = getInputValue(viewState, 'home_assistant_token_block', 'home_assistant_token').trim();
    store.updateSettings({
      home_assistant_url: getInputValue(viewState, 'home_assistant_url_block', 'home_assistant_url'),
      // Not shown back on the form, so blank keeps the saved token.
      ...(homeAssistantToken ? { home_assistant_token: homeAssistantToken } : {}),
      home_assistant_steps_entity: getInputValue(
        viewState,
        'home_assistant_steps_entity_block',
        'home_assistant_steps_entity',
      ),
    });

    await publishTab(
      client,
      body.user.id,
      'more',
      'home-assistant',
      ':white_check_mark: Home Assistant settings saved.',
    );
  }

  async function handleTestHomeAssistantSteps({ ack, body, client }) {
    await ack();
    if (!isOwner(body.user.id)) {
      return;
    }

    const result = await dailyVia(client).fetchSteps();

    if (!result.configured) {
      await publishTab(
        client,
        body.user.id,
        'more',
        'home-assistant',
        ':x: Configure the Home Assistant URL, token, and steps entity first.',
      );
      return;
    }

    if (result.error) {
      await publishTab(client, body.user.id, 'more', 'home-assistant', `:x: Could not fetch steps: ${result.error}`);
      return;
    }

    await publishTab(
      client,
      body.user.id,
      'more',
      'home-assistant',
      `:white_check_mark: Current step count: *${result.steps}*`,
    );
  }

  async function handleAppHomeOpened({ event, client }) {
    if (event.tab && event.tab !== 'home') {
      return;
    }
    try {
      // Back to wherever they were. Coming back to the App Home used to reset
      // it to the first tab, in the middle of whatever was being set up.
      const place = places.get(event.user);
      await publishTab(client, event.user, place?.tab || 'home', place?.page || '');
    } catch (error) {
      logger.error(
        `Could not build Asteria's App Home for ${event.user}: ${error?.data?.error || error?.message || error}`,
        error,
      );
    }
  }

  async function handleOpenHuddleNotificationModal({ ack, body, client, logger }) {
    await ack();
    const userId = body?.user?.id;
    if (!userId) {
      return;
    }
    const actionId = String(body?.actions?.[0]?.action_id || '');
    const editingChannelId = actionId.startsWith('huddle_sub_edit_') ? String(body?.actions?.[0]?.value || '') : '';
    const channels = await listNotificationChannels(client, userId);
    if (channels.length === 0) {
      await publishTab(
        client,
        userId,
        'notifications',
        '',
        ':warning: No channels are available for notifications yet. Add Asteria to a channel first.',
      );
      return;
    }
    const existing = editingChannelId
      ? (store.listHuddleSubscriptionsForUser?.(userId) || []).find((sub) => sub.channelId === editingChannelId) || null
      : null;
    try {
      await openModal(client, body.trigger_id, buildHuddleNotificationModal({ channels, existing }));
    } catch (error) {
      logger.error('Failed to open huddle notification modal', error);
      await publishTab(
        client,
        userId,
        'notifications',
        '',
        ':x: Could not open the notification settings. Try again in a moment.',
      );
    }
  }

  async function handleHuddleNotificationSubmit({ ack, body, client, logger }) {
    await ack();
    const userId = body?.user?.id;
    if (!userId) {
      return;
    }
    const viewState = body?.view?.state?.values || {};
    const channelId = getSelectValue(viewState, 'huddle_sub_channel_block', 'huddle_sub_channel');
    const mode = getSelectValue(viewState, 'huddle_sub_mode_block', 'huddle_sub_mode') || 'thread';
    const message = getInputValue(viewState, 'huddle_sub_message_block', 'huddle_sub_message');
    // Only the channel that was picked needs checking, not all of them again.
    const scope = await botChannelScope();
    const row = store.getHuddleChannel(channelId);
    const offered = Boolean(channelId) && !channelId.startsWith('D') && (scope.ids.includes(channelId) || Boolean(row));
    if (!offered || !(await mayBeNotifiedFor(client, userId, channelId, row))) {
      await publishTab(
        client,
        userId,
        'notifications',
        '',
        ':warning: That channel is not available for notifications.',
      );
      return;
    }
    store.upsertHuddleSubscription({ userId, channelId, mode, message, enabled: true });
    logger?.info?.(`Huddle notifications for ${userId} in ${channelId}: ${mode}`);
    await publishTab(
      client,
      userId,
      'notifications',
      '',
      `:white_check_mark: Huddle notifications saved for <#${channelId}>.`,
    );
  }

  async function handleHuddleSubscriptionRemove({ ack, body, client }) {
    await ack();
    const userId = body?.user?.id;
    if (!userId) {
      return;
    }
    const channelId = String(body?.actions?.[0]?.value || '');
    if (!channelId) {
      return;
    }
    store.deleteHuddleSubscription?.(userId, channelId);
    await publishTab(
      client,
      userId,
      'notifications',
      '',
      `:white_check_mark: Huddle notifications turned off for <#${channelId}>.`,
    );
  }

  async function handleMemberJoinedChannel({ event, context, client, logger }) {
    const settings = store.getDailySettings(event.channel);
    if (!settings.welcomer_enabled || dailyVia(client).isBanned(event.channel)) {
      return;
    }
    // Nobody needs welcoming to their own channel, and Asteria not at all.
    if (event.user === context?.botUserId || permissions.channelOwners(event.channel).includes(event.user)) {
      return;
    }
    if (event.channel === store.getSettings().personal_channel_id && isOwner(event.user)) {
      return;
    }

    if (
      event.event_ts &&
      store.hasWelcomeEvent({
        eventTs: event.event_ts,
        channelId: event.channel,
        userId: event.user,
      })
    ) {
      return;
    }

    try {
      const response = await sendWelcomeMessage(client, settings, {
        userId: event.user,
      });
      if (event.event_ts) {
        store.recordWelcomeEvent({
          eventTs: event.event_ts,
          channelId: event.channel,
          userId: event.user,
          messageTs: response.ts,
        });
      }

      const pingGroupId = settings.daily_update_ping_user_group_id;
      if (pingGroupId && !store.hasGroupOptOut({ userId: event.user, userGroupId: pingGroupId })) {
        try {
          await addUserToUserGroup(client, pingGroupId, event.user);
        } catch (groupError) {
          logger.error('Failed to auto-add member to Daily Update group', groupError);
          // They were not added, so they are not told they were.
          return;
        }

        try {
          await client.chat.postEphemeral({
            channel: event.channel,
            user: event.user,
            text: `You've been automatically added to <!subteam^${pingGroupId}> so you'll get the Daily Update.`,
            blocks: [
              {
                type: 'section',
                text: {
                  type: 'mrkdwn',
                  text: `You've been automatically added to <!subteam^${pingGroupId}> so you'll get the Daily Update.`,
                },
              },
              {
                type: 'actions',
                block_id: 'dag_opt_out_block',
                elements: [
                  {
                    type: 'button',
                    text: { type: 'plain_text', text: 'Opt out of the Daily Update' },
                    action_id: 'opt_out_of_dag',
                    value: JSON.stringify({
                      userId: event.user,
                      userGroupId: pingGroupId,
                    }),
                    style: 'danger',
                  },
                ],
              },
            ],
          });
        } catch (ephemeralError) {
          logger.error('Failed to post opt-out ephemeral to new member', ephemeralError);
        }
      }
    } catch (error) {
      logger.error('Failed to send welcome message', error);
    }
  }

  async function handleOptOutOfDag({ ack, body, client, logger }) {
    await ack();

    let payload = { userId: '', userGroupId: '' };
    try {
      payload = JSON.parse(body.actions?.[0]?.value || '{}');
    } catch {
      logger.error('Invalid opt-out payload', body.actions?.[0]?.value);
    }

    // The person opting out is whoever pressed the button. The id inside the
    // button is not what decides who gets removed from a group.
    const userId = body?.user?.id || '';
    const { userGroupId } = payload;
    const channelId = body?.channel?.id || store.getSettings().personal_channel_id;
    const settings = store.getDailySettings(channelId);
    const contact = settings.contact_user_id || store.getSettings().personal_channel_owner_id;
    const groupId = userGroupId || settings.daily_update_ping_user_group_id;

    if (!userId || !groupId) {
      return;
    }

    if (groupId && store.hasGroupOptOut({ userId, userGroupId: groupId })) {
      return;
    }

    if (groupId) {
      store.recordGroupOptOut({ userId, userGroupId: groupId, optedOutAtUtc: new Date().toISOString() });
    }
    store.recordTriggerLog({ userId: body?.user?.id, action: 'daily_update_opt_out', detail: groupId });

    try {
      await removeUserFromUserGroup(client, groupId, userId);
    } catch (groupError) {
      logger.error('Failed to remove opted-out member from Daily Update group', groupError);
    }

    try {
      await client.chat.postEphemeral({
        channel: channelId,
        user: userId,
        text: "You've opted out of the Daily Update. Someone's been notified.",
      });
    } catch (ephemeralError) {
      logger.error('Failed to confirm opt-out to member', ephemeralError);
    }

    if (contact) {
      try {
        await sendDirectMessage(
          client,
          contact,
          `<@${userId}> opted out of the Daily Update group (<!subteam^${groupId}>).`,
          { kind: 'reminder', ownerUserId: contact, logger },
        );
      } catch (dmError) {
        logger.error('Could not tell anyone about a Daily Update opt-out', dmError);
      }
    }
  }

  async function handleDeleteMessageSubmit({ ack, body, client, logger }) {
    await ack();
    if (!isAdmin(body.user.id)) {
      return;
    }
    const link = getInputValue(body.view?.state?.values, 'delete_message_link_block', 'delete_message_link');
    const parsed = parseMessageLink(link);
    if (!parsed) {
      await publishTab(client, body.user.id, 'more', 'delete', "That doesn't look like a Slack message link.");
      return;
    }
    store.recordTriggerLog({
      userId: body.user.id,
      action: 'delete_message',
      detail: `${parsed.channel}/${parsed.ts}`,
      channelId: parsed.channel,
    });
    try {
      await client.chat.delete({ channel: parsed.channel, ts: parsed.ts });
      await publishTab(client, body.user.id, 'more', 'delete', `Deleted <#${parsed.channel}> ts \`${parsed.ts}\`.`);
    } catch (error) {
      logger.error('Failed to delete message', error);
      await publishTab(
        client,
        body.user.id,
        'more',
        'delete',
        "I couldn't delete that one — it may not be a message I sent.",
      );
    }
  }

  // ---- Pass-through channels -------------------------------------------------
  //
  // Admins configure these from App Home: pick a channel, write the form,
  // post the button. Everything after that happens in Slack itself.

  async function postPassthroughAnchor(client, channelId) {
    const channel = store.getPassthroughChannel(channelId);
    if (!channel) {
      return false;
    }
    const message = buildAnchorMessage({
      channelId: channel.channel_id,
      label: channel.label,
      questionCount: (channel.questions || []).length,
    });
    try {
      if (channel.anchor_ts) {
        await client.chat.update({ channel: channel.channel_id, ts: channel.anchor_ts, ...message });
        return true;
      }
      const posted = await client.chat.postMessage({ channel: channel.channel_id, ...message });
      store.setPassthroughAnchor(channel.channel_id, posted.ts);
      return true;
    } catch (error) {
      logger.error(`Could not post the pass-through button in ${channelId}: ${error?.message || error}`);
      return false;
    }
  }

  async function handlePassthroughAdd({ ack, body, client }) {
    await ack();
    if (!isAdmin(body.user.id)) {
      return;
    }
    const settings = store.getSettings();
    await client.views.open({
      trigger_id: body.trigger_id,
      view: buildPassthroughChannelModal({ mainChannelId: settings.personal_channel_id || '' }),
    });
  }

  async function handlePassthroughEdit({ ack, body, client }) {
    await ack();
    if (!isAdmin(body.user.id)) {
      return;
    }
    const channelId = body?.actions?.[0]?.value || '';
    const channel = store.getPassthroughChannel(channelId);
    if (!channel) {
      return;
    }
    await client.views.open({
      trigger_id: body.trigger_id,
      view: buildPassthroughChannelModal({ channel }),
    });
  }

  async function handlePassthroughPost({ ack, body, client }) {
    await ack();
    if (!isAdmin(body.user.id)) {
      return;
    }
    const channelId = body?.actions?.[0]?.value || '';
    const ok = await postPassthroughAnchor(client, channelId);
    await publishTab(
      client,
      body.user.id,
      'more',
      'passthrough',
      ok ? '' : `I couldn't post in <#${channelId}>. Am I in that channel?`,
    );
  }

  async function handlePassthroughRemove({ ack, body, client }) {
    await ack();
    if (!isAdmin(body.user.id)) {
      return;
    }
    const channelId = body?.actions?.[0]?.value || '';
    store.removePassthroughChannel(channelId);
    await publishTab(client, body.user.id, 'more', 'passthrough', 'Removed that pass-through channel.');
  }

  /** A test run: one field, who to send it to, defaulting to the owner. */
  async function handlePassthroughTest({ ack, body, client }) {
    await ack();
    if (!isAdmin(body.user.id)) {
      return;
    }
    const channelId = body?.actions?.[0]?.value || '';
    const channel = store.getPassthroughChannel(channelId);
    if (!channel) {
      return;
    }
    const settings = store.getSettings();
    await client.views.open({
      trigger_id: body.trigger_id,
      view: buildPassthroughTestModal({
        channel,
        defaultUserId: settings.personal_channel_owner_id || body.user.id,
      }),
    });
  }

  async function handlePassthroughTestSubmit({ ack, body, view, client }) {
    if (!isAdmin(body.user.id)) {
      await ack();
      return;
    }
    const channelId = view.private_metadata || '';
    const channel = store.getPassthroughChannel(channelId);
    const target = view.state?.values?.passthrough_test_user_block?.passthrough_test_user?.selected_user || '';
    if (!channel) {
      await ack();
      return;
    }
    if (!target) {
      await ack({
        response_action: 'errors',
        errors: { passthrough_test_user_block: 'Pick someone to send it to.' },
      });
      return;
    }
    await ack();
    try {
      await client.chat.postMessage({
        channel: target,
        ...buildJoinMessage({
          channelId,
          userId: target,
          label: channel.label,
          questionCount: (channel.questions || []).length,
          test: true,
        }),
      });
      await publishTab(
        client,
        body.user.id,
        'more',
        'passthrough',
        `Sent a test entry form to <@${target}>. Nothing gets filed when they fill it in.`,
      );
    } catch (error) {
      logger.error(`Could not send a test entry form to ${target}: ${error?.data?.error || error?.message || error}`);
      await publishTab(
        client,
        body.user.id,
        'more',
        'passthrough',
        `I couldn't DM <@${target}>: \`${error?.data?.error || error?.message || 'unknown error'}\`.`,
      );
    }
  }

  async function handlePassthroughChannelSubmit({ ack, body, view, client }) {
    if (!isAdmin(body.user.id)) {
      await ack();
      return;
    }
    const values = view.state?.values || {};
    const channelId = values.passthrough_channel_block?.passthrough_channel_value?.selected_conversation || '';
    const questions = parseQuestionLines(values.passthrough_questions_block?.passthrough_questions_value?.value);
    if (!channelId) {
      await ack({
        response_action: 'errors',
        errors: { passthrough_channel_block: 'Pick a channel.' },
      });
      return;
    }
    if (questions.length === 0) {
      await ack({
        response_action: 'errors',
        errors: { passthrough_questions_block: 'Write at least one question.' },
      });
      return;
    }
    await ack();

    const previousId = view.private_metadata || '';
    if (previousId && previousId !== channelId) {
      // The channel is the key, so changing it is a move rather than an edit.
      store.removePassthroughChannel(previousId);
    }
    store.upsertPassthroughChannel({
      channelId,
      label: values.passthrough_label_block?.passthrough_label_value?.value || '',
      questions,
      mainChannelId: values.passthrough_main_block?.passthrough_main_value?.selected_conversation || '',
    });
    const posted = await postPassthroughAnchor(client, channelId);
    await publishTab(
      client,
      body.user.id,
      'more',
      'passthrough',
      posted
        ? `Saved. The entry form button is in <#${channelId}>.`
        : `Saved, but I couldn't post in <#${channelId}>. Invite me there and press "Post button".`,
    );
  }

  // One handler for every tab and page, including the buttons on a view that was
  // drawn before an update. Those go to Home.
  app.action(/^navigate_/, handleNavigation);
  app.action('select_channel', handleSelectChannel);
  // A link. Slack still wants an answer when it is pressed.
  app.action('open_dashboard', async ({ ack }) => ack());

  app.action(HUDDLE_CHANNEL_ACTION_PATTERN, (payload) =>
    handleHuddleChannelAction(huddleChannelOpFromActionId(payload?.body?.actions?.[0]?.action_id), payload),
  );
  app.view('huddle_channel_config_submit', handleHuddleChannelConfigSubmit);
  app.view('huddle_channel_triggers_submit', handleChannelTriggersSubmit);
  app.action('delete_message_submit', handleDeleteMessageSubmit);
  app.action('open_daily_update_modal', handleOpenDailyUpdateModal);
  app.action('open_thread_message_modal', handleOpenThreadMessageModal);
  app.action('open_welcome_message_modal', handleOpenWelcomeMessageModal);
  app.action('open_daily_question_modal', handleOpenDailyQuestionModal);
  app.action('open_reminder_modal', handleOpenReminderModal);
  app.action('open_general_modal', handleOpenGeneralModal);
  app.action('open_sync_modal', handleOpenSyncModal);
  app.action('open_home_assistant_modal', handleOpenHomeAssistantModal);
  app.action('open_ping_group_modal', handleOpenPingGroupModal);
  app.options('select_ping_user_group', handlePingGroupOptions);
  app.options('timezone', handleTimezoneOptions);
  app.action('send_daily_update', handleSendDailyUpdate);
  app.action('open_huddle_notification_modal', handleOpenHuddleNotificationModal);
  app.action(/^huddle_sub_edit_/, handleOpenHuddleNotificationModal);
  app.action(/^huddle_sub_remove_/, handleHuddleSubscriptionRemove);
  app.view('huddle_notification_submit', handleHuddleNotificationSubmit);
  app.action('open_question_test_modal', handleOpenQuestionTestModal);
  app.view('test_daily_question_submit', handleQuestionTestSubmit);
  app.view('edit_sync_submit', handleSaveSyncSettings);
  app.view('edit_home_assistant_submit', handleSaveHomeAssistantSettings);
  app.action('test_home_assistant_steps', handleTestHomeAssistantSteps);
  app.action('opt_out_of_dag', handleOptOutOfDag);
  app.action('passthrough_add', handlePassthroughAdd);
  app.action(/^passthrough_edit_/, handlePassthroughEdit);
  app.action(/^passthrough_post_/, handlePassthroughPost);
  app.action(/^passthrough_remove_/, handlePassthroughRemove);
  app.action(/^passthrough_test_/, handlePassthroughTest);
  app.view('passthrough_channel_submit', handlePassthroughChannelSubmit);
  app.view('passthrough_test_submit', handlePassthroughTestSubmit);
  app.view('compose_daily_update_submit', handleComposeDailyUpdateSubmit);
  app.view('edit_thread_message_submit', handleEditThreadMessageSubmit);
  app.view('edit_welcome_message_submit', handleEditWelcomeMessageSubmit);
  app.view('edit_daily_question_submit', handleDailyQuestionSubmit);
  app.view('edit_reminder_submit', handleReminderSubmit);
  app.view('edit_general_submit', handleGeneralSubmit);
  app.view('edit_ping_group_submit', handleEditPingGroupSubmit);
  app.event('app_home_opened', handleAppHomeOpened);
  app.event('member_joined_channel', handleMemberJoinedChannel);

  return {
    publishTab,
    handleHuddleChannelAction,
  };
}
