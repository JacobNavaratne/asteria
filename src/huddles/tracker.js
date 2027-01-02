import { createChannelMembers } from '../services/channel-members.js';
import { resolveDisplayNames, sendDirectMessage } from '../services/slack.js';
import { neutralizeMentions } from '../utils/messages.js';
import { parseHuddleFmRecap } from './huddlefm.js';
import { computeHuddlePoints, parseParticipantHistory } from './points.js';
import {
  computeHuddleStats,
  formatDuration,
  formatHuddleReviewMessage,
  resolveHuddleThreadMessageStats,
} from './review.js';
import { nextUserHuddleAction } from './state.js';
import { buildTargetMetrics, pickRandomTarget, resolveTarget, TARGET_POINTS } from './targets.js';
import { huddlePageUrl } from './urls.js';

const GENERATE_REVIEW_ACTION_ID = 'generate_huddle_review';
const OPT_OUT_ACTION_ID = 'huddle_opt_out';
const TRACK_AGAIN_ACTION_ID = 'huddle_track_again';
const STALE_HUDDLE_SECONDS = 12 * 60 * 60;
const STALE_SWEEP_INTERVAL_MS = 15 * 60 * 1000;
// Slack drops huddle leave events, so a huddle that is over often looks like it
// is still running. Polling quiet huddles once a minute closes them within a
// minute of the real end rather than up to twelve hours later.
const RECONCILE_INTERVAL_MS = 60 * 1000;
const RECONCILE_QUIET_SECONDS = 90;
// A huddle Slack cannot be asked about is only written off after a full hour of
// silence, which no live huddle reaches without its members showing up in the
// participant events we listen for.
const UNVERIFIABLE_QUIET_SECONDS = 60 * 60;
// Presence events are the fast path and the lossy one, so every running huddle
// is also read from Slack's roster on this cadence. Thirty seconds puts a hard
// ceiling of one sample on each end of a person's recorded time: the total is a
// floor, not a guess. Ten concurrent huddles is twenty `conversations.replies`
// calls a minute, well inside the rate limit.
const SAMPLE_INTERVAL_MS = 30 * 1000;
// A rate limited `conversations.list` used to make an event look like it came
// from a channel the bot is not in, and that event was then dropped forever.
const MEMBERSHIP_RETRY_MS = 500;
// The startup catch-up scans recent history for huddles that began while Asteria
// was not listening. Bounded in both channels and rate, since it is best effort.
const BACKFILL_CHANNEL_LIMIT = 25;
const BACKFILL_CHANNEL_SPACING_MS = 250;
// A huddle found by that catch-up which started longer ago than this does not
// get a "huddle started" announcement; it is already well under way.
const BACKFILL_QUIET_START_SECONDS = 120;
// Huddle-start notifications. Everyone who wants the same line is mentioned in
// one message, this many to a message, so a popular channel gets a couple of
// posts and not one per subscriber.
const MENTIONS_PER_NOTIFICATION = 25;
// Past this many different custom lines the rest share the standard one.
const MAX_CUSTOM_NOTIFICATIONS = 5;
const NOTIFICATION_MESSAGE_LIMIT = 300;
const NOTIFICATION_DMS_AT_ONCE = 4;
// HuddleFM recaps live inside huddle threads, not channel history. The backfill
// checks a bounded batch of older ended huddles once each, on boot and then
// slowly, so importing history never floods Slack's conversations.replies tier.
const HUDDLEFM_BACKFILL_LIMIT = 20;
const HUDDLEFM_BACKFILL_SPACING_MS = 500;
const HUDDLEFM_BACKFILL_INTERVAL_MS = 15 * 60 * 1000;
const HUDDLEFM_MAX_THREAD_PAGES = 10;

function parseJsonArray(value) {
  try {
    const parsed = JSON.parse(value ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function nowEpochSeconds() {
  return Math.floor(Date.now() / 1000);
}

/** Slack message timestamps are `seconds.microseconds` strings. */
function slackTsToEpochSeconds(ts) {
  const seconds = Number.parseFloat(String(ts ?? ''));
  return Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
}

function isHuddleRoomMessage(message) {
  return message?.subtype === 'huddle_thread' || message?.room?.call_family === 'huddle';
}

function stripBotMention(text, botUserId) {
  if (!botUserId) {
    return String(text || '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  const pattern = new RegExp(`<@${botUserId}(?:\\|[^>]+)?>`, 'g');
  return String(text || '')
    .replace(pattern, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SILENT_NOTICE_COOLDOWN_SECONDS = 60 * 60;

const DEFAULT_CHANNEL_RULES = {
  configured: false,
  enabled: true,
  paused: false,
  pausedUntil: 0,
  autoReplies: true,
  restrictTriggers: false,
  condensed: false,
  ownerIds: [],
  triggersEnabled: true,
};

function normalizeOwnerIds(value) {
  return Array.isArray(value) ? value.filter((id) => typeof id === 'string' && id) : [];
}

const SIX_SEVEN_JOKES = [
  'why was 6 afraid of 7? because 7 8 9 😭 :pet-brny:',
  'why did 6 break up with 7? because 6 ate 9 💀 :pet-brny:',
  'whats 7s favourite food? s7ew :freddie-confused: :pet-brny:',
  'why is 7 so good at tennis? it serves 6 🎾 :pet-brny:',
  'how does 7 get around? it catches the 6:15 bus 🚌 :pet-brny:',
  'what do you call a sick 7? s7niffles 🤧 :pet-brny:',
  'why wont 7 drive? the 6 oclock traffic 8s itself :freddie-confused: 🚦',
];

const SILLY_LINES = [
  'just a silly lil clanker, minding my own business :clanker: :freddie-silly:',
  'no huddles to roast right now. almost a shame :freddie-not-working:',
  'i am but a humble clanker with jokes :clanker: :freddie-no-glasses:',
  ...SIX_SEVEN_JOKES,
];

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function formatLongDuration(totalSeconds) {
  const total = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours === 0) {
    return `${minutes}m`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${minutes}m`;
}

function buildSillyReply(huddle) {
  if (!huddle) {
    return pickRandom(SILLY_LINES);
  }
  const duration = huddle.started_at
    ? formatLongDuration(Math.max(0, nowEpochSeconds() - huddle.started_at))
    : 'forever';
  const roasts = [
    `omg still in your *${duration}* long huddle. how sad. humans are sad :freddie-depression:`,
    `still in a huddle after *${duration}*?? go touch grass fr :freddie-silly: :freddie-no-glasses:`,
    `*${duration}* in a huddle and counting. the clankers have fully taken over :clanker: :freddie-confused:`,
    `you have been huddling for *${duration}*... i am judging you :freddie-depression: 🫠`,
  ];
  return pickRandom([...roasts, ...SIX_SEVEN_JOKES]);
}

/**
 * Wire Asteria into Slack huddles. Presence comes from the workspace-wide
 * `user_huddle_changed` event; room metadata (channel, starter, timestamps,
 * thread) comes from `huddle_thread` messages. When a huddle ends the starter
 * is DMed for an optional huddle review.
 */
export function createHuddleTracker({
  app,
  store,
  client,
  logger,
  ownerId = '',
  botChannels,
  aiService = null,
  // Who is in a private channel, shared with the dashboard and the App Home.
  channelMembers: injectedChannelMembers = null,
  baseUrl = '',
  // Scanning recent history at boot costs one `conversations.history` call per
  // channel, so it is opted into by the process that owns the socket rather
  // than switched on for every tracker a test builds.
  bootBackfill = false,
}) {
  /**
   * Record a failure against a huddle so the admin timeline shows what went
   * wrong when it went wrong, rather than leaving it only in process logs.
   */
  function noteHuddleError(callId, stage, error, channelId = '') {
    if (!callId) {
      return;
    }
    const message = String(error?.data?.error || error?.message || error || 'unknown').slice(0, 180);
    try {
      store.recordTriggerLog({
        userId: '',
        action: 'huddle_error',
        detail: `${callId}:${stage}:${message}`,
        channelId,
      });
    } catch {
      // Logging must never turn a recoverable Slack failure into a crash.
    }
  }

  function buildReviewPrompt(callId, duration) {
    return {
      text: 'Your huddle just ended. Want a huddle review?',
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `🎧 Your huddle just ended (${formatDuration(duration)}). Want a *huddle review* with stats on attendance and the longest / shortest message in the huddle chat?`,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              action_id: GENERATE_REVIEW_ACTION_ID,
              text: { type: 'plain_text', text: 'Generate huddle review' },
              style: 'primary',
              value: callId,
            },
          ],
        },
      ],
    };
  }

  // Every huddle links back to its own page. Built from the configured public
  // host rather than guessed from the request, because a wrong host in a public
  // channel is a published link pointing somewhere unintended.
  const huddleUrl = (callId) => huddlePageUrl(baseUrl, callId);

  // The summary says "1 hr" or "25 min". formatDuration is for the detail views,
  // where "1m 30s" is useful; in a one-liner it reads badly.
  function formatHuddleLength(seconds) {
    const totalSeconds = Math.max(0, Math.round(Number(seconds) || 0));
    const minutes = Math.floor(totalSeconds / 60);
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    const restMinutes = minutes % 60;
    return restMinutes ? `${hours} hr ${restMinutes} min` : `${hours} hr`;
  }

  function buildHuddleSummary({ huddle, awards, durationSeconds, starterName }) {
    const totalPoints = [...(awards?.values?.() ?? [])].reduce((sum, entry) => sum + (Number(entry?.points) || 0), 0);
    const url = huddleUrl(huddle.call_id);
    const length = formatHuddleLength(durationSeconds);
    const starter = starterName || 'someone';
    const text = url
      ? `! ${totalPoints} awarded for the ${length} huddle started by ${starter}! Find all the stats here: ${url}`
      : `! ${totalPoints} awarded for the ${length} huddle started by ${starter}!`;
    return { text };
  }

  function buildHuddleStartedNotice(huddle) {
    const url = huddleUrl(huddle?.call_id);
    if (!url) {
      return null;
    }
    const target = huddle?.call_id ? store.getHuddleTarget?.(huddle.call_id) : null;
    const label = String(target?.label || '').trim();
    const blurb = String(target?.blurb || '').trim();
    const targetLine = label
      ? `\n:dart: *Target:* ${label}${blurb ? ` · ${blurb}` : ''} · ${TARGET_POINTS} bonus points`
      : '';
    return {
      text: `:headphones: Huddle started. Live stats and the page will be here: ${url}${targetLine}`,
    };
  }

  function buildOptOutPrompt(callId) {
    return {
      text: "Hi! FYI - i'm tracking your huddle for stats!",
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: "👋 Hi! FYI - i'm tracking your huddle for stats! If you'd prefer I didn't, press the button below!",
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              action_id: OPT_OUT_ACTION_ID,
              text: { type: 'plain_text', text: 'Opt out of tracking' },
              style: 'danger',
              value: callId,
            },
          ],
        },
      ],
    };
  }

  /**
   * Per-channel rules, configured from the app home. Unconfigured channels keep
   * the default behaviour: tracking on, auto replies on, anyone can trigger.
   */
  /**
   * Is this channel one Asteria is actually in?
   *
   * Hard invariant: a huddle in any other channel does not exist as far as the
   * bot is concerned. It is never stored, never scored, never reviewed, never
   * linked, never repaired and never shown. Asteria only ever looks at the
   * channels it is a member of.
   *
   * Membership is cached briefly because this sits on the hot path of every
   * huddle event, and Slack rate limits conversations.list.
   */
  const membershipCache = { at: 0, ids: null };
  const MEMBERSHIP_TTL_MS = 60_000;

  async function isBotChannel(channelId) {
    const id = String(channelId || '');
    if (!id) {
      return false;
    }
    if (!botChannels) {
      // Without a membership source we cannot prove the bot is inside, and
      // "cannot prove" is treated as "no" so nothing leaks in from outside.
      return false;
    }
    if (membershipCache.ids && Date.now() - membershipCache.at < MEMBERSHIP_TTL_MS) {
      return membershipCache.ids.includes(id);
    }
    // One retry, and failures are never cached. A rate limited or briefly
    // failing `conversations.list` used to make every event in flight look like
    // it came from a foreign channel, and the event was then discarded for good,
    // which is a silent way to lose a join.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const ids = await botChannels.list({ includeDms: true });
        membershipCache.ids = Array.isArray(ids) ? ids : [];
        membershipCache.at = Date.now();
        return membershipCache.ids.includes(id);
      } catch (error) {
        if (attempt === 0) {
          await new Promise((resolve) => {
            setTimeout(resolve, MEMBERSHIP_RETRY_MS);
          });
          continue;
        }
        logger.warn?.('Could not confirm which channels the bot is in; ignoring huddle events', error);
        return false;
      }
    }
    return false;
  }

  function channelRules(channelId) {
    const row = store.getHuddleChannel(channelId);
    if (!row) {
      return { ...DEFAULT_CHANNEL_RULES, banned: false, tracking: true };
    }
    const pausedUntil = Number(row.paused_until) || 0;
    const paused = pausedUntil > nowEpochSeconds();
    const enabled = !!row.enabled;
    const banned = Number(row.bot_banned) === 1;
    return {
      configured: true,
      enabled,
      paused,
      pausedUntil,
      banned,
      // Deliberately independent of `enabled`: turning huddle tracking off stops the
      // announcements, reviews and points, not the bot answering someone who pinged it.
      // A pause or a ban silences everything.
      autoReplies: !banned && !paused && !!row.auto_replies,
      restrictTriggers: !!row.restrict_triggers,
      condensed: !!row.condensed_review,
      ownerIds: normalizeOwnerIds(parseJsonArray(row.owner_ids)),
      tracking: !banned && enabled && !paused,
      // The manager's master switch for trigger words and their responses,
      // independent of auto replies so one does not silently control the other.
      triggersEnabled: !banned && !paused && Number(row.triggers_enabled ?? 1) === 1,
    };
  }

  function isChannelOwner(rules, userId) {
    if (!userId) {
      return false;
    }
    return rules.ownerIds.includes(userId);
  }

  function huddleChannelForThread(threadTs) {
    if (!threadTs) {
      return '';
    }
    return store.getHuddleByThreadRoot(threadTs)?.channel_id || '';
  }

  function mayTriggerInChannel(rules, userId) {
    if (!rules.restrictTriggers) {
      return true;
    }
    return isChannelOwner(rules, userId);
  }

  async function announceTrackingToThread(huddle) {
    return postToHuddleThread(huddle, buildOptOutPrompt(huddle.call_id));
  }

  // Posts into the huddle's own thread so the link, the summary and the prompt
  // all sit with the conversation. A failure here is never fatal: the recap is
  // worth having but the huddle is already recorded and scored.
  async function postToHuddleThread(huddle, message) {
    if (!huddle?.channel_id || !huddle?.thread_root_ts || !message) {
      return false;
    }
    try {
      await client.chat.postMessage({
        channel: huddle.channel_id,
        thread_ts: huddle.thread_root_ts,
        ...message,
      });
      return true;
    } catch (error) {
      logger.warn?.(`Could not post to huddle thread for ${huddle.call_id}`, error);
      noteHuddleError(huddle.call_id, 'thread_post', error, huddle.channel_id);
      return false;
    }
  }

  async function announceHuddleStart(huddle) {
    return postToHuddleThread(huddle, buildHuddleStartedNotice(huddle));
  }

  /**
   * A private channel's huddles are only announced to people who are still in
   * it. A subscription outlives membership: somebody who has left the channel,
   * or who could pick it under an older and looser rule, would otherwise keep
   * being sent "a huddle just started" for a channel they cannot see. The
   * owner and the channel's managers are always told. If Slack cannot say who
   * is in the channel, nobody else is told this once.
   */
  let channelMembers = injectedChannelMembers;
  async function subscribersStillAllowed(channelId, subscribers) {
    if (subscribers.length === 0) {
      return subscribers;
    }
    const live = botChannels?.privacy?.(channelId);
    const known = live === 0 || live === 1 ? live : Number(store.getHuddleChannel?.(channelId)?.is_private);
    if (known !== 1) {
      return subscribers;
    }
    channelMembers ||= createChannelMembers({ client, logger });
    const managers = channelRules(channelId).ownerIds;
    const allowed = [];
    for (const subscriber of subscribers) {
      const { userId } = subscriber;
      if (userId === ownerId || managers.includes(userId)) {
        allowed.push(subscriber);
        continue;
      }
      const member = await channelMembers.check(channelId, userId).catch(() => null);
      if (member === true) {
        allowed.push(subscriber);
      }
    }
    return allowed;
  }

  /**
   * Tell people who opted in to huddle-start notifications for this channel.
   * Thread mode mentions them in the huddle thread, DM mode messages them
   * directly, both does each; their custom message replaces the default text.
   * A failure for one subscriber never stops the others.
   */
  async function notifyHuddleSubscribers(huddle) {
    if (!huddle?.channel_id) {
      return;
    }
    const subscribers = await subscribersStillAllowed(
      huddle.channel_id,
      store.listHuddleSubscriptionsForChannel?.(huddle.channel_id) || [],
    );
    if (subscribers.length === 0) {
      return;
    }
    const url = huddleUrl(huddle.call_id);
    const standard = `:headphones: A huddle just started in <#${huddle.channel_id}>!`;
    // The custom line is something a member typed and the bot posts, so any
    // mention in it is defused first. Done here as well as when it is saved,
    // because lines saved before that check existed are still in the database.
    const bodyFor = (sub) =>
      neutralizeMentions(String(sub.message || '').trim()).slice(0, NOTIFICATION_MESSAGE_LIMIT) || standard;

    // Thread mode: one message per distinct line, mentioning everybody who
    // asked for it. This used to be one message per subscriber, posted one
    // after another, which buried the thread and held up the huddle itself.
    const threadGroups = new Map([[standard, []]]);
    const dms = [];
    for (const sub of subscribers) {
      const body = bodyFor(sub);
      if (sub.mode === 'thread' || sub.mode === 'both') {
        const key = threadGroups.has(body) || threadGroups.size <= MAX_CUSTOM_NOTIFICATIONS ? body : standard;
        if (!threadGroups.has(key)) {
          threadGroups.set(key, []);
        }
        threadGroups.get(key).push(sub.userId);
      }
      if (sub.mode === 'dm' || sub.mode === 'both') {
        dms.push({ userId: sub.userId, text: url ? `${body}\n${url}` : body });
      }
    }
    for (const [body, userIds] of threadGroups) {
      for (let index = 0; index < userIds.length; index += MENTIONS_PER_NOTIFICATION) {
        const mentions = userIds
          .slice(index, index + MENTIONS_PER_NOTIFICATION)
          .map((userId) => `<@${userId}>`)
          .join(' ');
        await postToHuddleThread(huddle, { text: `${mentions} ${body}` });
      }
    }
    // DMs go out a few at a time, in the background. Nothing waits on them, and
    // one that fails is logged and skipped.
    const sendNext = async () => {
      for (let dm = dms.shift(); dm; dm = dms.shift()) {
        try {
          await sendDirectMessage(client, dm.userId, dm.text, { kind: 'huddle_subscription', logger });
        } catch (error) {
          logger.warn?.(`Could not DM huddle subscriber ${dm.userId}`, error);
        }
      }
    };
    void Promise.all(Array.from({ length: Math.min(NOTIFICATION_DMS_AT_ONCE, dms.length) }, sendNext));
  }

  async function postReviewPromptToThread(huddle, duration) {
    return postToHuddleThread(huddle, buildReviewPrompt(huddle.call_id, duration));
  }

  /**
   * Stop recording a huddle: the opt-out button, or a channel with tracking
   * off or paused.
   *
   * "I've stopped tracking this huddle" has to be true. The status used to
   * change and nothing else: joins, leaves and the roster kept being written
   * down per person for the rest of the call. Now the intervals that are open
   * are closed where each person was last seen, and nothing more is recorded
   * until somebody presses Track again.
   */
  function stopRecordingHuddle(callId) {
    if (!store.setHuddleOptedOut(callId)) {
      return false;
    }
    const now = nowEpochSeconds();
    for (const member of store.listHuddleMembers(callId)) {
      const lastSeen = Number(member.last_seen_at) || 0;
      if (lastSeen > 0) {
        store.closeHuddleAttendance(callId, member.user_id, Math.min(lastSeen, now));
      }
    }
    store.closeAllOpenHuddleAttendance(callId, now);
    store.clearHuddleMembers?.(callId);
    return true;
  }

  /**
   * Can this huddle be scored at all: is it in a channel the bot is in?
   *
   * Three answers, not two. `unknown` means the membership lookup itself failed
   * (rate limit, Slack hiccup), which is not the same as "the bot is not in that
   * channel" and must never be treated as one.
   */
  async function verifyHuddleChannel(huddle) {
    if (!botChannels) {
      return 'yes';
    }
    if (!huddle?.channel_id) {
      return 'no';
    }
    const channelIds = await botChannels.list({ includeDms: true });
    if (channelIds.length === 0) {
      return 'unknown';
    }
    return channelIds.includes(huddle.channel_id) ? 'yes' : 'no';
  }

  /** Store one HuddleFM recap message against the huddle it belongs to. */
  function recordHuddleFmRecap(huddle, message, parsed = null) {
    if (!huddle?.call_id) {
      return false;
    }
    const recap = parsed || parseHuddleFmRecap(message);
    if (!recap) {
      return false;
    }
    const channelId = huddle.channel_id || message.channel || '';
    const rules = channelRules(channelId);
    if (rules.banned || !rules.tracking || huddle.status === 'opted_out') {
      return false;
    }
    const messageTs = recap.messageTs || String(message.ts || '');
    const sessionId = `${huddle.call_id}:${messageTs || recap.endedAt || ''}`;
    store.saveHuddleFmSession({
      ...recap,
      huddleId: huddle.call_id,
      channelId,
      sessionId,
      messageTs,
    });
    return true;
  }

  async function handleHuddleFmMessage(message, channelId = '') {
    if (!message || message.subtype || !message.thread_ts) {
      return false;
    }
    const parsed = parseHuddleFmRecap(message);
    if (!parsed) {
      return false;
    }
    const huddle = store.getHuddleByThreadRoot(message.thread_ts);
    if (!huddle) {
      return false;
    }
    if (channelId && huddle.channel_id && channelId !== huddle.channel_id) {
      return false;
    }
    return recordHuddleFmRecap(huddle, message, parsed);
  }

  async function syncHuddleFmForHuddle(huddle, { markSynced = false } = {}) {
    if (!huddle?.call_id || !huddle.channel_id || !huddle.thread_root_ts) {
      if (markSynced && huddle?.call_id) {
        store.markHuddleFmSynced?.(huddle.call_id, 0);
      }
      return 0;
    }
    const rules = channelRules(huddle.channel_id);
    if (rules.banned || !rules.tracking || huddle.status === 'opted_out') {
      if (markSynced) {
        store.markHuddleFmSynced?.(huddle.call_id, 0);
      }
      return 0;
    }
    if (typeof client?.conversations?.replies !== 'function') {
      return 0;
    }
    const messages = [];
    try {
      let cursor = '';
      for (let page = 0; page < HUDDLEFM_MAX_THREAD_PAGES; page += 1) {
        const replay = await client.conversations.replies({
          channel: huddle.channel_id,
          ts: huddle.thread_root_ts,
          limit: 200,
          ...(cursor ? { cursor } : {}),
        });
        messages.push(...(replay?.messages ?? []));
        cursor = replay?.has_more ? replay?.response_metadata?.next_cursor || '' : '';
        if (!cursor) {
          break;
        }
      }
    } catch (error) {
      logger.warn?.(`Could not sync HuddleFM recaps for ${huddle.call_id}: ${error.message}`);
      const code = String(error?.data?.error || error?.message || '');
      if (markSynced && /channel_not_found|thread_not_found|is_archived|not_in_channel/i.test(code)) {
        store.markHuddleFmSynced?.(huddle.call_id, 0);
      }
      return 0;
    }
    let found = 0;
    const seen = new Set();
    for (const message of messages) {
      const parsed = parseHuddleFmRecap(message);
      if (!parsed) {
        continue;
      }
      const messageTs = parsed.messageTs || String(message.ts || '');
      const key = messageTs || String(found);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      if (recordHuddleFmRecap(huddle, message, parsed)) {
        found += 1;
      }
    }
    if (markSynced) {
      store.markHuddleFmSynced?.(huddle.call_id, found);
    }
    return found;
  }

  async function syncMissingHuddleFmHistory() {
    if (typeof store.listHuddlesMissingHuddleFm !== 'function') {
      return;
    }
    let channelSet = null;
    if (typeof botChannels?.list === 'function') {
      try {
        channelSet = new Set(await botChannels.list({ includeDms: true }));
      } catch {
        channelSet = null;
      }
    }
    const huddles = store.listHuddlesMissingHuddleFm(HUDDLEFM_BACKFILL_LIMIT);
    for (const huddle of huddles) {
      if (channelSet && channelSet.size > 0 && !channelSet.has(huddle.channel_id)) {
        store.markHuddleFmSynced?.(huddle.call_id, 0);
        continue;
      }
      await syncHuddleFmForHuddle(huddle, { markSynced: true });
      await new Promise((resolve) => {
        setTimeout(resolve, HUDDLEFM_BACKFILL_SPACING_MS);
      });
    }
  }

  async function finalizeHuddle(callId, endedAt) {
    const existing = store.getHuddle(callId);
    if (!existing) {
      return;
    }
    const wasOptedOut = existing.status === 'opted_out';
    // Membership is checked before the end is written down. It used to be
    // checked after, so a rate limited `conversations.list` answered "no
    // channels", the huddle was already marked ended, and nothing ever scored
    // it again. Leaving it active means the next sweep simply tries again.
    const membership = wasOptedOut ? 'yes' : await verifyHuddleChannel(existing);
    if (membership === 'unknown') {
      logger.warn?.(
        `Could not verify which channels the bot is in; leaving huddle ${callId} open to score on the next pass`,
      );
      return;
    }
    if (channelRules(existing.channel_id || '').banned) {
      // Asteria ignores huddles in channels the super admin has banned the bot
      // from. Delete the row so it cannot leak into stats, pages or the
      // leaderboard later.
      store.recordTriggerLog({
        userId: '',
        action: 'huddle_ignored',
        detail: callId,
        channelId: existing.channel_id || '',
      });
      store.deleteHuddle?.(callId);
      return;
    }
    // An opted out huddle keeps that status when it ends. Marked "ended" it
    // was indistinguishable from an ordinary huddle, so it turned up in
    // people's Wrapped and in the recent list, and a re-score would have
    // awarded it points. The end time is still recorded.
    if (!store.setHuddleStatus(callId, wasOptedOut ? 'opted_out' : 'ended', endedAt)) {
      return;
    }
    // Members are only marked out of a huddle when Slack tells us they left, and
    // those events go missing. Leaving them flagged keeps the huddle looking
    // occupied, which is what stopped the old sweep from ever closing it.
    store.clearHuddleMembers?.(callId);
    if (wasOptedOut) {
      return;
    }
    const huddle = store.getHuddle(callId);
    if (!huddle) {
      return;
    }
    if (membership === 'no') {
      // The bot was taken out of the channel while the huddle ran. It is closed
      // so it stops being polled, and that is all: a huddle in a channel the
      // bot is not in is never scored or posted about.
      store.recordTriggerLog({
        userId: '',
        action: 'huddle_unscored_left_channel',
        detail: callId,
        channelId: huddle.channel_id || '',
      });
      return;
    }
    // HuddleFM can leave several times during one huddle. Whatever was missed
    // live is still sitting in the thread, so read all recaps before targets
    // are resolved: some targets are decided by who added the most songs.
    try {
      await syncHuddleFmForHuddle(huddle);
    } catch (error) {
      logger.error(`Failed to sync HuddleFM recaps for ${callId}`, error);
    }
    const awards = await awardHuddlePoints(huddle);
    const members = store.listHuddleMembers(callId);
    const duration = huddle.started_at && endedAt ? Math.max(0, endedAt - huddle.started_at) : 0;

    // The one-line summary goes out every time, condensed or not. It is the part
    // that costs nothing to read and it carries the link, so the channel is never
    // left wondering what happened.
    const rules = channelRules(huddle.channel_id || '');
    if (huddle.channel_id && huddle.thread_root_ts) {
      const names = await resolveDisplayNames(client, [huddle.created_by, huddle.starter_user_id]);
      const starterName = names[huddle.starter_user_id || huddle.created_by] || '';
      await postToHuddleThread(huddle, buildHuddleSummary({ huddle, awards, durationSeconds: duration, starterName }));
    }
    const recipient = pickReviewRecipient(huddle, members, ownerId);
    if (!recipient) {
      return;
    }
    // Condensed means the channel gets the summary and the link, not a button
    // asking for an AI review nobody asked for.
    if (rules.condensed) {
      return;
    }
    if (await postReviewPromptToThread(huddle, duration)) {
      return;
    }
    // No channel thread to ask in, and we do not DM people unprompted. This used
    // to fall back to a DM to whoever joined the huddle first, which reached 98
    // people unasked, so the prompt is simply skipped and recorded instead.
    store.recordTriggerLog({
      userId: recipient,
      action: 'huddle_review_prompt_skipped',
      detail: huddle.call_id,
      channelId: huddle.channel_id || '',
    });
  }

  async function awardHuddlePoints(huddle) {
    if (!huddle?.started_at || !huddle?.ended_at) {
      return;
    }
    if (channelRules(huddle.channel_id || '').banned) {
      return;
    }
    // Re-check membership here too: a huddle can be scored from a repair path
    // without going through finalizeHuddle, and a huddle outside the bot's
    // channels must never earn points.
    if (botChannels && !(await isBotChannel(huddle.channel_id || ''))) {
      return;
    }
    const members = store.listHuddleMembers(huddle.call_id);
    if (members.length === 0) {
      return;
    }
    // Close every open interval at the last moment we actually saw that person
    // inside. That is a floor we can defend, and it is the only thing that
    // scores: closing at the huddle's end time instead credits time nobody
    // witnessed, and marking that as inferred scored the whole stretch zero,
    // which is how somebody who stayed to the end ended up with no points at
    // all. Anything with no observation to close on is bounded by the end time
    // and marked inferred, so it counts as a ceiling and never as a score.
    for (const member of members) {
      const lastSeen = Number(member.last_seen_at) || 0;
      if (lastSeen > 0) {
        store.closeHuddleAttendance(huddle.call_id, member.user_id, Math.min(lastSeen, huddle.ended_at));
      }
    }
    store.closeAllOpenHuddleAttendance(huddle.call_id, huddle.ended_at);
    const attendance = store.computeHuddleAttendance(huddle.call_id, {
      startedAt: huddle.started_at,
      endedAt: huddle.ended_at,
    });
    let messageStats = null;
    if (huddle.channel_id && huddle.thread_root_ts) {
      try {
        messageStats = await resolveHuddleThreadMessageStats({
          client,
          channelId: huddle.channel_id,
          threadRootTs: huddle.thread_root_ts,
          startedAt: huddle.started_at,
          endedAt: huddle.ended_at,
          memberIds: members.map((member) => member.user_id),
        });
      } catch (error) {
        logger.error(`Failed to resolve message stats for ${huddle.call_id}`, error);
        noteHuddleError(huddle.call_id, 'message_stats', error, huddle.channel_id);
      }
    }
    // The huddle's target: whoever completed the target that was live when the
    // huddle ended gets the target points. Metrics come from the intervals,
    // message aggregates and history Asteria already stored; no message text is
    // read for this. Only people actually in the huddle can win it.
    const inHuddle = new Set(
      attendance.participants
        .filter((participant) => (participant.provableSeconds ?? participant.seconds ?? 0) > 0)
        .map((participant) => participant.userId),
    );
    const context = store.huddleActivityContext({
      callId: huddle.call_id,
      channelId: huddle.channel_id || '',
      startedAt: huddle.started_at,
      userIds: members.map((member) => member.user_id),
    });
    const huddlefm = store.getHuddleFmForHuddle?.(huddle.call_id) || null;
    const metrics = buildTargetMetrics({ huddle, members, attendance, messageStats, huddlefm, context });
    for (const userId of [...metrics.keys()]) {
      if (!inHuddle.has(userId)) {
        metrics.delete(userId);
      }
    }
    const storedTarget = store.getHuddleTarget?.(huddle.call_id) || null;
    const resolved = resolveTarget({
      huddle,
      metrics,
      now: huddle.ended_at || nowEpochSeconds(),
      storedTargetId: storedTarget?.targetId || '',
      disabledTargetIds: store.getDisabledTargetIds?.() || [],
    });
    const target = resolved?.target
      ? {
          targetId: resolved.target.id,
          label: resolved.target.label,
          blurb: resolved.target.blurb,
          winners: resolved.winners || [],
          value: resolved.value,
          fellBack: Boolean(resolved.fellBack),
        }
      : null;
    if (target) {
      store.saveHuddleTarget(huddle.call_id, target);
    }
    const awards = computeHuddlePoints({
      huddle,
      members,
      attendance,
      participantHistory: parseParticipantHistory(huddle),
      target: target && target.winners.length ? { winners: target.winners, label: target.label } : null,
    });
    if (attendance.partial) {
      store.recordTriggerLog({
        userId: '',
        action: 'huddle_attendance_partial',
        detail: `${huddle.call_id}:${store.countOpenHuddleAttendance(huddle.call_id)}`,
        channelId: huddle.channel_id || '',
      });
    }
    // Replace, do not add. A huddle can be re-tracked and ended again, and the
    // second pass may award a different total; adding unconditionally paid the
    // whole huddle twice. replaceHuddleAwards moves the leaderboard by the
    // difference from what this huddle was last awarded, so it is idempotent.
    store.replaceHuddleAwards(huddle.call_id, huddle.channel_id || '', awards);
    // One line per finished huddle saying how much of it was actually witnessed.
    // Without it, "why is my time wrong" can only be answered by reading the
    // database by hand, and the honest answer (this is a floor) never appears.
    const credited = attendance.participants.filter((row) => row.seconds > 0).length;
    const proven = attendance.participants.reduce((total, row) => total + row.seconds, 0);
    const ceiling = attendance.participants.reduce((total, row) => total + row.ceilingSeconds, 0);
    logger.info?.(
      `huddle_accuracy ${huddle.call_id} members=${members.length} credited=${credited} proven=${proven}s ceiling=${ceiling}s partial=${attendance.partial} sample=${SAMPLE_INTERVAL_MS / 1000}s`,
    );
    // Handed back so the end-of-huddle summary can state the real total rather
    // than re-reading the leaderboard, which is per user and not per huddle.
    return awards;
  }

  async function applyJoin(userId, callId, joinedAtOverride = 0) {
    // A replayed join passes the moment the state was written, so somebody who
    // joined while the huddle was still an unverified placeholder is credited
    // from when they actually arrived rather than from the replay.
    const joinedAt = Number(joinedAtOverride) > 0 ? Number(joinedAtOverride) : nowEpochSeconds();
    const known = store.getHuddle(callId);
    if (known && !known.channel_id) {
      // A placeholder for a huddle whose channel we have not confirmed yet.
      store.setUserHuddleState({ userId, callId, isIn: true });
      return;
    }
    if (!known) {
      // Slack can report a join before the huddle thread message that names the
      // channel. Hold it as unverified: nothing may be scored, reviewed or shown
      // for it until a thread message proves the bot is in that channel, and the
      // placeholder sweep removes it if that never happens.
      store.upsertHuddle({ callId, startedAt: joinedAt, status: 'unverified' });
      store.setUserHuddleState({ userId, callId, isIn: true });
      return;
    }
    if (known.status === 'opted_out') {
      // Tracking is off for this huddle. Where the person is right now is kept,
      // so a later "Track again" knows who is inside; nothing else is recorded.
      store.setUserHuddleState({ userId, callId, isIn: true });
      return;
    }
    // Slack re-sends `in_a_huddle` for the same call on every presence change
    // (mute, camera, screenshare). The state refresh is still useful, but it is
    // not a new join, so it must not add another log row.
    const prior = store.getUserHuddleState(userId);
    // An open interval is what makes this a repeat. A member row is not enough:
    // the roster merge creates one from participant_history, and the promotion
    // replay still has to record the join and open the interval.
    const alreadyIn =
      Number(prior.is_in) === 1 && prior.call_id === callId && store.hasOpenHuddleAttendance(callId, userId);
    store.setUserHuddleState({ userId, callId, isIn: true });
    // Intervals are the real attendance record. The roster row below is only
    // kept for liveness, because a single first/last pair cannot express a gap.
    store.openHuddleAttendance(callId, userId, joinedAt);
    store.upsertHuddleMember({
      callId,
      userId,
      firstSeenAt: joinedAt,
      lastSeenAt: joinedAt,
      isIn: true,
    });
    if (!alreadyIn) {
      store.recordTriggerLog({
        userId,
        action: 'huddle_join',
        detail: callId,
        channelId: store.getHuddle(callId)?.channel_id || '',
      });
    }
  }

  async function applyLeave(userId, callId) {
    const known = store.getHuddle(callId);
    const leftAt = nowEpochSeconds();
    // The live state is cleared first, whatever else we know. A leave that
    // arrived while the huddle was still an unverified placeholder used to be
    // dropped entirely, which left the person flagged as inside and got them
    // replayed as a fresh join once the channel was confirmed.
    store.setUserHuddleState({ userId, callId: '', isIn: false });
    if (!known?.channel_id || known.status === 'opted_out') {
      return;
    }
    store.closeHuddleAttendance(callId, userId, leftAt);
    store.upsertHuddleMember({ callId, userId, firstSeenAt: null, lastSeenAt: leftAt, isIn: false });
    store.recordTriggerLog({
      userId,
      action: 'huddle_leave',
      detail: callId,
      channelId: known.channel_id || '',
    });
  }

  /**
   * Run presence work for one user in order, and never let one failure wedge it.
   *
   * The queue is dropped as soon as it drains, so a quiet workspace holds no
   * state for anybody.
   */
  const presenceQueues = new Map();
  function enqueuePresence(userId, task) {
    const previous = presenceQueues.get(userId) ?? Promise.resolve();
    const next = previous.then(task, task).catch((error) => {
      logger.error?.('Apply huddle presence', error);
    });
    presenceQueues.set(userId, next);
    void next.then(() => {
      if (presenceQueues.get(userId) === next) {
        presenceQueues.delete(userId);
      }
    });
    return next;
  }

  async function handleUserHuddleChange({ event }) {
    const userId = event?.user?.id;
    if (!userId) {
      return;
    }
    // Presence for one person is applied one event at a time. Slack sends these
    // in bursts and out of order, and two overlapping runs for the same user read
    // the same prior state, so a repeat join and a leave can both decide they own
    // the interval. Chaining per user keeps Slack's order without serialising the
    // workspace, where one slow huddle would stall everybody else.
    return enqueuePresence(userId, () => applyHuddlePresence(userId, event));
  }

  async function applyHuddlePresence(userId, event) {
    const profile = event.user.profile ?? {};
    const prev = store.getUserHuddleState(userId);
    const actions = nextUserHuddleAction(prev, {
      huddleState: profile.huddle_state,
      callId: profile.huddle_state_call_id || prev.call_id || '',
    });
    for (const action of actions) {
      if (action.type === 'join') {
        await applyJoin(userId, action.callId);
      } else if (action.type === 'leave') {
        await applyLeave(userId, action.callId);
      }
    }
  }

  /**
   * Bring stored presence in line with the roster Slack publishes for a huddle.
   *
   * This is the accuracy story in one function. `user_huddle_changed` is the
   * fast path and the precise one, but it is best effort: Slack coalesces it,
   * re-sends it on every mute and screenshare, and loses leave events outright.
   * Reading the roster is the slow path, and it never misses anybody who is in
   * the room at the moment we look.
   *
   * Both are written to `huddle_attendance` as intervals and `mergeIntervals`
   * unions them, so two witnesses to the same presence cannot double count and
   * whichever one saw the moment wins. Nobody is ever credited from
   * `participant_history`, which says who was there without saying when.
   *
   * Everything here is one sided on purpose. A departure closes at the last
   * moment somebody was *seen inside*, never at "now", so a poll can never
   * credit a second nobody witnessed.
   */
  function reconcileRosterPresence(room) {
    const callId = room?.id;
    const current = Array.isArray(room?.participants) ? room.participants.filter(Boolean) : null;
    if (!callId || !current) {
      return null;
    }
    // Opted out means nothing about who is in the room is written down.
    if (store.getHuddle(callId)?.status === 'opted_out') {
      return null;
    }
    const observedAt = nowEpochSeconds();
    const present = new Set(current);
    const ended = Boolean(Number(room.date_end));

    // Rostered first, so somebody who is both in the history and in the room
    // ends up with one row rather than the history row overwriting the live one.
    for (const userId of room.participant_history || []) {
      if (userId && !store.getHuddleMember(callId, userId)) {
        store.upsertHuddleMember({
          callId,
          userId,
          firstSeenAt: room.date_start || 0,
          lastSeenAt: room.date_start || 0,
          isIn: false,
        });
      }
    }

    const members = new Map(store.listHuddleMembers(callId).map((member) => [member.user_id, member]));
    const open = new Map(store.listOpenHuddleAttendance(callId).map((row) => [row.user_id, row]));

    const joined = [];
    for (const userId of present) {
      if (open.has(userId)) {
        continue;
      }
      // Either nobody saw them join, or their interval was closed by a leave
      // Slack invented. They are in the room right now, so the interval starts
      // here rather than at the huddle start: we can prove this and not that.
      store.openHuddleAttendance(callId, userId, observedAt);
      store.setUserHuddleState({ userId, callId, isIn: true });
      if (!members.has(userId)) {
        store.upsertHuddleMember({
          callId,
          userId,
          firstSeenAt: observedAt,
          lastSeenAt: observedAt,
          isIn: true,
        });
      }
      joined.push(userId);
    }
    if (present.size > 0) {
      store.touchHuddleMembers(callId, [...present], observedAt);
    }

    // An empty live list is not evidence that everybody left at once: Slack
    // sends one on the closing message before the end is finalised. A huddle
    // that has actually ended is different, its roster is final.
    const left = [];
    if (present.size > 0 || ended) {
      for (const [userId, member] of members) {
        if (present.has(userId) || Number(member.is_in) !== 1) {
          continue;
        }
        const lastSeen = Math.min(Number(member.last_seen_at) || 0, observedAt);
        const joinedAt = Number(open.get(userId)?.joined_at) || 0;
        // Only close somebody we have actually seen since they joined. The end
        // is the last moment they were witnessed inside, never the current time,
        // so a departure can only ever shorten what is credited, and somebody
        // seen once and then gone gets a zero length interval rather than the
        // rest of the call.
        if (lastSeen <= 0 || lastSeen < joinedAt) {
          continue;
        }
        // Closed at the last moment somebody was seen inside, which is a floor
        // we can defend, so it stays proven. Only an end time we invented (the
        // huddle's own date_end) is marked inferred.
        store.closeHuddleAttendance(callId, userId, lastSeen);
        store.setHuddleMemberPresence(callId, userId, false);
        const state = store.getUserHuddleState(userId);
        if (!state?.call_id || state.call_id === callId) {
          store.setUserHuddleState({ userId, callId: '', isIn: false });
        }
        left.push(userId);
      }
    }

    const channelId = store.getHuddle(callId)?.channel_id || '';
    for (const userId of joined) {
      store.recordTriggerLog({ userId, action: 'huddle_join_observed', detail: callId, channelId });
    }
    for (const userId of left) {
      store.recordTriggerLog({ userId, action: 'huddle_leave_observed', detail: callId, channelId });
    }
    return { present: present.size, joined: joined.length, left: left.length };
  }

  /**
   * Re-read the roster of every running huddle, once per interval.
   *
   * This is the heartbeat of the whole thing. Presence events are the fast path
   * and also the lossy one, so each live huddle is asked for its roster and the
   * answer is written down as attendance. At the default thirty seconds that
   * puts a hard ceiling on the error: a person's total can be short by at most
   * one sample at each end, and it is a floor rather than a guess.
   *
   * It also ends huddles. `room.date_end` is the only record of when a call
   * actually stopped, and reading it here closes a finished huddle within one
   * sample instead of waiting for it to look quiet for a minute and a half.
   */
  async function sampleActiveHuddles() {
    for (const huddle of store.listActiveHuddles()) {
      const room = await fetchRoomState(huddle).catch(() => null);
      if (!room?.id) {
        continue;
      }
      reconcileRosterPresence(room);
      const endedAt = Math.min(Number(room.date_end) || 0, nowEpochSeconds());
      if (endedAt > huddle.started_at) {
        await finalizeHuddle(huddle.call_id, endedAt);
      }
    }
  }

  /** Catch up on huddles that were already running when this process started. */
  async function reconcileActiveRosters() {
    for (const huddle of store.listActiveHuddles()) {
      const room = await fetchRoomState(huddle).catch(() => null);
      if (room) {
        reconcileRosterPresence(room);
      }
    }
  }

  async function handleHuddleThreadMessage(message, { backfill = false } = {}) {
    const room = message?.room;
    if (room?.call_family !== 'huddle' || !room.id) {
      return;
    }
    const channelId = message.channel || room.channels?.[0] || '';
    const endedAt = Number(room.date_end) || null;
    // A catch-up scan reads the last fifty messages of a channel, and most of
    // the huddles in there finished long ago. One this bot never tracked is
    // history, not news: it used to be treated as having "just ended", so
    // joining a channel (or restarting) posted a points summary and a review
    // prompt into every old huddle thread in sight. One already closed has
    // nothing left to do either.
    if (backfill && endedAt) {
      const known = store.getHuddle(room.id);
      if (!known || known.status === 'ended') {
        return;
      }
    }
    // The invariant, enforced at the only point that can know the channel: a
    // huddle in a channel Asteria is not in is not recorded, scored, reviewed,
    // linked, repaired or shown anywhere. It is dropped on the floor.
    if (!(await isBotChannel(channelId))) {
      return;
    }
    // Read after the await above and with nothing awaited before the write
    // below, so two messages about the same new huddle cannot both decide they
    // are the first.
    const existing = store.getHuddle(room.id);
    const wasPlaceholder = existing?.status === 'unverified';
    // A join event usually beats the thread message, and leaves a placeholder
    // behind. That is still the first time this huddle has been confirmed, so
    // it is announced. Treating the placeholder as "already known" is why most
    // huddles got no start notice, no opt-out button and no notifications.
    const isNew = !existing || wasPlaceholder;
    const rules = channelRules(channelId || existing?.channel_id || '');
    if (rules.banned) {
      // Banned channels cannot use the bot at all, including huddle tracking.
      if (existing) {
        store.deleteHuddle?.(room.id);
      }
      return;
    }
    // A placeholder held from a join event is promoted here, because this is the
    // message that proves which channel the huddle is in and the bot is inside.
    store.upsertHuddle({
      callId: room.id,
      channelId,
      createdBy: room.created_by || '',
      startedAt: room.date_start || 0,
      endedAt,
      // Only Slack knows the thread root. Falling back to this message's own ts
      // made the closing message its own thread root, so the review prompt was
      // posted as a reply to itself. With no root there is no thread to ask in
      // and the prompt is skipped and logged instead.
      threadRootTs: room.thread_root_ts || '',
      // Not for a huddle nobody is meant to be recorded in. An empty list
      // leaves the stored one as it is, so who joined after an opt-out, or in
      // a channel with tracking off, is never written down.
      participantHistory: existing?.status === 'opted_out' || !rules.tracking ? [] : room.participant_history || [],
      // The thread message is Slack telling us about this huddle, so its own
      // timestamp is when we last heard anything, not the moment we wrote.
      lastSeenAt: slackTsToEpochSeconds(message.ts) || (endedAt ?? 0),
    });
    // Draw the huddle's target once, when Asteria first sees the huddle. Stored
    // here so the thread page and the end-of-huddle award agree even if the
    // super admin changes the enabled pool later.
    if (!store.getHuddleTarget?.(room.id)?.targetId) {
      const chosen = pickRandomTarget({
        disabledTargetIds: store.getDisabledTargetIds?.() || [],
      });
      store.saveHuddleTarget?.(room.id, {
        targetId: chosen.id,
        label: chosen.label,
        blurb: chosen.blurb,
        winners: [],
      });
    }
    if (!rules.tracking) {
      // The channel has tracking off or paused. The huddle itself is kept, so
      // there is still a timeline of when calls happened, but who was in it is
      // not recorded and it is never announced, reviewed or scored. This also
      // covers tracking being switched off while the huddle was running.
      if (stopRecordingHuddle(room.id) && isNew) {
        store.recordTriggerLog({
          userId: '',
          action: rules.paused ? 'huddle_tracking_paused' : 'huddle_tracking_disabled',
          detail: room.id,
          channelId,
        });
      }
      if (endedAt) {
        await finalizeHuddle(room.id, endedAt);
      }
      return;
    }
    if (wasPlaceholder) {
      // The channel is confirmed, so this huddle is ours and the placeholder can
      // be promoted. Slack reported joins while it was held, and those were not
      // recorded as attendance, so they are replayed from the live user state.
      // The replay is deliberately kept: it is the only record of when somebody
      // joined who has since gone quiet.
      store.setHuddleStatus(room.id, 'active', null);
      for (const row of store.listUsersInHuddleSince(room.id)) {
        await applyJoin(row.user_id, room.id, row.since);
      }
    }
    // Now the roster itself. `participant_history` is written as roster only,
    // because a list with no times cannot become attendance without inventing
    // an overcount, while everybody in `participants` is in the room right now
    // and gets an interval from this moment on.
    reconcileRosterPresence(room);
    // A huddle found by the startup catch-up that has been running for a while
    // does not get a "started" announcement. Nobody wants the bot to announce a
    // call that began before it woke up, and it is the fastest way to get muted.
    const runningAWhile =
      Number(room.date_start) > 0 && nowEpochSeconds() - Number(room.date_start) > BACKFILL_QUIET_START_SECONDS;
    const lateStart = backfill && runningAWhile;
    if (isNew && !endedAt && !lateStart) {
      const opened = store.getHuddle(room.id);
      // On disk before anything is posted. If the process dies in the next
      // couple of seconds, the restart must find this huddle already known,
      // or it announces it and pings every subscriber a second time.
      store.flush?.();
      await announceHuddleStart(opened);
      await announceTrackingToThread(opened);
      // The people in it are still told it is being tracked, and how to stop
      // that, whenever the bot first picks a huddle up. But subscribers are
      // not told "a huddle just started" about one that is hours old: that
      // happens when the first message was missed and Slack later edits it
      // because somebody joined.
      if (!runningAWhile) {
        await notifyHuddleSubscribers(opened);
      }
    }
    if (endedAt) {
      await finalizeHuddle(room.id, endedAt);
    }
  }

  async function sweepStaleHuddles() {
    const cutoff = nowEpochSeconds() - STALE_HUDDLE_SECONDS;
    const stale = store.listStaleActiveHuddles(cutoff);
    for (const huddle of stale) {
      if (store.countActiveHuddleMembers(huddle.call_id) !== 0) {
        continue;
      }
      // This is the last resort for huddles older than the stale window, and it
      // used to record the end as start-plus-twelve-hours, which is how huddles
      // that genuinely lasted a few minutes ended up displayed as 12h. Ask Slack
      // for the real end time, and only fall back to the last moment anybody was
      // seen inside, which is a bound we can actually defend.
      const room = await fetchRoomState(huddle);
      const endedAt = Number(room?.date_end) || 0;
      const lastActivity = Math.max(store.lastHuddleActivityAt(huddle.call_id) || 0, huddle.started_at + 1);
      await finalizeHuddle(huddle.call_id, endedAt > huddle.started_at ? endedAt : lastActivity);
    }
  }

  /**
   * The huddle room object Slack keeps on the thread root, or null.
   *
   * `room.date_end` is the only trustworthy record of when a huddle actually
   * stopped. It is the difference between a huddle that ran 8 minutes and one
   * that appears to have run 12 hours.
   */
  async function fetchRoomState(huddle, slackClient = client) {
    if (!huddle?.channel_id || !huddle?.thread_root_ts) {
      return null;
    }
    try {
      const reply = await slackClient.conversations.replies({
        channel: huddle.channel_id,
        ts: huddle.thread_root_ts,
        limit: 1,
      });
      return reply?.messages?.[0]?.room || null;
    } catch (error) {
      logger.warn?.(`Could not read huddle state for ${huddle.call_id}: ${error.message}`);
      return null;
    }
  }

  /**
   * Close huddles that ended, using Slack's own end time.
   *
   * `user_huddle_changed` is not a reliable signal that a huddle finished. People
   * leave, Slack drops the event, and the last person out is never announced, so
   * a huddle could sit "active" for hours. The review prompt then landed long
   * after everyone had gone, and the duration ran from the start all the way to
   * whenever the stale sweep finally noticed.
   *
   * So ask Slack instead. Only huddles that have gone quiet are checked, which
   * in practice is a couple of calls a minute rather than one per huddle.
   */
  async function reconcileEndedHuddles() {
    const now = nowEpochSeconds();
    // A huddle with no channel is one the bot cannot prove it is inside, so it is
    // discarded rather than reconciled. Finalising it would put an invented end
    // time on a huddle that was never ours and leave it visible.
    if (store.purgeUnverifiedHuddles(UNVERIFIABLE_QUIET_SECONDS) > 0) {
      logger.info?.('Purged huddles that were never in a channel the bot is in');
    }
    for (const huddle of store.listActiveHuddles()) {
      const lastActivity = store.lastHuddleActivityAt(huddle.call_id) || huddle.started_at;
      if (!huddle.thread_root_ts) {
        // A huddle with a channel but no thread root cannot be ended by a thread
        // message, and there is nowhere to ask for its real end time. Once it has
        // been quiet for a long time, close it at the last moment we saw someone.
        if (now - Math.max(lastActivity, huddle.started_at) >= UNVERIFIABLE_QUIET_SECONDS) {
          const endedAt = Math.max(lastActivity, huddle.started_at + 1);
          if (endedAt > huddle.started_at) {
            await finalizeHuddle(huddle.call_id, endedAt);
          }
        }
        continue;
      }
      if (now - Math.max(lastActivity, huddle.started_at) < RECONCILE_QUIET_SECONDS) {
        continue;
      }
      const room = await fetchRoomState(huddle);
      if (!room) {
        // The thread cannot be read: it was deleted, the channel was archived,
        // or the bot was removed. Such a huddle used to stay "active" for good,
        // asked about every thirty seconds and never answered. After an hour
        // with no sign of anybody it is closed where somebody was last seen.
        if (now - Math.max(lastActivity, huddle.started_at) >= UNVERIFIABLE_QUIET_SECONDS) {
          await finalizeHuddle(huddle.call_id, Math.max(lastActivity, huddle.started_at + 1));
        }
        continue;
      }
      if (!room.date_end) {
        continue;
      }
      // The end time is only ever moved earlier, so a late poll that reads an
      // older date_end still beats the start-plus-twelve-hours placeholder.
      const endedAt = Math.min(Number(room.date_end) || 0, now);
      if (endedAt > huddle.started_at) {
        await finalizeHuddle(huddle.call_id, endedAt);
      }
    }
  }

  let botUserIdPromise = null;

  function getBotUserId() {
    if (!client.auth?.test) {
      return Promise.resolve('');
    }
    botUserIdPromise ??= client.auth
      .test()
      .then((result) => result?.user_id || '')
      .catch((error) => {
        logger.error('Failed to resolve bot user id', error);
        // Not remembered. One failed call at startup used to leave the bot
        // deaf to every mention until it was restarted.
        botUserIdPromise = null;
        return '';
      });
    return botUserIdPromise;
  }

  async function backfillChannelHuddles(channelId, actionClient) {
    const historyClient = actionClient ?? client;
    if (!historyClient.conversations?.history) {
      return;
    }
    try {
      const result = await historyClient.conversations.history({ channel: channelId, limit: 50 });
      for (const message of result?.messages ?? []) {
        if (isHuddleRoomMessage(message)) {
          await handleHuddleThreadMessage({ ...message, channel: message.channel || channelId }, { backfill: true });
        }
      }
    } catch (error) {
      logger.error(`Failed to backfill huddle_thread messages for ${channelId}`, error);
    }
  }

  /**
   * Scan recent history for huddles that began while Asteria was not listening.
   *
   * Nothing announces a huddle that starts during a deploy, so the only trace
   * used to be a presence event that cannot even be filed until it knows the
   * channel, and that placeholder is discarded an hour later. One bounded scan
   * per channel shrinks that blind spot to the length of the restart itself,
   * and only ever fills in huddles that are still running or newly finished.
   */
  async function backfillRunningHuddles() {
    if (!botChannels?.list) {
      return;
    }
    let channelIds = [];
    try {
      channelIds = await botChannels.list({ includeDms: true });
    } catch (error) {
      logger.warn?.('Could not list channels to catch up on running huddles', error);
      return;
    }
    const configured = new Set(
      (store.listTrackedHuddleChannels?.() || []).map((row) => row.channel_id).filter(Boolean),
    );
    const ordered = [
      ...(channelIds ?? []).filter((id) => configured.has(id)),
      ...(channelIds ?? []).filter((id) => !configured.has(id)),
    ];
    for (const channelId of ordered.slice(0, BACKFILL_CHANNEL_LIMIT)) {
      await backfillChannelHuddles(channelId);
      await new Promise((resolve) => {
        setTimeout(resolve, BACKFILL_CHANNEL_SPACING_MS);
      });
    }
  }

  async function handleMemberJoinedChannel({ event, client: eventClient }) {
    if (!event?.channel || !event?.user || event.user !== (await getBotUserId())) {
      return;
    }
    // The lists of channels the bot is in are a few minutes stale by design,
    // and neither includes this one yet. Without dropping them, a huddle
    // already running here was ignored and new ones went untracked until the
    // caches happened to expire.
    membershipCache.ids = null;
    botChannels?.invalidate?.();
    await backfillChannelHuddles(event.channel, eventClient);
  }

  const silentNoticeAt = new Map();

  /**
   * Someone pinged a channel where replies are off. Answering in-channel would be
   * noise, but silence just looks broken, so the person who pinged gets one quiet DM
   * explaining who can turn it back on — at most once an hour each. This is a reply
   * to something they asked, not an unprompted nudge, so it goes out as a `reply`.
   */
  async function explainWhySilent({ channelId, userId, replyClient }) {
    if (!userId || !replyClient?.chat?.postMessage) {
      return;
    }
    const key = `${userId}:${channelId}`;
    if (nowEpochSeconds() - (silentNoticeAt.get(key) || 0) < SILENT_NOTICE_COOLDOWN_SECONDS) {
      return;
    }
    silentNoticeAt.set(key, nowEpochSeconds());
    store.recordTriggerLog({
      userId,
      action: 'silly_request_silent',
      detail: 'replies are off in this channel',
      channelId,
    });
    try {
      await sendDirectMessage(
        replyClient,
        userId,
        `I can't reply in <#${channelId}> right now — huddle replies are turned off there. ${await channelManagerHint(channelId, userId)}`,
        { kind: 'reply', ownerUserId: ownerId, logger },
      );
    } catch (error) {
      logger.error('Failed to explain why the bot is silent', error);
    }
  }

  async function channelManagerHint(channelId, userId) {
    if (ownerId && userId === ownerId) {
      return 'You can turn them back on from the app home.';
    }
    const owners = channelRules(channelId).ownerIds;
    if (owners.length > 0) {
      return `${owners.map((id) => `<@${id}>`).join(' ')} can turn them back on from the app home.`;
    }
    return 'The channel owners or the app owner can turn them back on from the app home.';
  }

  // `@bot stats` (or info / summary / recap) inside a huddle thread.
  const HUDDLE_STATS_TRIGGER = /\b(stats?|info|summary|scores?|leaderboard)\b/i;
  const HUDDLE_GOAL_TRIGGER = /\bgoals?\b/i;

  function buildCondensedHuddleGoal(huddle) {
    const target = huddle?.call_id ? store.getHuddleTarget?.(huddle.call_id) : null;
    const link = baseUrl && huddle?.call_id ? `${baseUrl}/${huddle.call_id}` : '';
    const label = String(target?.label || '').trim();
    const blurb = String(target?.blurb || '').trim();
    if (!label) {
      return { text: '*Huddle goal* · none set\nNo goal has been drawn for this huddle.' };
    }
    const lines = [`*Huddle goal* · ${label}`];
    const details = [blurb, `${TARGET_POINTS} bonus points`].filter(Boolean);
    if (details.length) lines.push(details.join(' · '));
    if (link) lines.push(`<${link}|Open the huddle page>`);
    return { text: lines.join('\n') };
  }

  function buildCondensedHuddleStats(huddle) {
    const live = huddle.status === 'active' && !huddle.ended_at;
    const members = store.listHuddleMembers(huddle.call_id);
    const inNow = members.filter((member) => Number(member.is_in) === 1).length;
    const points = store
      .listHuddleAwards(huddle.call_id)
      .reduce((total, award) => total + (Number(award.points) || 0), 0);
    const duration = live
      ? Math.max(0, nowEpochSeconds() - (Number(huddle.started_at) || 0))
      : Math.max(0, (Number(huddle.ended_at) || 0) - (Number(huddle.started_at) || 0));
    const link = baseUrl && huddle.call_id ? `${baseUrl}/${huddle.call_id}` : '';
    const lines = [
      `*Huddle stats* · ${formatLongDuration(duration)}${live ? ' live' : ''}`,
      `${members.length} ${members.length === 1 ? 'person' : 'people'}${inNow ? `, ${inNow} in now` : ''} · ${
        live ? 'points are scored when it ends' : `${points} point${points === 1 ? '' : 's'} awarded`
      }`,
    ];
    if (link) {
      lines.push(`<${link}|Open the huddle page>`);
    }
    return { text: lines.join('\n') };
  }

  async function addMessageReaction(replyClient, channelId, timestamp, names) {
    if (!replyClient?.reactions?.add || !timestamp) return '';
    for (const name of names) {
      try {
        await replyClient.reactions.add({ channel: channelId, timestamp, name });
        return name;
      } catch (error) {
        if (error?.data?.error === 'already_reacted') return name;
      }
    }
    return '';
  }

  async function removeMessageReaction(replyClient, channelId, timestamp, name) {
    if (!replyClient?.reactions?.remove || !timestamp || !name) return;
    try {
      await replyClient.reactions.remove({ channel: channelId, timestamp, name });
    } catch {
      // The reaction may already be gone.
    }
  }

  async function postEphemeralReply(replyClient, { channelId, userId, threadTs, text }) {
    if (!replyClient?.chat?.postEphemeral) return false;
    const payload = { channel: channelId, user: userId, text };
    try {
      await replyClient.chat.postEphemeral({ ...payload, ...(threadTs ? { thread_ts: threadTs } : {}) });
      return true;
    } catch {
      try {
        await replyClient.chat.postEphemeral(payload);
        return true;
      } catch {
        return false;
      }
    }
  }

  async function buildAiMentionContext({ userId, channelId, huddle }) {
    const now = nowEpochSeconds();
    const topRows = store.listHuddleLeaderboard(5);
    const channelTopRows = channelId ? store.listHuddleLeaderboard(5, [channelId]) : [];
    const nameIds = [
      ...new Set([userId, ...topRows.map((r) => r.user_id), ...channelTopRows.map((r) => r.user_id)].filter(Boolean)),
    ];
    const names = await resolveDisplayNames(client, nameIds).catch(() => ({}));
    const channelRow = store.getHuddleChannel(channelId);
    const tracked = store.listTrackedHuddleChannels().find((row) => row.channel_id === channelId);
    const channelName = channelRow?.name || tracked?.name || '';
    const userEntry = store.getHuddleLeaderboardEntry(userId);
    const userHuddles = store.listUserHuddles ? store.listUserHuddles(userId, { limit: 200 }) : [];
    const totalSeconds = userHuddles.reduce((sum, entry) => sum + (Number(entry.seconds) || 0), 0);
    const channelNameFor = (id) => {
      const row = store.getHuddleChannel(id);
      const trackedRow = store.listTrackedHuddleChannels().find((entry) => entry.channel_id === id);
      return row?.name || trackedRow?.name || 'unknown channel';
    };
    const target = huddle?.call_id ? store.getHuddleTarget?.(huddle.call_id) : null;
    const awards = huddle?.call_id ? store.listHuddleAwards(huddle.call_id) : [];
    const activeHuddles = store
      .listActiveHuddles()
      .slice(0, 8)
      .map((entry) => {
        const startedAt = Number(entry.started_at) || now;
        const targetRow = store.getHuddleTarget?.(entry.call_id);
        return {
          channel: channelNameFor(entry.channel_id),
          minutes: Math.max(0, Math.round((now - startedAt) / 60)),
          people: store.listHuddleMembers(entry.call_id).length,
          target: targetRow?.label || '',
        };
      });
    return {
      bot: 'Asteria',
      workspace: 'Slack',
      user: {
        name: names[userId] || '',
        points: Number(userEntry.points) || 0,
        rank: userEntry.rank || null,
        huddles: userHuddles.length,
        hoursInHuddles: Math.round((totalSeconds / 3600) * 10) / 10,
      },
      channel: channelName
        ? {
            name: channelName,
            top: channelTopRows.map((row, index) => ({
              rank: index + 1,
              name: names[row.user_id] || 'someone',
              points: Number(row.points) || 0,
            })),
          }
        : null,
      leaderboardTop: topRows.map((row, index) => ({
        rank: index + 1,
        name: names[row.user_id] || 'someone',
        points: Number(row.points) || 0,
      })),
      activeHuddles,
      totalHuddles: store.listHuddles().length,
      huddle: huddle
        ? {
            status: huddle.status || 'active',
            channel: channelNameFor(huddle.channel_id),
            minutes: huddle.started_at
              ? Math.max(0, Math.round(((Number(huddle.ended_at) || now) - Number(huddle.started_at)) / 60))
              : 0,
            people: store.listHuddleMembers(huddle.call_id).length,
            pointsAwarded: awards.reduce((sum, award) => sum + (Number(award.points) || 0), 0),
            startedBy: names[huddle.created_by] || '',
            target: target?.label
              ? {
                  label: target.label,
                  blurb: target.blurb || '',
                  winners: Array.isArray(target.winners) ? target.winners.length : 0,
                }
              : null,
          }
        : null,
    };
  }

  async function handleAiMention({ message, channelId, replyClient, huddle, text: mentionText }) {
    if (!aiService || !store.getAiSettings) return false;
    const userId = String(message?.user || '');
    if (!userId || message?.bot_id || message?.subtype) return false;
    const text = String(mentionText ?? '').trim();
    if (!text || HUDDLE_STATS_TRIGGER.test(text) || HUDDLE_GOAL_TRIGGER.test(text)) return false;
    const settings = store.getAiSettings();
    if (!settings?.enabled) return false;
    const allowed = store.isAiAllowed
      ? store.isAiAllowed(userId)
      : settings.accessMode === 'all' || settings.allowedUserIds?.includes(userId);
    if (!allowed) return false;
    const channel = message.channel ?? channelId;
    const timestamp = message.ts || '';
    const threadTs = message.thread_ts || '';
    await addMessageReaction(replyClient, channel, timestamp, ['eyes']);
    try {
      const context = await buildAiMentionContext({ userId, channelId, huddle });
      const reply = await aiService.generateMentionReply({
        text,
        context,
        modelOverride: settings.model,
      });
      if (!reply) throw new Error('empty AI reply');
      await removeMessageReaction(replyClient, channel, timestamp, 'eyes');
      await addMessageReaction(replyClient, channel, timestamp, ['ms-green-tick', 'white_check_mark']);
      await postEphemeralReply(replyClient, { channelId: channel, userId, threadTs, text: reply });
      store.recordTriggerLog({
        userId,
        action: 'ai_mention',
        detail: settings.model,
        channelId,
      });
      return true;
    } catch (error) {
      logger.warn?.('AI mention reply failed', error?.message || error);
      await removeMessageReaction(replyClient, channel, timestamp, 'eyes');
      await addMessageReaction(replyClient, channel, timestamp, [
        'ms-red-cross',
        'ms-red-x',
        'x',
        'heavy_multiplication_x',
      ]);
      await postEphemeralReply(replyClient, {
        channelId: channel,
        userId,
        threadTs,
        text: 'my brain glitched for a second. try asking me again?',
      });
      store.recordTriggerLog({
        userId,
        action: 'ai_mention_failed',
        detail: String(error?.message || error).slice(0, 160),
        channelId,
      });
      return true;
    }
  }

  async function handleHuddleMention({ message, channel, client: eventClient }) {
    // Cheapest test first: this runs for every message the bot can see.
    if (message?.bot_id || typeof message?.text !== 'string' || !message.text.includes('<@')) {
      return;
    }
    const threadTs = message?.thread_ts ?? '';
    const botUserId = await getBotUserId();
    if (!botUserId || !message.text.includes(`<@${botUserId}>`)) {
      return;
    }
    const replyClient = eventClient ?? client;
    const channelId = message.channel ?? channel ?? huddleChannelForThread(threadTs);
    const rules = channelRules(channelId);
    if (rules.banned) {
      return;
    }
    if (!rules.autoReplies) {
      await explainWhySilent({ channelId, userId: message?.user || '', replyClient });
      return;
    }
    if (!mayTriggerInChannel(rules, message?.user || '')) {
      store.recordTriggerLog({
        userId: message?.user || '',
        action: 'silly_request_denied',
        detail: 'not a channel owner',
        channelId,
      });
      // Say no out loud. Silently ignoring someone reads as a broken bot, and
      // this is the one refusal where the person asking did nothing wrong: they
      // just are not a manager. Ephemeral so it reaches them and nobody else.
      const owners = rules.ownerIds || [];
      const who =
        owners.length > 0
          ? `Only ${owners.map((id) => `<@${id}>`).join(' ')} can ask me things in this channel.`
          : 'Only channel managers can ask me things in this channel.';
      await answerActionPrivately(
        replyClient,
        { user: { id: message?.user }, container: { channel_id: channelId }, channel: { id: channelId } },
        `${who} A manager can add you from the app home, or at /huddles on the dashboard.`,
      );
      return;
    }
    const mentionText = stripBotMention(message.text, botUserId);
    // Only the huddle whose thread this is. A mention outside any thread falls
    // back to the active huddle in the same channel, never a stranger's huddle.
    let huddle = store.getHuddleByThreadRoot(threadTs);
    if (!huddle && !threadTs && channelId) {
      huddle = store.listActiveHuddles().find((h) => h.channel_id === channelId) || null;
    }
    store.recordTriggerLog({
      userId: message?.user || '',
      action: 'silly_request',
      detail: threadTs || channelId,
      channelId,
    });
    const postReply = async (textOrBlocks) => {
      const updatePayload = {
        ...(typeof textOrBlocks === 'string' ? { text: textOrBlocks } : textOrBlocks),
      };
      if (huddle?.channel_id && huddle?.thread_root_ts && huddle?.last_reply_ts) {
        try {
          await replyClient.chat.update({
            channel: huddle.channel_id,
            ts: huddle.last_reply_ts,
            ...updatePayload,
          });
          return null;
        } catch {
          // fall back to a fresh reply
        }
      }
      const response = await replyClient.chat.postMessage({
        channel: message.channel ?? channel,
        ...{ ...(threadTs ? { thread_ts: threadTs } : {}) },
        ...updatePayload,
      });
      if (huddle && response?.ts) {
        store.setHuddleLastReplyTs(huddle.call_id, response.ts);
      }
      return response;
    };

    const isStatsRequest = Boolean(mentionText) && HUDDLE_STATS_TRIGGER.test(mentionText);
    const isGoalRequest = Boolean(mentionText) && HUDDLE_GOAL_TRIGGER.test(mentionText);
    if (huddle && isStatsRequest) {
      store.recordTriggerLog({
        userId: message?.user || '',
        action: 'huddle_stats_requested',
        detail: huddle.call_id,
        channelId,
      });
      await postReply(buildCondensedHuddleStats(huddle));
      return;
    }
    if (huddle && isGoalRequest) {
      store.recordTriggerLog({
        userId: message?.user || '',
        action: 'huddle_goal_requested',
        detail: huddle.call_id,
        channelId,
      });
      await postReply(buildCondensedHuddleGoal(huddle));
      return;
    }
    if (isGoalRequest) {
      await postReply({ text: '*Huddle goal* · no active huddle\nThere is no tracked huddle here right now.' });
      return;
    }
    if (
      !isStatsRequest &&
      mentionText &&
      (await handleAiMention({ message, channelId, replyClient, huddle, text: mentionText }))
    ) {
      return;
    }
    if (huddle?.status === 'active') {
      await postReply(buildSillyReply(huddleForUser(huddle, message?.user || '')));
      return;
    }
    if (huddle?.status === 'opted_out') {
      // Only offer the button when clicking it could actually work. Tracking
      // being off or paused for this channel is checked in the handler and always
      // declines, so advertising the button there was a dead end for the user.
      if (!rules.tracking) {
        await postReply({
          text: '👀 hii - i stopped tracking this one.',
          blocks: [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: rules.paused
                  ? '👀 hii - i stopped tracking this one, and tracking is paused in this channel right now :zipper-mouth:'
                  : '👀 hii - i stopped tracking this one, and tracking is turned off in this channel :zipper-mouth:',
              },
            },
          ],
        });
        return;
      }
      await postReply({
        text: '👀 hii - do you want me to track again?',
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: '👀 hii - i stopped tracking this one. do you want me to track again? :pet-freddie:',
            },
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                action_id: TRACK_AGAIN_ACTION_ID,
                text: { type: 'plain_text', text: 'Track again' },
                style: 'primary',
                value: huddle.call_id,
              },
            ],
          },
        ],
      });
      return;
    }
    if (huddle && huddle.status !== 'active') {
      if (!rules.tracking) {
        await postReply({
          text: "that huddle's already over 💀 :freddie-sleeping:",
          blocks: [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: rules.paused
                  ? "that huddle's already over 💀 :freddie-sleeping: - and tracking is paused in this channel right now :zipper-mouth:"
                  : "that huddle's already over 💀 :freddie-sleeping: - and tracking is turned off in this channel, so im staying quiet :zipper-mouth:",
              },
            },
          ],
        });
        return;
      }
      await postReply({
        text: "that huddle's already over - nothing to track 💀 :freddie-sleeping:. @ me again when the next one starts!",
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: "that huddle's already over 💀 :freddie-sleeping: - or is it? press it if it's actually still going:",
            },
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                action_id: TRACK_AGAIN_ACTION_ID,
                text: { type: 'plain_text', text: 'Track again' },
                style: 'primary',
                value: huddle.call_id,
              },
            ],
          },
        ],
      });
      return;
    }
    // Fall back to a plain joke when the pinger is not in a huddle. This used to
    // fall back to *any* active huddle in the workspace, so pinging the bot in an
    // ordinary channel answered "you have been huddling for 4h" about a
    // stranger's huddle somewhere else entirely.
    await postReply(buildSillyReply(huddleForUser(null, message?.user || '')));
  }

  /**
   * The huddle the roasts are allowed to talk about: the call the pinging user is
   * actually in right now, or the huddle whose own thread they replied in (they
   * are most likely in it, we may just have missed their presence event). Never a
   * huddle from another thread or channel.
   */
  function huddleForUser(fallbackHuddle, userId) {
    if (!userId) {
      return null;
    }
    const state = store.getUserHuddleState?.(userId);
    if (state?.is_in && state.call_id) {
      const own = store.getHuddle(state.call_id);
      return own?.status === 'active' ? own : null;
    }
    return fallbackHuddle?.status === 'active' ? fallbackHuddle : null;
  }

  async function isHuddleStillLive(huddle, actionClient) {
    const room = await fetchRoomState(huddle, actionClient);
    return !room?.date_end;
  }

  async function handleTrackAgain({ ack, body, client: actionClient }) {
    if (ack) {
      await ack();
    }
    const callId = body?.actions?.[0]?.value;
    if (!callId) {
      return;
    }
    const userId = body?.user?.id || '';
    // The message the button is attached to, never `thread_ts`: the prompt is
    // itself a reply in the huddle thread, so thread_ts names the parent, which
    // is usually the starter's message. Editing that answered cant_update_message
    // and left the button doing nothing.
    const ts = body?.message?.ts;
    const channelId = body?.container?.channel_id ?? body?.channel?.id;
    const huddle = store.getHuddle(callId);
    const rules = channelRules(huddle?.channel_id || channelId || '');
    if (!mayTriggerInChannel(rules, userId)) {
      store.recordTriggerLog({
        userId,
        action: 'huddle_track_again_denied',
        detail: 'not a channel owner',
        channelId: huddle?.channel_id || channelId || '',
      });
      await declineTrackAgain({
        actionClient,
        channelId,
        ts,
        userId,
        text: 'only the channel owners I was given can ask me to track a huddle here',
      });
      return;
    }
    if (!rules.tracking) {
      store.recordTriggerLog({
        userId,
        action: 'huddle_track_again_denied',
        detail: rules.paused ? 'tracking paused' : 'tracking disabled',
        channelId: huddle?.channel_id || channelId || '',
      });
      await declineTrackAgain({
        actionClient,
        channelId,
        ts,
        userId,
        text: rules.paused
          ? 'tracking is paused in this channel right now, so im staying quiet :zipper-mouth:'
          : 'tracking is turned off in this channel, so im staying quiet :zipper-mouth:',
      });
      return;
    }
    const stillLive = await isHuddleStillLive(huddle, actionClient);
    if (!stillLive) {
      store.recordTriggerLog({
        userId,
        action: 'huddle_track_again_denied',
        detail: callId,
        channelId: huddle?.channel_id || channelId || '',
      });
      await declineTrackAgain({
        actionClient,
        channelId,
        ts,
        userId,
        text: "that huddle's already over 💀 :freddie-sleeping: - nothing to track",
      });
      return;
    }
    const reactivated = store.reactivateHuddle(callId);
    if (!reactivated && store.getHuddle(callId)?.status !== 'active') {
      return;
    }
    if (reactivated) {
      // Nothing was recorded while tracking was off, so everybody known to be
      // inside starts counting from now. The roster sample fills in the rest.
      for (const row of store.listUsersInHuddleSince(callId)) {
        await applyJoin(row.user_id, callId);
      }
    }
    store.recordTriggerLog({
      userId,
      action: 'huddle_track_again',
      detail: callId,
      channelId: huddle?.channel_id || channelId || '',
    });
    if (ts && channelId) {
      try {
        await actionClient.chat.update({
          channel: channelId,
          ts,
          text: `thanks <@${userId}> for clicking me! im tracking again 💚 :freddie-working:`,
          blocks: [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: `thanks <@${userId}> for clicking me! im tracking again 💚 :freddie-working:`,
              },
            },
          ],
        });
      } catch (error) {
        // Slack refuses to edit a message that is too old or that the bot did not
        // post. Swallowing that left the button sitting there doing nothing after
        // a click, which looks exactly like an unresponsive bot.
        logger.error(`Failed to confirm huddle tracking for ${callId}`, error);
        await answerActionPrivately(
          actionClient,
          { user: { id: userId }, container: { channel_id: channelId }, channel: { id: channelId } },
          'Thanks for the click, but I could not update the message. I am tracking this huddle again.',
        );
      }
    }
  }

  async function declineTrackAgain({ actionClient, channelId, ts, text, userId }) {
    if (!ts || !channelId) {
      return;
    }
    try {
      await actionClient.chat.update({
        channel: channelId,
        ts,
        text,
        blocks: [{ type: 'section', text: { type: 'mrkdwn', text } }],
      });
    } catch (error) {
      // The button stays clickable and looks live if the edit is refused, so tell
      // the person who pressed it directly instead.
      logger.error(`Failed to decline huddle re-tracking in ${channelId}`, error);
      await answerActionPrivately(
        actionClient,
        { user: { id: userId }, container: { channel_id: channelId }, channel: { id: channelId } },
        text,
      );
    }
  }

  /**
   * Button presses happen in a channel or DM, so answer with an ephemeral in
   * whichever conversation the press came from. Ephemeral is visible to exactly
   * one person and notifies nobody, which is what a refusal should look like.
   */
  async function answerActionPrivately(actionClient, body, text) {
    const userId = body?.user?.id;
    const channel = body?.container?.channel_id || body?.channel?.id;
    if (!userId || !channel) {
      logger.warn?.('Could not answer a button press privately: no user or channel context');
      return;
    }
    try {
      await actionClient.chat.postEphemeral({ channel, user: userId, text });
    } catch (error) {
      logger.error('Failed to answer a button press privately', error);
    }
  }

  async function handleGenerateReview({ ack, body, client: actionClient }) {
    if (ack) {
      await ack();
    }
    const callId = body?.actions?.[0]?.value;
    if (!callId) {
      return;
    }
    const huddle = store.getHuddle(callId);
    if (!huddle) {
      await answerActionPrivately(actionClient, body, 'Sorry, I could not find that huddle anymore.');
      return;
    }
    // The prompt used to sit in the thread of a huddle that had long finished,
    // because the huddle only closed hours later. If we still have no end time
    // for it, ask Slack before spending an AI review on a call nobody is in.
    if (huddle.status === 'active' && !huddle.ended_at) {
      const stillLive = await isHuddleStillLive(huddle, actionClient);
      if (stillLive) {
        await answerActionPrivately(
          actionClient,
          body,
          'That huddle is still going, so hold off on the review for now.',
        );
        return;
      }
    }
    // Anyone who can see the prompt in the thread may ask for a review, so this
    // is not restricted to channel owners. The one thing that still has to hold
    // is the bot-channel invariant: if we are no longer in that channel, or no
    // longer know whether we are, we stay quiet.
    const reviewChannelId = huddle.channel_id || body?.container?.channel_id || '';
    if (!reviewChannelId || !(await isBotChannel(reviewChannelId))) {
      store.recordTriggerLog({
        userId: body?.user?.id,
        action: 'huddle_review_denied',
        detail: 'channel is not one the bot is in',
        channelId: reviewChannelId,
      });
      await answerActionPrivately(
        actionClient,
        body,
        'I cannot share stats for a huddle in a channel I am not part of',
      );
      return;
    }
    await generateReview({ huddle, recipientUserId: body?.user?.id, actionClient });
    store.recordTriggerLog({
      userId: body?.user?.id,
      action: 'huddle_review_generated',
      detail: callId,
      channelId: huddle.channel_id || body?.container?.channel_id || body?.channel?.id || '',
    });
    const promptTs = body?.message?.ts;
    const promptChannelId = body?.container?.channel_id ?? body?.channel?.id;
    if (promptTs && promptChannelId) {
      try {
        await actionClient.chat.update({
          channel: promptChannelId,
          ts: promptTs,
          text: 'Huddle review posted above ⬆️',
          blocks: [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: 'Huddle review posted 🫡',
              },
            },
          ],
        });
      } catch (error) {
        logger.warn?.(`Could not update huddle review prompt for ${callId}`, error);
      }
    }
  }

  async function generateReview({ huddle, recipientUserId, actionClient }) {
    const members = store.listHuddleMembers(huddle.call_id);
    // The review has to read the same intervals the points did. Without this it
    // fell back to the legacy first-seen/last-seen span, which is the exact
    // overcount the interval maths exists to remove: a 58 second appearance in
    // a 40 minute call was reported as 40 minutes.
    const attendance = store.computeHuddleAttendance(huddle.call_id, {
      startedAt: huddle.started_at,
      endedAt: huddle.ended_at,
    });
    const stats = computeHuddleStats({
      huddle,
      members,
      attendance,
      participantHistory: parseParticipantHistory(huddle),
    });

    if (huddle.channel_id && huddle.thread_root_ts) {
      try {
        stats.messageStats = await resolveHuddleThreadMessageStats({
          client: actionClient,
          channelId: huddle.channel_id,
          threadRootTs: huddle.thread_root_ts,
          startedAt: huddle.started_at,
          endedAt: huddle.ended_at,
          memberIds: members.map((member) => member.user_id),
        });
      } catch (error) {
        logger.error(`Failed to resolve huddle chat stats for ${huddle.call_id}`, error);
        stats.messageStats = null;
      }
    } else {
      stats.messageStats = null;
    }

    const timezone = store.getSettings().timezone || 'UTC';
    // Names, not mentions: a review that pings everyone who was on the call
    // notifies the entire call the moment someone reads it.
    const displayNames = await resolveDisplayNames(client, [
      stats.createdBy,
      ...stats.participants.map((participant) => participant.userId),
      stats.messageStats?.longest?.userId,
      stats.messageStats?.shortest?.userId,
    ]);
    const text = formatHuddleReviewMessage(stats, { timezone, displayNames });

    if (huddle.channel_id && huddle.thread_root_ts) {
      await actionClient.chat.postMessage({
        channel: huddle.channel_id,
        thread_ts: huddle.thread_root_ts,
        text,
      });
      return;
    }
    if (!recipientUserId) {
      return;
    }
    // They asked for this review by pressing the button, so answering them is a
    // reply rather than an unprompted DM.
    store.recordTriggerLog({
      userId: recipientUserId,
      action: 'huddle_review_delivered_dm',
      detail: huddle.call_id,
      channelId: huddle.channel_id || '',
    });
    await sendDirectMessage(actionClient, recipientUserId, text, {
      kind: 'reply',
      ownerUserId: ownerId,
      logger,
    });
  }

  async function handleOptOut({ ack, body, client: actionClient }) {
    if (ack) {
      await ack();
    }
    const callId = body?.actions?.[0]?.value;
    if (!callId) {
      return;
    }
    if (!stopRecordingHuddle(callId)) {
      return;
    }
    store.recordTriggerLog({
      userId: body?.user?.id,
      action: 'huddle_opt_out',
      detail: callId,
      channelId: store.getHuddle(callId)?.channel_id || body?.container?.channel_id || body?.channel?.id || '',
    });
    const ts = body?.message?.ts;
    const channelId = body?.container?.channel_id ?? body?.channel?.id;
    if (ts && channelId) {
      try {
        await actionClient.chat.update({
          channel: channelId,
          ts,
          text: 'Okay — no stats or review for this huddle.',
          blocks: [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: "🔕 Okay — I've stopped tracking this huddle. No stats, and no review prompt when it ends.",
              },
            },
          ],
        });
      } catch (error) {
        logger.warn?.(`Could not update huddle opt-out message for ${callId}`, error);
      }
    }
  }

  app.event('user_huddle_changed', (payload) => {
    void handleUserHuddleChange(payload).catch((error) => {
      logger.error('Handle user_huddle_changed', error);
    });
  });

  app.action(GENERATE_REVIEW_ACTION_ID, (payload) => {
    void handleGenerateReview(payload).catch((error) => {
      logger.error('Generate huddle review', error);
    });
  });

  app.action(OPT_OUT_ACTION_ID, (payload) => {
    void handleOptOut(payload).catch((error) => {
      logger.error('Opt out of huddle tracking', error);
    });
  });

  app.action(TRACK_AGAIN_ACTION_ID, (payload) => {
    void handleTrackAgain(payload).catch((error) => {
      logger.error('Re-enable huddle tracking', error);
    });
  });

  // The golf bit. Someone mentions golf, the inspector, or AIC inside a huddle
  // thread and we answer back with a canned line and a fistful of emoji.
  //
  // The cooldown is on the thread, not on the person: the first trigger arms it
  // for a minute and then anybody who is not a Channel Manager is told why they
  // got nothing. Each of those gets told once, as an ephemeral, so a room full of
  // people saying "golf" gets one quiet line each rather than five. Channel
  // Managers are never blocked, so they can make the joke as often as they like.
  const GOLF_COOLDOWN_SECONDS = 60;
  const golfThreadAt = new Map();
  // Keyed by `thread:user:arm`, valued by the arm that produced it, so pruning
  // can drop rows on the same rule as golfThreadAt.
  const golfNoticeSeen = new Map();
  const GOLF_TRIGGERS = /\b(golf|inspector|aic)\b/i;
  const GOLF_REPLIES = ['i dont play golf', "someone forgot that the inspector doesn't play golf"];
  const GOLF_EMOJI = [':feels-the-aura:', ':pet-brny:', ':peak:', ':golf:', ':freddie-silly:'].join(' ');

  async function replyWithTheGolfBit(replyClient, channelId, message) {
    const reply = GOLF_REPLIES[Math.floor(Math.random() * GOLF_REPLIES.length)];
    const parentTs = message.thread_ts || message.ts;
    try {
      await replyClient.chat.postMessage({
        channel: channelId,
        thread_ts: parentTs,
        text: `${reply} ${GOLF_EMOJI}`,
      });
    } catch (error) {
      logger.warn?.('Could not reply to the golf bit', error);
    }
  }

  // ---------- 67 ----------
  // Jacob says "67" anywhere the bot is in, the bot says it back. Deliberately
  // ignores every channel rule: tracking off, replies off, paused, restricted,
  // owners only. It is one person and one word.
  const sixtySevenAt = new Map();
  const SIXTY_SEVEN_COOLDOWN_SECONDS = 5;
  const SIXTY_SEVEN = /(^|[^0-9])67([^0-9]|$)/;
  const SIXTY_SEVEN_REPLIES = ['6 7', '6 7 🗣️', 'six seven 🗣️', '6 7. no notes.'];

  async function handleSixtySeven({ message, channel, client: eventClient }) {
    if (!ownerId || message?.user !== ownerId || message?.bot_id) {
      return;
    }
    if (message?.subtype) {
      return;
    }
    const text = String(message?.text || '');
    if (!SIXTY_SEVEN.test(text)) {
      return;
    }
    const channelId = message?.channel || channel || '';
    if (!channelId || !(await isBotChannel(channelId)) || channelRules(channelId).banned) {
      return;
    }
    const now = nowEpochSeconds();
    const last = sixtySevenAt.get(channelId) || 0;
    if (now - last < SIXTY_SEVEN_COOLDOWN_SECONDS) {
      return;
    }
    sixtySevenAt.set(channelId, now);
    const reply = SIXTY_SEVEN_REPLIES[Math.floor(Math.random() * SIXTY_SEVEN_REPLIES.length)];
    const replyClient = eventClient ?? client;
    await replyClient.chat.postMessage({
      channel: channelId,
      ...(message?.thread_ts ? { thread_ts: message.thread_ts } : {}),
      text: reply,
    });
    store.recordTriggerLog({
      userId: ownerId,
      action: 'sixty_seven',
      detail: message?.ts || '',
      channelId,
    });
  }

  /**
   * Configurable triggers from the admin panel. A trigger can match words,
   * pick one of its response choices at random, use {{ user.slack }}, and only
   * fire in the scope it allows. Usage is counted per trigger and logged.
   */
  function renderTriggerResponse(template, userId) {
    const mention = `<@${userId}>`;
    return String(template || '')
      .replace(/\{\{\s*user\.slack\s*\}\}/gi, mention)
      .replace(/\{\{\s*user\.mention\s*\}\}/gi, mention)
      .replace(/\{\{\s*user\.id\s*\}\}/gi, String(userId || ''));
  }

  function matchesTrigger(trigger, text) {
    const words = Array.isArray(trigger.trigger_words) ? trigger.trigger_words : [];
    if (!words.length) {
      return false;
    }
    const haystack = String(text || '').toLowerCase();
    return words.some((raw) => {
      const word = String(raw || '')
        .toLowerCase()
        .trim();
      if (!word) {
        return false;
      }
      if (trigger.match_mode === 'exact') {
        return haystack.trim() === word;
      }
      if (trigger.match_mode === 'starts_with') {
        return haystack.trim().startsWith(word);
      }
      return haystack.includes(word);
    });
  }

  async function handleCustomTriggers(payload) {
    const message = payload.message ?? payload.event ?? payload;
    if (!message || message.subtype || message.bot_id || message.user === undefined) {
      return false;
    }
    const channelId = String(message.channel || '');
    if (!channelId) {
      return false;
    }
    const isDm = message.channel_type === 'im' || channelId.startsWith('D');
    if (!isDm && !(await isBotChannel(channelId))) {
      return false;
    }
    const rules = isDm ? { autoReplies: true, banned: false, triggersEnabled: true } : channelRules(channelId);
    if (rules.banned || !rules.autoReplies || !rules.triggersEnabled) {
      return false;
    }
    const triggers = store.listBotTriggers?.() || [];
    if (!triggers.length) {
      return false;
    }
    // Per-channel overrides, so one trigger can be silenced in one channel
    // without touching the others. DMs have no channel row to override.
    const overrides = isDm
      ? new Map()
      : new Map(
          (store.listChannelTriggerOverrides?.(channelId) || []).map((entry) => [entry.triggerId, entry.enabled]),
        );
    const threadTs = message.thread_ts || '';
    const inHuddleThread = Boolean(threadTs && huddleChannelForThread(threadTs));
    const text = String(message.text || '');
    for (const trigger of triggers) {
      if (overrides.has(trigger.id) ? !overrides.get(trigger.id) : !trigger.enabled) {
        continue;
      }
      if (trigger.scope === 'dm' && !isDm) {
        continue;
      }
      if (trigger.scope === 'threads' && !threadTs) {
        continue;
      }
      if (trigger.scope === 'huddle_threads' && !inHuddleThread) {
        continue;
      }
      if (trigger.scope === 'anywhere' && isDm) {
        // Anywhere means channels anywhere; DMs are their own scope.
        continue;
      }
      if (!matchesTrigger(trigger, text)) {
        continue;
      }
      const choices = Array.isArray(trigger.response_choices) ? trigger.response_choices : [];
      if (!choices.length) {
        continue;
      }
      const response = renderTriggerResponse(
        choices[Math.floor(Math.random() * choices.length)],
        String(message.user || ''),
      );
      const replyClient = payload.client ?? client;
      try {
        await replyClient.chat.postMessage({
          channel: channelId,
          ...(threadTs ? { thread_ts: threadTs } : { thread_ts: message.ts }),
          text: response,
        });
        store.recordBotTriggerUse?.(trigger.id);
        store.recordTriggerLog?.({
          userId: String(message.user || ''),
          action: 'bot_trigger',
          detail: `${trigger.name || 'trigger'}:${trigger.id}`,
          channelId: isDm ? '' : channelId,
        });
        return true;
      } catch (error) {
        logger.warn?.(`Could not post response for trigger ${trigger.name || trigger.id}`, error);
        return false;
      }
    }
    return false;
  }

  async function handleGolfBit(payload) {
    const message = payload.message ?? payload.event ?? payload;
    // The event payload does not always carry a client, so fall back to the one
    // the tracker was built with — the same way huddle mentions do it.
    const golfClient = payload.client ?? client;
    // Our own replies contain the trigger words, and so does any other bot.
    // Answering one of those would be an infinite loop with an audience.
    if (message?.subtype || message?.bot_id || message?.user === undefined) {
      return;
    }
    const text = message?.text || '';
    if (!text || !GOLF_TRIGGERS.test(text)) {
      return;
    }
    const parentTs = message.thread_ts || message.ts;
    const channelId = huddleChannelForThread(parentTs);
    if (!channelId) {
      // The bit lives in a huddle thread, not in every channel we happen to be in.
      return;
    }
    const userId = String(message.user || '');
    const rules = channelRules(channelId);
    if (rules.banned) {
      return;
    }
    const isManager = isChannelOwner(rules, userId);
    const now = nowEpochSeconds();
    const lastAt = golfThreadAt.get(parentTs) || 0;
    const cooling = lastAt > 0 && now - lastAt < GOLF_COOLDOWN_SECONDS;

    if (cooling && !isManager) {
      // Keyed by the arm that started the cooldown, not just by person, so the
      // next cooldown cycle tells them again. Keyed by person alone would leave
      // them being ignored in silence the second time round.
      const seenKey = `${parentTs}:${userId}:${lastAt}`;
      if (!golfNoticeSeen.has(seenKey)) {
        golfNoticeSeen.set(seenKey, lastAt);
        try {
          await golfClient.chat.postEphemeral({
            channel: channelId,
            user: userId,
            thread_ts: parentTs,
            text: 'There is a 1 minute cooldown on this, and that applies even when it was accidental.',
          });
        } catch (error) {
          logger.warn?.('Could not send the golf cooldown notice', error);
        }
      }
      return;
    }

    golfThreadAt.set(parentTs, now);
    await replyWithTheGolfBit(golfClient, channelId, message);
  }

  app.message(async (payload) => {
    const message = payload.message ?? payload.event ?? payload;
    // Slack keeps one message per huddle and edits it as people come and go and
    // when the call ends. The first copy arrives as a huddle_thread message (or
    // a thread_broadcast carrying the huddle room); every edit after that
    // arrives as a message_changed wrapper around it.
    const edited = message?.subtype === 'message_changed' ? message.message : null;
    const huddleMessage =
      isHuddleRoomMessage(message) && !edited
        ? message
        : edited && isHuddleRoomMessage(edited)
          ? { ...edited, channel: message.channel || edited.channel, ts: message.ts || edited.ts }
          : null;
    if (huddleMessage) {
      // Awaited so the membership check inside can finish before anything else
      // looks at the huddle.
      try {
        await handleHuddleThreadMessage(huddleMessage);
      } catch (error) {
        logger.error('Handle huddle_thread message', error);
      }
    }
    // HuddleFM posts a recap each time it leaves a huddle, sometimes several
    // times in one call. Read it before the trigger machinery drops bot
    // messages, so every session is stored as it arrives.
    try {
      await handleHuddleFmMessage(message, payload.channel);
    } catch (error) {
      logger.error('Handle HuddleFM recap', error);
    }
    // Configurable triggers run first, so the admin can override a built-in
    // word simply by configuring it. One matched trigger means one reply.
    let customTriggerMatched = false;
    try {
      customTriggerMatched = await handleCustomTriggers(payload);
    } catch (error) {
      logger.error('Handle custom triggers', error);
    }
    if (customTriggerMatched) {
      return;
    }
    // Runs after the huddle bookkeeping: the golf bit needs the thread to be
    // known already, and its failures must never affect any of that.
    try {
      await handleGolfBit(payload);
    } catch (error) {
      logger.error('Handle golf bit', error);
    }
    try {
      await handleSixtySeven({ message, channel: payload.channel, client: payload.client });
    } catch (error) {
      logger.error('Handle 67', error);
    }
    void handleHuddleMention({
      message,
      channel: payload.channel,
      client: payload.client,
    }).catch((error) => {
      logger.error('Handle huddle mention', error);
    });
  });

  app.event('message_changed', async (payload) => {
    const message = payload?.message;
    if (!isHuddleRoomMessage(message) || !message?.room?.id) {
      return;
    }
    try {
      await handleHuddleThreadMessage(message);
    } catch (error) {
      logger.error('Handle huddle_thread close message', error);
    }
  });

  app.event('member_joined_channel', (payload) => {
    void handleMemberJoinedChannel(payload).catch((error) => {
      logger.error('Backfill huddles after joining a channel', error);
    });
  });

  void reconcileActiveRosters().catch((error) => {
    logger.warn?.('Could not catch up the rosters of running huddles', error);
  });
  // Deliberately after the roster catch-up and not awaited, so a slow scan of
  // recent history never holds up the socket.
  if (bootBackfill) {
    void backfillRunningHuddles().catch((error) => {
      logger.warn?.('Could not catch up on huddles that started before startup', error);
    });
  }

  // A pass that is still running when its next tick comes round is left to
  // finish. With enough huddles, or Slack answering slowly, the passes used to
  // stack up and ask the same questions several times over.
  const oneAtATime = (task) => {
    let running = false;
    return async () => {
      if (running) {
        return;
      }
      running = true;
      try {
        await task();
      } finally {
        running = false;
      }
    };
  };
  const sweepTick = oneAtATime(sweepStaleHuddles);
  const sampleTick = oneAtATime(sampleActiveHuddles);
  const reconcileTick = oneAtATime(reconcileEndedHuddles);
  const huddleFmBackfillTick = oneAtATime(syncMissingHuddleFmHistory);

  const sweepTimer = setInterval(() => {
    void sweepTick().catch((error) => {
      logger.error('Sweep stale huddles', error);
    });
    // The golf bit keeps two Maps keyed by thread. An arm older than the
    // cooldown can never be reached again, so its rows are dead weight in a
    // long-lived process; drop them on the same cadence as the stale sweep.
    const golfCutoff = nowEpochSeconds() - GOLF_COOLDOWN_SECONDS;
    for (const [key, at] of golfThreadAt) {
      if (at < golfCutoff) {
        golfThreadAt.delete(key);
      }
    }
    for (const [key, at] of golfNoticeSeen) {
      if (at < golfCutoff) {
        golfNoticeSeen.delete(key);
      }
    }
    for (const [key, at] of sixtySevenAt) {
      if (at < golfCutoff) {
        sixtySevenAt.delete(key);
      }
    }
  }, STALE_SWEEP_INTERVAL_MS);
  sweepTimer.unref?.();

  const sampleTimer = setInterval(() => {
    void sampleTick().catch((error) => {
      logger.error('Sample running huddles', error);
    });
  }, SAMPLE_INTERVAL_MS);
  sampleTimer.unref?.();

  const reconcileTimer = setInterval(() => {
    void reconcileTick().catch((error) => {
      logger.error('Reconcile ended huddles', error);
    });
  }, RECONCILE_INTERVAL_MS);
  reconcileTimer.unref?.();
  // Once at startup, so a restart does not leave yesterday's huddles open.
  void reconcileTick().catch((error) => {
    logger.error('Reconcile ended huddles', error);
  });

  const huddleFmBackfillTimer = setInterval(() => {
    void huddleFmBackfillTick().catch((error) => {
      logger.warn?.('Could not backfill HuddleFM recaps', error);
    });
  }, HUDDLEFM_BACKFILL_INTERVAL_MS);
  huddleFmBackfillTimer.unref?.();
  if (bootBackfill) {
    // Small delay so the socket and huddle catch-up are running first.
    setTimeout(() => {
      void huddleFmBackfillTick().catch((error) => {
        logger.warn?.('Could not backfill HuddleFM recaps', error);
      });
    }, 5_000).unref?.();
  }

  return {
    GENERATE_REVIEW_ACTION_ID,
    OPT_OUT_ACTION_ID,
    TRACK_AGAIN_ACTION_ID,
    reconcileEndedHuddles,
    sampleActiveHuddles,
    syncMissingHuddleFmHistory,
    stop() {
      clearInterval(sweepTimer);
      clearInterval(reconcileTimer);
      clearInterval(sampleTimer);
      clearInterval(huddleFmBackfillTimer);
    },
  };
}

function pickReviewRecipient(huddle, members, ownerId) {
  if (huddle.created_by) {
    return huddle.created_by;
  }
  if (ownerId && members.some((member) => member.user_id === ownerId)) {
    return ownerId;
  }
  const firstJoiner = [...members].sort((a, b) => (a.first_seen_at ?? 0) - (b.first_seen_at ?? 0))[0];
  return firstJoiner?.user_id ?? null;
}
