import { timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DateTime } from 'luxon';
import { createDailyService } from '../daily/service.js';
import { loadRemoteAsset, remoteDatabaseConfigured, remoteDatabaseStats } from '../database/remote-store.js';
import { describeHuddleChannels } from '../huddles/channels.js';
import { awardItems, POINT_RULES } from '../huddles/points.js';
import { TARGETS } from '../huddles/targets.js';
import { createPermissions, isSlackUserId, parseOwnerIds } from '../permissions.js';
import { createChannelMembers } from '../services/channel-members.js';
import { createPeopleDirectory } from '../services/people.js';
import { fetchUserGroups } from '../services/slack.js';
import { buildStatusRss, readStatusEvents } from '../status/status-core.js';
import { contentToMrkdwn } from '../utils/messages.js';
import { getLocalDateKey, isValidTimeZone } from '../utils/time.js';
import { buildHuddleTimeline, renderAdminHuddleDetail, renderAdminHuddlesIndex } from './admin-huddles.js';
import { createDashboardAuth } from './auth.js';
import { createCachetDirectory } from './cachet.js';
import { createFlaronDirectory } from './flaron.js';
import { renderHuddlePage } from './huddle-page.js';
import { buildOrchardStats } from './orchard-stats.js';
import { resolvePermissions } from './permissions.js';
import { buildPluginChannel, buildPluginUser } from './plugin-data.js';
import { isChannelPublic } from './privacy.js';
import { buildPublicData } from './public-data.js';
import { isLegacyHost, legacyRedirectTarget, mainSiteUrl } from './rebrand.js';
import {
  LANDING_NOTICES,
  renderApp,
  renderErrorPage,
  renderLanding,
  renderPublicLeaderboard,
  renderPublicProfile,
} from './site.js';
import { buildDashboardStats } from './stats.js';
import { normalizeTheme, ORBIT_THEMES } from './ui.js';
import { renderWrappedPage } from './wrapped.js';
import { buildWrappedReport, wrappedYear, wrappedYearBounds } from './wrapped-data.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SESSION_COOKIE = 'asteria_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const PLUGIN_CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'cache-control': 'public, max-age=30',
};
const WRAPPED_AUDIO_PATH = path.join(repoRoot, 'assets/audio/wrapped.mp3');
const STATIC_ASSETS = new Map([
  ...[
    'phantom-sans-100',
    'phantom-sans-300',
    'phantom-sans-350',
    'phantom-sans-350-italic',
    'phantom-sans-400',
    'phantom-sans-400-italic',
    'phantom-sans-500',
    'phantom-sans-500-italic',
    'phantom-sans-600',
    'phantom-sans-600-italic',
    'phantom-sans-700',
    'phantom-sans-700-italic',
    'zarathustra-400',
  ].map((name) => [`/assets/fonts/${name}.woff2`, { file: `assets/fonts/${name}.woff2`, type: 'font/woff2' }]),
  ['/assets/allo.woff2', { file: 'assets/fonts/allo.woff2', type: 'font/woff2' }],
  ['/assets/archivo.woff2', { file: 'assets/fonts/archivo-latin.woff2', type: 'font/woff2' }],
  ['/assets/crimson-pro.woff2', { file: 'assets/fonts/crimson-pro.woff2', type: 'font/woff2' }],
  ['/assets/crimson-pro-italic.woff2', { file: 'assets/fonts/crimson-pro-italic.woff2', type: 'font/woff2' }],
  ['/assets/platypi.woff2', { file: 'assets/fonts/platypi.woff2', type: 'font/woff2' }],
  ['/assets/noise.png', { file: 'assets/noise.png', type: 'image/png' }],
  ['/assets/asteria-logo.svg', { file: 'assets/asteria-logo.svg', type: 'image/svg+xml' }],
  ['/assets/asteria-mark.svg', { file: 'assets/asteria-mark.svg', type: 'image/svg+xml' }],
  ['/assets/asteria-avatar.svg', { file: 'assets/asteria-avatar.svg', type: 'image/svg+xml' }],
  ['/assets/asteria-avatar.png', { file: 'assets/asteria-avatar-512.png', type: 'image/png' }],
  ['/assets/catboy-button.mp3', { file: 'assets/catboy-button.mp3', type: 'audio/mpeg' }],
  ['/assets/hackclub.css', { file: 'assets/hackclub.css', type: 'text/css; charset=utf-8' }],
  ['/assets/hackclub.js', { file: 'assets/hackclub.js', type: 'text/javascript; charset=utf-8' }],
]);
const staticAssetCache = new Map();
let wrappedAudioCache = null;
const PAGES = {
  '/dashboard': 'dashboard',
  '/settings': 'settings',
  '/daily': 'daily',
  '/huddles': 'huddles',
  '/channels': 'channels',
  '/feedback': 'feedback',
  '/admin': 'admin',
  '/users': 'users',
  '/messages': 'messages',
  '/opencode': 'opencode',
};
// The Asteria channel the first sign-in prompt asks people to join. Overridable
// by env because a channel id is workspace specific and should not need a code
// change if the community channel moves.
const JOIN_CHANNEL_ID = String(
  process.env.ASTERIA_JOIN_CHANNEL_ID || process.env.ORBIT_JOIN_CHANNEL_ID || 'C0CDBUL6T35',
).trim();
const JOIN_CHANNEL_FALLBACK_NAME =
  String(process.env.ASTERIA_JOIN_CHANNEL_NAME || process.env.ORBIT_JOIN_CHANNEL_NAME || 'orbiting').trim() ||
  'orbiting';
// Long enough to stop a channel being a nuisance for a while without needing a
// separate unpause control.
const PAUSE_SECONDS = 60 * 60 * 12;

function nowEpochSeconds() {
  return Math.floor(Date.now() / 1000);
}

export function createDashboardServer({
  store,
  client,
  botChannels,
  logger = console,
  startedAt = Date.now(),
  // Injectable so tests can drive a huddle page without reaching the network.
  cachet: injectedCachet = null,
  flaron: injectedFlaron = null,
  // (req, res) => Promise. Answers a Todoist webhook delivery, when sync is wired up.
  todoistWebhook = null,
  // Shared with the App Home, so a channel's member list is read once for both.
  channelMembers: injectedChannelMembers = null,
  // Shared with the App Home, so one channel cannot be sent to from both at once.
  daily: injectedDaily = null,
  // Asks new channel managers whether they want to join the backstage channel.
  backstage = null,
  people: injectedPeople = null,
}) {
  let requestCount = 0;
  const eventsFilePath = process.env.ASTERIA_STATUS_FILE || path.join(repoRoot, 'data', 'status-events.json');
  const cachet = injectedCachet || createCachetDirectory({ logger });
  const people = injectedPeople || createPeopleDirectory({ client, store, cachet, logger });
  const flaron = injectedFlaron || createFlaronDirectory({ logger });
  // Flaron will not describe a private channel, so Slack supplies the headcount
  // for those. This has to be the SDK's own method: the equivalent
  // `client.apiCall('conversations.info', …)` answers `unknown_method` on this
  // app, which looks exactly like a channel with no members.
  const channelMembers = injectedChannelMembers || createChannelMembers({ client, logger });
  // /api/stats is polled every few seconds by every open tab, and it used to ask
  // Slack for the same channel's size and privacy on every single poll. That is
  // what got us rate limited (retry-after 10s, then a 34s response and a 502 at
  // the edge). Both answers change slowly, so they are remembered.
  const infoCache = new Map();
  // Two tabs open at once used to trigger two identical builds, each asking
  // Slack the same questions. Share the build that is already running.
  const statsBuilds = new Map();
  // One build is shared by every section endpoint for a few seconds. Writes that
  // change the board clear it, so this is a request coalescer, not a stale page.
  const statsCache = new Map();
  const STATS_TTL_MS = 15_000;
  const STATS_CACHE_MAX = 120;
  const viewerKey = (session) => `${session?.session?.slack_user_id || 'anon'}:${session?.permissions?.role || 'none'}`;
  const publicDataCache = new Map();
  const invalidateStats = () => {
    statsCache.clear();
    publicDataCache.clear();
  };
  async function publicData({ page = 1, pageSize = 10 } = {}) {
    const key = `${Math.max(1, Number(page) || 1)}:${Math.max(1, Number(pageSize) || 10)}`;
    const hit = publicDataCache.get(key);
    if (hit && Date.now() - hit.at < 20_000) {
      return hit.body;
    }
    const body = await buildPublicData({ store, botChannels, cachet, page, pageSize });
    if (publicDataCache.size > 80) {
      publicDataCache.clear();
    }
    publicDataCache.set(key, { at: Date.now(), body });
    return body;
  }

  /**
   * The leaderboard on its own.
   *
   * It needs the database and Cachet profiles, not Flaron, not Slack channel
   * lookups. Building it through the full dashboard payload made the board wait
   * seconds for data it never displays.
   */
  async function buildLeaderboard(session) {
    const channelIds = await botChannels.list();
    const scope = store
      .listTrackedHuddleChannels()
      .filter((channel) => channelIds.includes(channel.channel_id))
      .map((channel) => channel.channel_id);
    // The SQL already drops anyone who opted out of the board.
    const rows = store.listHuddleLeaderboard(25, scope);
    const profiles = cachet && rows.length ? await cachet.list(rows.map((row) => row.user_id)).catch(() => ({})) : {};
    const managers = new Set(store.listHuddleChannels().flatMap((channel) => parseOwnerIds(channel.owner_ids)));
    const dashboardUsers = new Map(
      (typeof store.listDashboardUsers === 'function' ? store.listDashboardUsers() : []).map((row) => [
        row.slack_user_id,
        row,
      ]),
    );
    return rows.map((row, index) => {
      const profile = profiles[row.user_id] || {};
      const userRow = dashboardUsers.get(row.user_id);
      return {
        rank: index + 1,
        key: row.user_id,
        userId: row.user_id,
        points: Number(row.points) || 0,
        displayName: profile.displayName || profile.realName || userRow?.display_name || row.user_id,
        realName: profile.realName || '',
        pronouns: profile.pronouns || '',
        imageUrl: profile.imageUrl || (cachet ? cachet.avatarUrl(row.user_id) : ''),
        profileUrl: cachet ? cachet.profileUrl(row.user_id) : '',
        profilePath: userRow && Number(userRow.profile_public) === 1 && userRow.username ? `/@${userRow.username}` : '',
        channelManager: managers.has(row.user_id),
      };
    });
  }

  async function buildHuddleFmDashboard() {
    const channelIds = await botChannels.list().catch(() => []);
    const scope = store
      .listTrackedHuddleChannels()
      .filter((channel) => channelIds.includes(channel.channel_id))
      .map((channel) => channel.channel_id);
    const data =
      typeof store.listHuddleFmLeaderboards === 'function'
        ? store.listHuddleFmLeaderboards({ channelIds: scope, limit: 25 })
        : {
            totals: {},
            requesters: [],
            artists: [],
            songs: [],
            hosts: [],
            topHuddles: [],
          };
    const dashboardRows = typeof store.listDashboardUsers === 'function' ? store.listDashboardUsers() : [];
    const userById = new Map(dashboardRows.map((row) => [row.slack_user_id, row]));
    const blocked = new Set(
      dashboardRows
        .filter((row) => Number(row.banned) === 1 || Number(row.is_bot) === 1)
        .map((row) => row.slack_user_id),
    );
    const ids = [
      ...new Set([
        ...(data.requesters || []).map((row) => row.userId),
        ...(data.hosts || []).map((row) => row.hostUserId),
      ]),
    ].filter(Boolean);
    const profiles = cachet && ids.length ? await cachet.list(ids).catch(() => ({})) : {};
    const nameFor = (userId) => {
      const profile = profiles[userId] || {};
      return profile.displayName || profile.realName || userById.get(userId)?.display_name || userId;
    };
    const avatarFor = (userId) => profiles[userId]?.imageUrl || (cachet ? cachet.avatarUrl(userId) : '');
    const requesters = (data.requesters || [])
      .filter((row) => row.userId && !blocked.has(row.userId) && store.isLeaderboardOptedIn(row.userId))
      .slice(0, 10)
      .map((row, index) => ({
        rank: index + 1,
        userId: row.userId,
        name: nameFor(row.userId),
        avatarUrl: avatarFor(row.userId),
        songs: Number(row.songs) || 0,
        huddles: Number(row.huddles) || 0,
        artists: Number(row.artists) || 0,
      }));
    const hosts = (data.hosts || [])
      .map((row) => ({
        hostUserId: row.hostUserId,
        name: row.hostUserId ? nameFor(row.hostUserId) : row.hostLabel || 'Unknown host',
        avatarUrl: row.hostUserId ? avatarFor(row.hostUserId) : '',
        sessions: Number(row.sessions) || 0,
        huddles: Number(row.huddles) || 0,
        listeningSeconds: Number(row.listeningSeconds) || 0,
      }))
      .filter((row) => row.sessions > 0)
      .slice(0, 10);
    const names = await resolveChannelNames([
      ...new Set((data.topHuddles || []).map((row) => row.channelId).filter(Boolean)),
    ]);
    const topHuddles = (data.topHuddles || []).map((row) => ({
      ...row,
      channelName: names[row.channelId] || row.channelName || row.channelId || 'Unknown channel',
    }));
    return {
      generatedAt: new Date().toISOString(),
      totals: data.totals || {},
      requesters,
      artists: (data.artists || []).slice(0, 10),
      songs: (data.songs || []).slice(0, 10),
      hosts,
      topHuddles,
    };
  }

  async function statsFor(session) {
    const key = viewerKey(session);
    const hit = statsCache.get(key);
    if (hit && Date.now() - hit.at < STATS_TTL_MS) {
      return hit.body;
    }
    let build = statsBuilds.get(key);
    if (!build) {
      build = buildDashboardStats({
        store,
        botChannels,
        permissions: session?.permissions || { role: null, isOwner: false, isManager: false, managedChannelIds: [] },
        cachet,
        flaron,
        slack,
        startedAt,
        statusEvents: readStatusEvents(eventsFilePath),
        viewerId: session?.session?.slack_user_id || '',
      });
      statsBuilds.set(key, build);
      build.finally(() => statsBuilds.delete(key)).catch(() => {});
    }
    const body = await build;
    if (statsCache.size > STATS_CACHE_MAX) {
      statsCache.clear();
    }
    statsCache.set(key, { at: Date.now(), body });
    return body;
  }

  const INFO_TTL_MS = 10 * 60 * 1000;
  const cachedInfo = async (channelId, compute) => {
    const hit = infoCache.get(channelId);
    if (hit && Date.now() - hit.at < INFO_TTL_MS) {
      return hit.value;
    }
    const value = await compute();
    infoCache.set(channelId, { at: Date.now(), value });
    return value;
  };
  const slack = {
    channelSize: async (channelId) =>
      cachedInfo(`${channelId}:size`, async () => {
        const response = await client.conversations.info({ channel: channelId, include_num_members: true });
        const total = Number(response?.channel?.num_members);
        return Number.isFinite(total) ? total : null;
      }),
    // Same endpoint, different question. `is_private` is tri-state on the way
    // out for the same reason the column is: an unanswered lookup must not be
    // read as "public".
    channelPrivacy: async (channelId) =>
      cachedInfo(`${channelId}:privacy`, async () => {
        const response = await client.conversations.info({ channel: channelId });
        if (!response?.channel || response.channel.is_private == null) {
          return null;
        }
        return response.channel.is_private ? 1 : 0;
      }),
    // Who Slack says is in the call right now. The thread message's room payload
    // is the only live source, and it is what makes "in now" truthful instead of
    // a snapshot from the last time the message was updated.
    roomParticipants: async (channelId, threadRootTs) => {
      if (!channelId || !threadRootTs) {
        return null;
      }
      const response = await client.conversations.replies({
        channel: channelId,
        ts: threadRootTs,
        limit: 1,
        inclusive: true,
      });
      const room = (response?.messages || [])[0]?.room;
      return Array.isArray(room?.participants) ? room.participants : null;
    },
    // Is this signed in person actually in that private channel? Only Slack can
    // answer, and it is the whole gate on seeing a private channel's stats.
    // Cached per viewer/channel because /api/stats is polled every few seconds.
    // The member list is read once per channel and shared by everyone who
    // asks, and nobody is let in on a failed read.
    isMember: (channelId, userId) => channelMembers.has(channelId, userId),
  };
  const auth = createDashboardAuth({
    client,
    store,
    logger,
    hackclubClientId: process.env.HACKCLUB_AUTH_CLIENT_ID || '',
    hackclubClientSecret: process.env.HACKCLUB_AUTH_CLIENT_SECRET || '',
    hackclubBaseUrl: process.env.HACKCLUB_AUTH_BASE_URL || 'https://auth.hackclub.com',
    slackClientId: process.env.SLACK_CLIENT_ID || '',
    slackClientSecret: process.env.SLACK_CLIENT_SECRET || '',
  });
  // One set of permission rules, shared with App Home. Reading a channel's
  // settings is a per channel question, so it is asked here rather than trusted
  // from whatever list happened to be in the session cookie.
  const permissions = createPermissions({ store });
  const daily = injectedDaily || createDailyService({ store, client, permissions, logger });

  /**
   * Display names for a set of channels, merging what we already saved in the
   * database with a Slack lookup. Used everywhere a channel is named so a raw
   * C... id never leaks into a filter, card or timeline.
   */
  async function resolveChannelNames(channelIds = []) {
    const ids = [...new Set((channelIds || []).filter(Boolean).map(String))];
    const out = {};
    if (!ids.length) {
      return out;
    }
    const wanted = new Set(ids);
    for (const row of store.listTrackedHuddleChannels()) {
      if (row?.channel_id && row.name && wanted.has(row.channel_id)) {
        out[row.channel_id] = row.name;
      }
    }
    try {
      if (typeof botChannels?.names === 'function') {
        const fromSlack = await botChannels.names(ids).catch(() => ({}));
        for (const [id, name] of Object.entries(fromSlack || {})) {
          if (name && wanted.has(id)) {
            out[id] = String(name).replace(/^#/, '');
          }
        }
      }
    } catch {
      // Stored names are enough; never fail a page for a Slack lookup.
    }
    return out;
  }

  function getFeatures() {
    if (typeof store.getFeatureFlags === 'function') {
      return store.getFeatureFlags();
    }
    return {
      wrapped: true,
      feedback: true,
      publicProfiles: true,
      joinPrompt: true,
      publicLeaderboard: true,
    };
  }

  /** The channel name for the first-sign-in Join prompt, with a safe fallback. */
  async function joinChannelInfo() {
    if (!JOIN_CHANNEL_ID) {
      return null;
    }
    const info = await cachedInfo(`${JOIN_CHANNEL_ID}:join`, async () => {
      try {
        if (typeof client?.conversations?.info !== 'function') {
          return null;
        }
        const response = await client.conversations.info({ channel: JOIN_CHANNEL_ID });
        const name = String(response?.channel?.name || '').trim();
        return { id: JOIN_CHANNEL_ID, name: name || JOIN_CHANNEL_FALLBACK_NAME };
      } catch {
        return null;
      }
    });
    return info || { id: JOIN_CHANNEL_ID, name: JOIN_CHANNEL_FALLBACK_NAME };
  }

  function joinChannelErrorMessage(code) {
    if (code === 'missing_scope' || code === 'not_allowed_token_type') {
      return 'Slack would not let Asteria add you automatically. Open the channel in Slack and join there.';
    }
    if (code === 'user_is_restricted' || code === 'restricted_action') {
      return 'Your Slack workspace needs an admin to add you to that channel. Open it in Slack and ask to join.';
    }
    if (code === 'channel_not_found') {
      return 'Asteria cannot see that channel right now. Open it in Slack instead.';
    }
    return 'Asteria could not add you to the channel automatically. Open it in Slack and join there.';
  }

  async function inviteToJoinChannel(userId) {
    const channel = await joinChannelInfo();
    if (!channel) {
      return { ok: false, status: 400, error: 'No join channel is configured.', channel: null };
    }
    try {
      if (typeof client?.conversations?.join === 'function') {
        await client.conversations.join({ channel: channel.id });
      }
    } catch {
      // Already in the channel, private, or missing scope. The invite owns the error.
    }
    try {
      if (typeof client?.conversations?.invite !== 'function') {
        throw Object.assign(new Error('invite unavailable'), { data: { error: 'invite_unavailable' } });
      }
      await client.conversations.invite({ channel: channel.id, users: userId });
      return { ok: true, channel };
    } catch (error) {
      const code = String(error?.data?.error || error?.message || '');
      if (code === 'already_in_channel') {
        return { ok: true, channel, already: true };
      }
      logger.warn?.('[dashboard] join channel invite failed', code || error);
      return { ok: false, status: 502, error: joinChannelErrorMessage(code), channel };
    }
  }

  function readSession(req) {
    const cookies = parseCookies(req.headers.cookie || '');
    const token = cookies[SESSION_COOKIE];
    if (!token) {
      return null;
    }
    const session = auth.sessionFromToken(token);
    if (!session) {
      return null;
    }
    const permissions = resolvePermissions({ store, slackUserId: session.slack_user_id });
    return { session, permissions };
  }

  function sendJson(res, statusCode, body, extraHeaders = {}) {
    const payload = JSON.stringify(body);
    res.writeHead(statusCode, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...extraHeaders,
    });
    res.end(payload);
  }

  function sendHtml(res, statusCode, html) {
    res.writeHead(statusCode, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'same-origin',
      'content-security-policy':
        "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' https: data:; font-src 'self'; media-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    });
    res.end(html);
  }

  function redirect(res, location) {
    res.writeHead(302, { location, 'cache-control': 'no-store' });
    res.end();
  }

  function cookieDomain(req) {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase()
      .split(':')[0];
    return host.endsWith('.navaratne.uk') ? '.navaratne.uk' : '';
  }

  function cookieAttrs(req, maxAge) {
    const domain = cookieDomain(req);
    return `Path=/${domain ? `; Domain=${domain}` : ''}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isSecure(req) ? '; Secure' : ''}`;
  }

  function sessionCookie(token, req) {
    return `${SESSION_COOKIE}=${token}; ${cookieAttrs(req, SESSION_MAX_AGE_SECONDS)}`;
  }

  // Anything that changes how the bot behaves is limited to people who already
  // run a channel, or Jacob. Being able to read the dashboard is not the same
  // thing as being allowed to reconfigure it.
  function canManageChannel(session, channelId) {
    if (!session) {
      return false;
    }
    return permissions.mayConfigureChannel(session.session.slack_user_id, channelId);
  }

  function requireManager(res, session) {
    if (!session) {
      sendJson(res, 401, { error: 'Sign in first' });
      return false;
    }
    if (!session.permissions.isManager) {
      sendJson(res, 403, { error: 'You do not manage any channels' });
      return false;
    }
    return true;
  }

  function isAdmin(session) {
    return Boolean(session?.permissions.isAdmin);
  }

  // Anything global: points, people, features, AI, messages. A channel manager
  // runs a channel and nothing more.
  function requireAdmin(res, session) {
    if (!session) {
      sendJson(res, 401, { error: 'Sign in first' });
      return false;
    }
    if (!isAdmin(session)) {
      sendJson(res, 403, { error: 'Admins only' });
      return false;
    }
    return true;
  }

  // Choosing admins is the one thing an admin cannot do.
  function requireOwner(res, session) {
    if (!session) {
      sendJson(res, 401, { error: 'Sign in first' });
      return false;
    }
    if (!session.permissions.isOwner) {
      sendJson(res, 403, { error: 'Owner only' });
      return false;
    }
    return true;
  }

  /**
   * May this signed in person open this huddle's page?
   *
   * Jacob, or somebody who was actually in the huddle. A channel manager is not
   * automatically allowed: owning a channel is not the same as having been on
   * the call, and these pages carry the per person breakdown.
   */
  // Only ever bounce back to a path on this site. An absolute URL here would
  // turn the sign-in link into an open redirect, so anything that is not a
  // plain single-slash path is refused and treated as "nowhere in particular".
  function safeNextRoute(value) {
    const next = String(value || '');
    if (!next || !next.startsWith('/') || next.startsWith('//')) {
      return '';
    }
    // Browsers treat `/\evil.example` in a Location header as protocol relative,
    // and control characters do not belong in a path at all.
    if (next.includes('\\') || /\p{Cc}/u.test(next)) {
      return '';
    }
    return next;
  }

  function canViewHuddle(callId, auth_) {
    if (!auth_) {
      return false;
    }
    if (isAdmin(auth_)) {
      return true;
    }
    const userId = auth_.session.slack_user_id;
    if (!userId) {
      return false;
    }
    return store.isHuddleParticipant(callId, userId);
  }

  // An anonymous request is told to sign in. A signed in request that is not
  // allowed is told 404, so the response does not confirm the huddle exists.
  function huddleNotFoundStatus(auth_) {
    return auth_ ? 404 : 401;
  }

  function renderHuddleNotFound() {
    return renderErrorPage({
      title: 'No such huddle',
      heading: 'No such huddle',
      body: `<p>If this is your huddle, <a href="/login">sign in with Hack Club</a> and try again.</p>
<p class="small muted">Huddle pages are only visible to Asteria's owner and to people who were in the huddle.</p>`,
    });
  }

  /**
   * Assemble everything a huddle page shows.
   *
   * Names come from Cachet, never a Slack mention, so opening this page does not
   * notify anybody who was on the call.
   */
  async function buildHuddlePageView({ store: huddleStore, cachet: cachetDir, flaron: flaronDir, callId }) {
    const huddle = huddleStore.getHuddle(callId);
    const members = huddleStore.listHuddleMembers(callId);
    const awards = huddleStore.listHuddleAwards(callId);
    const awardsByUser = new Map(awards.map((award) => [award.userId, award]));

    // Attendance comes from presence intervals, so a person who left and came
    // back shows the time they actually spent rather than the whole call. The
    // member roster is only a fallback for huddles recorded before intervals.
    const attendance = huddleStore.computeHuddleAttendance(callId, {
      startedAt: huddle.started_at,
      endedAt: huddle.ended_at,
    });
    const attendanceByUser = new Map(attendance.participants.map((entry) => [entry.userId, entry]));

    const membersByUser = new Map(members.map((member) => [member.user_id, member]));
    const participants = [
      ...attendance.participants.map((entry) => ({
        userId: entry.userId,
        // Keep the number. A partial stretch used to render as 0m, which read as
        // "never here" for somebody who was in the call for hours.
        durationSeconds: entry.seconds,
        provableSeconds: entry.seconds,
        partial: entry.partial,
        isIn: Boolean(Number(membersByUser.get(entry.userId)?.is_in)),
        points: awardsByUser.get(entry.userId)?.points ?? 0,
        reasons: awardsByUser.get(entry.userId)?.reasons ?? [],
      })),
      ...members
        .filter((member) => !attendanceByUser.has(member.user_id))
        .map((member) => ({
          userId: member.user_id,
          durationSeconds:
            member.first_seen_at != null && member.last_seen_at != null
              ? Math.max(0, member.last_seen_at - member.first_seen_at)
              : huddle.ended_at && member.first_seen_at
                ? Math.max(0, huddle.ended_at - member.first_seen_at)
                : null,
          provableSeconds: 0,
          partial: true,
          isIn: Boolean(Number(member.is_in)),
          points: awardsByUser.get(member.user_id)?.points ?? 0,
          reasons: awardsByUser.get(member.user_id)?.reasons ?? [],
        })),
    ].sort((a, b) => b.points - a.points || (b.provableSeconds || 0) - (a.provableSeconds || 0));

    // Overlay the live roster so "in now" is not a stale snapshot.
    if (huddle.channel_id && huddle.thread_root_ts && typeof slack.roomParticipants === 'function') {
      const live = await slack.roomParticipants(huddle.channel_id, huddle.thread_root_ts).catch(() => null);
      if (live) {
        const inNow = new Set(live);
        for (const participant of participants) {
          participant.isIn = inNow.has(participant.userId);
        }
      }
    }

    const huddlefm = huddleStore.getHuddleFmForHuddle?.(callId) || null;
    const hfmProfileIds = new Set();
    if (huddlefm) {
      for (const row of huddlefm.requesters || []) {
        if (row.userId) {
          hfmProfileIds.add(row.userId);
        }
      }
      for (const session of huddlefm.sessions || []) {
        if (session.hostUserId) {
          hfmProfileIds.add(session.hostUserId);
        }
        if (session.topRequesterId) {
          hfmProfileIds.add(session.topRequesterId);
        }
      }
      for (const host of huddlefm.hosts || []) {
        if (host.hostUserId) {
          hfmProfileIds.add(host.hostUserId);
        }
      }
    }
    const ids = [...new Set([...participants.map((participant) => participant.userId), ...hfmProfileIds])];
    const [profiles, flaronRecord] = await Promise.all([
      cachetDir.list(ids),
      huddle.channel_id ? flaronDir.fetchChannel(huddle.channel_id).catch(() => null) : Promise.resolve(null),
    ]);
    for (const participant of participants) {
      participant.name = profiles[participant.userId]?.displayName || participant.userId;
      participant.avatarUrl = profiles[participant.userId]?.imageUrl || '';
    }

    const timezone = huddleStore.getSettings().timezone || 'UTC';
    if (huddlefm) {
      const nameFor = (id) => profiles[id]?.displayName || profiles[id]?.realName || id || '';
      const avatarFor = (id) => profiles[id]?.imageUrl || '';
      huddlefm.requesters = (huddlefm.requesters || []).map((row) => ({
        ...row,
        name: nameFor(row.userId),
        avatarUrl: avatarFor(row.userId),
      }));
      huddlefm.hosts = (huddlefm.hosts || []).map((host) => ({
        ...host,
        name: host.hostUserId ? nameFor(host.hostUserId) : host.hostLabel || 'unknown',
        avatarUrl: avatarFor(host.hostUserId),
      }));
      huddlefm.sessions = (huddlefm.sessions || []).map((session) => ({
        ...session,
        hostName: session.hostUserId ? nameFor(session.hostUserId) : session.hostLabel || 'unknown',
        topRequesterName: session.topRequesterId ? nameFor(session.topRequesterId) : '',
        endedLabel: session.endedAt
          ? DateTime.fromSeconds(session.endedAt, { zone: timezone }).toFormat('d LLL, HH:mm')
          : '',
      }));
    }
    const isLive = huddle.status === 'active' && !huddle.ended_at;
    const durationSeconds = huddle.ended_at && huddle.started_at ? Math.max(0, huddle.ended_at - huddle.started_at) : 0;
    const storedChannelName = huddleStore.getHuddleChannel(huddle.channel_id || '')?.name || '';
    const resolvedChannelNames = huddle.channel_id ? await resolveChannelNames([huddle.channel_id]) : {};
    const channelDisplayName =
      flaronRecord?.name || resolvedChannelNames[huddle.channel_id] || huddle.channel_name || storedChannelName || '';

    return {
      huddle,
      participants,
      channel: (() => {
        return {
          name: channelDisplayName,
          isPrivate: huddleStore.getHuddleChannel(huddle.channel_id || '')?.is_private ?? -1,
        };
      })(),
      totalPoints: awards.reduce((sum, award) => sum + award.points, 0),
      startedLabel: huddle.started_at
        ? DateTime.fromSeconds(huddle.started_at, { zone: timezone }).toFormat('d LLL yyyy, HH:mm')
        : 'unknown',
      endedLabel:
        huddle.ended_at && !isLive
          ? DateTime.fromSeconds(huddle.ended_at, { zone: timezone }).toFormat('d LLL yyyy, HH:mm')
          : '',
      durationSeconds: isLive ? Math.max(0, Math.floor(Date.now() / 1000) - (huddle.started_at || 0)) : durationSeconds,
      isLive,
      // Older rows carry the marker as a bare string, newer ones as an item.
      reconstructed: awards.some((award) =>
        award.reasons.some((reason) => reason === 'backfilled' || reason?.label === 'backfilled'),
      ),
      // Some attendance could not be proven, so the page says so rather than
      // presenting a partial record as if it were complete.
      attendancePartial: attendance.partial || participants.every((participant) => participant.partial),
      target: huddleStore.getHuddleTarget?.(callId) || null,
      huddlefm,
      timezone,
    };
  }

  /**
   * Per channel settings for the huddle customisation tab.
   *
   * A manager sees only the channels they run. The owner sees every configured
   * channel plus every channel the bot is in but has no settings row for, so a
   * new channel can be adopted instead of silently never appearing.
   */
  /**
   * Is this channel public, private or unknown (-1) right now?
   *
   * Slack's current answer comes first, from the bot's own channel list. The
   * stored value is only a fallback: a channel that was public when its row
   * was written can have been made private since.
   */
  async function channelPrivacyNow(channelId) {
    const row = store.getHuddleChannel(channelId);
    const live = typeof botChannels.privacy === 'function' ? botChannels.privacy(channelId) : null;
    let known = live === 0 || live === 1 ? live : row ? Number(row.is_private) : -1;
    if (known !== 0 && known !== 1) {
      const answer = await slack.channelPrivacy(channelId).catch(() => null);
      known = answer === 0 || answer === 1 ? answer : -1;
    }
    if (row && known !== -1 && Number(row.is_private) !== known) {
      store.setHuddleChannelPrivacy(channelId, known);
    }
    return known;
  }

  /**
   * May this signed in person see into this channel? Public: yes. Anything
   * else: only the owner, its managers, and the people Slack says are in it.
   */
  async function mayViewChannel(session, channelId) {
    if (isAdmin(session)) {
      return true;
    }
    const managed = session.permissions.managedChannelIds;
    if (Array.isArray(managed) && managed.includes(channelId)) {
      return true;
    }
    if (isChannelPublic(await channelPrivacyNow(channelId))) {
      return true;
    }
    return slack.isMember(channelId, session.session.slack_user_id).catch(() => false);
  }

  /** A channel id out of a request body, or '' when it is not one. */
  function channelIdFrom(body) {
    const value = body?.channelId;
    return typeof value === 'string' && /^[A-Za-z0-9]{1,32}$/.test(value) ? value : '';
  }

  function describeGeneral() {
    const settings = store.getSettings();
    return { bot_display_name: settings.bot_display_name, timezone: settings.timezone };
  }

  /** The Daily update page: the channels to pick from, and everything about one of them. */
  async function describeDailySettings(channelId) {
    const settings = store.getDailySettings(channelId);
    const id = settings.contact_user_id;
    const profile = id ? (await cachet.list([id]).catch(() => ({})))[id] : null;
    return {
      ...readableDailySettings(settings),
      contact_name: profile?.displayName || profile?.realName || store.getDashboardUser?.(id)?.display_name || id,
    };
  }

  async function describeDaily(session, requestedId) {
    const { channels, available } = await describeHuddleChannels({
      store,
      botChannels,
      userId: session.session.slack_user_id,
    });
    const options = [...channels, ...available].map(({ channelId, name }) => ({ id: channelId, name }));
    const has = (id) => options.some((option) => option.id === id);
    const home = store.getSettings().personal_channel_id;
    const channelId = has(requestedId) ? requestedId : has(home) ? home : options[0]?.id || '';
    if (!channelId) {
      return { channels: [], channelId: '' };
    }
    const mayPing = isAdmin(session);
    return {
      channels: options,
      channelId,
      banned: daily.isBanned(channelId),
      settings: await describeDailySettings(channelId),
      draft: readableDraft(store.getDraft(channelId)),
      recentQuestions: store.getRecentDailyQuestionTexts(channelId, 5),
      // Only an admin chooses who gets pinged, so only an admin is sent the list.
      groups: mayPing
        ? (await fetchUserGroups(client)).map((group) => ({
            id: group.id,
            name: group.handle || group.name,
            title: group.name || '',
          }))
        : null,
    };
  }

  async function describeHuddleConfig(session) {
    const { channels, available } = await describeHuddleChannels({
      store,
      botChannels,
      userId: session?.session?.slack_user_id || '',
    });

    const ownerIds = [...new Set(channels.flatMap((c) => c.ownerIds))];
    const profiles = ownerIds.length ? await cachet.list(ownerIds).catch(() => ({})) : {};
    const now = nowEpochSeconds();

    const cards = channels.map((channel) => {
      const pausedUntil = channel.pausedUntil;
      return {
        channelId: channel.channelId,
        name: channel.name || 'Unknown channel',
        enabled: channel.enabled,
        auto_replies: channel.autoReplies,
        restrict_triggers: channel.restrictTriggers,
        triggers_enabled: channel.triggersEnabled,
        condensed_review: channel.condensed,
        visibility: channel.visibility || 'unknown',
        paused: pausedUntil > now,
        pausedUntilLabel:
          pausedUntil > now ? new Date(pausedUntil * 1000).toISOString().slice(0, 16).replace('T', ' ') : 'never',
        bot_banned: Boolean(channel.banned ?? channel.botBanned),
        owners: channel.ownerIds.map((id) => ({
          id,
          name: profiles[id]?.displayName || profiles[id]?.realName || '',
        })),
      };
    });

    return {
      channels: cards,
      available,
      // Kept so an older open tab keeps working through a deploy.
      unconfigured: available,
    };
  }

  /**
   * The admin tab, which is mostly a list of what the integration cannot do.
   */
  async function describeAdmin() {
    const inBot = await botChannels.list();
    const names = await resolveChannelNames(inBot);
    const configured = new Set(store.listHuddleChannels().map((c) => c.channel_id));
    const huddles = store.listHuddles();
    const noChannel = huddles.filter((h) => !h.channel_id);
    const noThread = huddles.filter((h) => h.channel_id && !h.thread_root_ts);

    return {
      permissions: [
        {
          label: 'Read who the bot is in',
          granted: true,
          detail: 'users.conversations, so channel scoping works',
        },
        {
          label: 'Read DM and group DM membership',
          granted: false,
          detail:
            'needs im:read and mpim:read. Without it a huddle held in a DM cannot be verified, so it scores nothing. Channel huddles are unaffected.',
        },
        {
          label: 'Read a huddle roster',
          granted: true,
          detail: 'the roster Slack publishes on the huddle thread; no audio is read or stored',
        },
        {
          label: 'Post and update its own messages',
          granted: true,
          detail: 'needed to turn a button press into a confirmation',
        },
      ],
      orphans: {
        total: noChannel.length + noThread.length,
        noChannel: noChannel.length,
        noThread: noThread.length,
        active: [...noChannel, ...noThread].filter((h) => h.status === 'active').length,
        ended: [...noChannel, ...noThread].filter((h) => h.status !== 'active').length,
      },
      membership: {
        'channels the bot is in': String(inBot.length),
        'with settings here': String([...configured].filter((id) => inBot.includes(id)).length),
        'tracked but unconfigured': String([...configured].filter((id) => !inBot.includes(id)).length),
        names: inBot.map((id) => `#${names[id] || 'unknown channel'}`).join(', ') || 'none',
      },
      recentActivity: store.listTriggerLog(25, inBot).map((row) => ({
        id: row.id,
        at: row.created_at || '',
        userId: row.user_id || '',
        action: row.action || '',
        detail: row.detail || '',
        channelId: row.channel_id || '',
        channelName: row.channel_id ? names[row.channel_id] || '' : '',
      })),
      orchard: await buildOrchardStats({
        startedAt,
        requestCount,
        databaseStats: remoteDatabaseStats,
      }),
    };
  }

  function roleOf(id, { ownerId, adminIds, managers }) {
    if (id === ownerId) return 'owner';
    if (adminIds.includes(id)) return 'admin';
    return managers.has(id) ? 'manager' : 'user';
  }

  /**
   * Everyone with a relationship to Asteria: anyone who has scored points, signed
   * in, manages a channel or is an admin. Cachet is the source of names,
   * pronouns and avatars.
   */
  async function describeUsers() {
    const settings = store.getSettings();
    const ownerId = settings.personal_channel_owner_id;
    const adminIds = store.getAdminIds();
    const managers = new Set(
      store.listHuddleChannels().flatMap((row) => parseOwnerIds(row.owner_ids).filter((id) => id !== ownerId)),
    );
    const seen = new Map(store.listDashboardUsers().map((row) => [row.slack_user_id, row]));
    const rawPoints = new Map(store.listHuddleLeaderboardRaw().map((row) => [row.user_id, Number(row.points) || 0]));
    const ids = new Set([
      ownerId,
      ...adminIds,
      ...managers,
      ...seen.keys(),
      ...[...rawPoints.keys()].filter((id) => rawPoints.get(id) > 0),
    ]);
    const cleanIds = [...ids].filter(Boolean);
    const profiles = cachet && cleanIds.length ? await cachet.list(cleanIds).catch(() => ({})) : {};
    const entryById = new Map(
      store
        .listHuddleLeaderboardAll()
        .map((row, index) => [row.user_id, { rank: index + 1, points: Number(row.points) || 0 }]),
    );
    const users = cleanIds.map((id) => {
      const row = seen.get(id) || {};
      const profile = profiles[id] || {};
      const role = roleOf(id, { ownerId, adminIds, managers });
      const raw = rawPoints.get(id) || 0;
      return {
        id,
        name: profile.displayName || row.display_name || profile.realName || id,
        realName: profile.realName || '',
        pronouns: profile.pronouns || '',
        avatarUrl: profile.imageUrl || (cachet ? cachet.avatarUrl(id) : ''),
        role,
        points: raw,
        rank: entryById.get(id)?.rank || 0,
        optedIn: row.leaderboard_opt_in == null ? true : Number(row.leaderboard_opt_in) === 1,
        theme: normalizeTheme(row.theme),
        joinPromptDone: Number(row.join_prompt_done || 0) === 1,
        lastLoginAt: row.last_login_at || '',
        banned: Number(row.banned || 0) === 1,
        isBot: Number(row.is_bot || 0) === 1,
        username: row.username || '',
        profilePublic: Number(row.profile_public || 0) === 1,
        hasHackclub: Boolean(row.hackclub_id),
        slackUsername: row.slack_username || '',
      };
    });
    const order = { owner: 0, admin: 1, manager: 2, user: 3 };
    users.sort(
      (a, b) => b.points - a.points || order[a.role] - order[b.role] || String(a.name).localeCompare(String(b.name)),
    );
    return {
      users,
      counts: {
        owner: users.filter((u) => u.role === 'owner').length,
        admin: users.filter((u) => u.role === 'admin').length,
        manager: users.filter((u) => u.role === 'manager').length,
        user: users.filter((u) => u.role === 'user').length,
        total: users.length,
        banned: users.filter((u) => u.banned).length,
        bots: users.filter((u) => u.isBot).length,
        scored: users.filter((u) => u.points > 0).length,
      },
    };
  }

  async function describeUserDetail(userId) {
    const id = String(userId || '')
      .trim()
      .toUpperCase();
    if (!isSlackUserId(id)) {
      return null;
    }
    const settings = store.getSettings();
    const ownerId = settings.personal_channel_owner_id;
    const adminIds = store.getAdminIds();
    const managers = new Set(
      store
        .listHuddleChannels()
        .flatMap((row) => parseOwnerIds(row.owner_ids).filter((managerId) => managerId !== ownerId)),
    );
    const row = store.getDashboardUser(id) || {};
    const profile = cachet ? await cachet.fetchProfile(id).catch(() => null) : null;
    const entry = store.getHuddleLeaderboardEntry(id);
    const huddles = store.listUserHuddles(id, { limit: 50 });
    const channelNames = await resolveChannelNames(huddles.map((huddle) => huddle.channelId).filter(Boolean));
    for (const huddle of huddles) {
      huddle.channelName = huddle.channelName || channelNames[huddle.channelId] || 'Unknown channel';
    }
    const manualPoints = typeof store.listManualPoints === 'function' ? store.listManualPoints(id, { limit: 25 }) : [];
    const byChannel = new Map();
    let totalSeconds = 0;
    for (const huddle of huddles) {
      totalSeconds += huddle.seconds || 0;
      const key = huddle.channelId || 'unknown';
      const bucket = byChannel.get(key) || {
        channelId: huddle.channelId || '',
        channelName: huddle.channelName || 'Unknown channel',
        huddles: 0,
        points: 0,
        seconds: 0,
      };
      bucket.huddles += 1;
      bucket.points += huddle.points || 0;
      bucket.seconds += huddle.seconds || 0;
      byChannel.set(key, bucket);
    }
    const role = roleOf(id, { ownerId, adminIds, managers });
    return {
      id,
      name: profile?.displayName || row.display_name || profile?.realName || id,
      realName: profile?.realName || '',
      pronouns: profile?.pronouns || '',
      avatarUrl: profile?.imageUrl || (cachet ? cachet.avatarUrl(id) : ''),
      role,
      points: entry.points,
      rank: entry.rank,
      ranked: entry.ranked,
      banned: Number(row.banned || 0) === 1,
      isBot: Number(row.is_bot || 0) === 1,
      optedIn: row.leaderboard_opt_in == null ? true : Number(row.leaderboard_opt_in) === 1,
      theme: normalizeTheme(row.theme),
      username: row.username || '',
      profilePublic: Number(row.profile_public || 0) === 1,
      hackclubId: row.hackclub_id || '',
      email: row.email || '',
      slackUsername: row.slack_username || '',
      lastLoginAt: row.last_login_at || '',
      createdAt: row.created_at || '',
      totalSeconds,
      huddleCount: huddles.length,
      channels: [...byChannel.values()].sort((a, b) => b.points - a.points || b.huddles - a.huddles),
      recentHuddles: huddles.slice(0, 12),
      manualPoints,
      managedChannels: store
        .listHuddleChannels()
        .filter((channel) => parseOwnerIds(channel.owner_ids).includes(id))
        .map((channel) => ({
          id: channel.channel_id,
          name: channel.name || 'Unknown channel',
        })),
    };
  }

  /**
   * A body has to say it is JSON. A page on another origin can post text/plain
   * with a cookie attached and no questions asked, but it cannot send
   * application/json without the browser asking this server first, and this
   * server never says yes. `anyType` is for the one caller that is a script
   * with a token and not a browser with a cookie.
   */
  async function readJsonBody(req, limitBytes = 4096, { anyType = false } = {}) {
    if (!anyType && !/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) {
      const length = Number(req.headers['content-length']);
      if (length !== 0) {
        req.resume();
        throw badRequest('Send the body as application/json');
      }
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limitBytes) {
        throw badRequest('Request body too large');
      }
      chunks.push(chunk);
    }
    if (chunks.length === 0) {
      return {};
    }
    let parsed;
    try {
      parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      throw badRequest('Body must be JSON');
    }
    // Every route reads fields off the body. `null`, a number or a list would
    // throw on the first one and come back as a 500.
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw badRequest('Body must be a JSON object');
    }
    return parsed;
  }

  const server = http.createServer((req, res) => {
    if (isSecure(req)) {
      res.setHeader('strict-transport-security', 'max-age=15552000');
    }
    handle(req, res).catch((error) => {
      // A malformed request is the caller's problem, not ours. It used to fall
      // through to the generic handler and answer 500 "Something broke on our
      // side", which hid the real cause from whoever sent it.
      if (error?.status === 400) {
        if (!res.headersSent) {
          sendJson(res, 400, { error: error.message });
        } else {
          res.end();
        }
        return;
      }
      logger.error?.('[dashboard] request failed', error);
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Something broke on our side.' });
      } else {
        res.end();
      }
    });
  });

  // A request that trickles in is cut off well before Node's five minute
  // default, so a handful of slow connections cannot hold sockets open.
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;

  async function handle(req, res) {
    requestCount += 1;
    let url;
    try {
      url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    } catch {
      // A Host header that is not a host. Not worth a stack trace in the log.
      sendJson(res, 400, { error: 'Bad request' });
      return;
    }
    const route = url.pathname.replace(/\/+$/, '') || '/';
    const method = req.method || 'GET';

    // Todoist delivers here. It carries its own signature and no cookie, so it
    // is answered before anything that looks at a session.
    if (route === '/webhooks/todoist' && method === 'POST') {
      if (!todoistWebhook) {
        sendJson(res, 404, { error: 'Not found' });
        return;
      }
      await todoistWebhook(req, res);
      return;
    }

    // A browser says when a request was started by another site. Nothing on
    // another site has any business changing things here, and the cookie being
    // SameSite=Lax is not a reason to leave that to one line of defence.
    // Scripts and webhooks do not send the header and are unaffected.
    //
    // "same-site" is refused too. That is any other subdomain of the same
    // registrable domain, and on a shared host those belong to other people.
    const fetchSite = String(req.headers['sec-fetch-site'] || '');
    if (method !== 'GET' && method !== 'HEAD' && fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
      sendJson(res, 403, { error: 'Cross-site requests are not accepted' });
      return;
    }

    if (route === '/health' || route === '/healthz') {
      const events = readStatusEvents(eventsFilePath);
      const lastEvent = events.at(-1) ?? null;
      sendJson(res, 200, {
        ok: true,
        status: lastEvent?.state ?? 'unknown',
        lastEvent,
        uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
        startedAt: new Date(startedAt).toISOString(),
      });
      return;
    }

    if (route === '/rss.xml' || route === '/rss') {
      const events = readStatusEvents(eventsFilePath);
      res.writeHead(200, { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'no-store' });
      res.end(buildStatusRss({ events, siteUrl: auth.publicUrl(req) }));
      return;
    }

    // orbit.navaratne.uk redirects to asteria.navaratne.uk, keeping the path
    // and query. Auth callbacks stay reachable on the legacy host so a sign in
    // that started there can finish and land on the new domain.
    if ((method === 'GET' || method === 'HEAD') && isLegacyHost(req.headers.host) && !route.startsWith('/auth/')) {
      res.writeHead(301, {
        location: legacyRedirectTarget({ path: url.pathname, search: url.search }),
        'cache-control': 'no-store',
      });
      res.end();
      return;
    }

    if (route === '/login') {
      if (!auth.hackclubAuthConfigured && !auth.slackAuthConfigured) {
        // Sign in is not configured yet. Say so on the landing page rather than
        // bouncing to a page with no explanation.
        redirect(res, '/?notice=hackclub-auth');
        return;
      }
      const state = auth.randomState();
      const nonce = auth.randomState();
      const loginCookieAttrs = cookieAttrs(req, 600);
      const next = safeNextRoute(url.searchParams.get('next'));
      res.writeHead(302, {
        location: auth.hackclubAuthConfigured
          ? auth.hackclubAuthorizeUrl(req, state, nonce)
          : auth.slackAuthorizeUrl(req, state, nonce),
        'set-cookie': [
          `asteria_oauth_state=${state}; ${loginCookieAttrs}`,
          `asteria_oauth_nonce=${nonce}; ${loginCookieAttrs}`,
          `${next ? `asteria_oauth_next=${encodeURIComponent(next)}; ${loginCookieAttrs}` : ''}`,
        ].filter(Boolean),
        'cache-control': 'no-store',
      });
      res.end();
      return;
    }

    if (route === '/auth/hackclub/callback') {
      const state = url.searchParams.get('state') || '';
      const cookies = parseCookies(req.headers.cookie || '');
      const expected = cookies.asteria_oauth_state;
      const expectedNonce = cookies.asteria_oauth_nonce || '';
      if (!expected || !expectedNonce || state !== expected) {
        sendHtml(res, 400, renderLanding({ signedIn: Boolean(readSession(req)), notice: LANDING_NOTICES.expired }));
        return;
      }
      try {
        const profile = await auth.exchangeHackclubCode(req, url.searchParams.get('code') || '', expectedNonce);
        const permissions = resolvePermissions({ store, slackUserId: profile.slackUserId });
        const token = auth.completeLogin({
          slackUserId: profile.slackUserId,
          displayName: profile.displayName || '',
          hackclubId: profile.hackclubId || '',
          email: profile.email || '',
          slackUsername: profile.slackUsername || '',
          permissions,
        });
        const nextPath = safeNextRoute(decodeURIComponent(cookies.asteria_oauth_next || '')) || '/dashboard';
        const location = isLegacyHost(req.headers.host) ? `${mainSiteUrl()}${nextPath}` : nextPath;
        const clearBase = `Path=/${cookieDomain(req) ? `; Domain=${cookieDomain(req)}` : ''}; Max-Age=0`;
        res.writeHead(302, {
          location,
          'set-cookie': [
            sessionCookie(token, req),
            `asteria_oauth_state=; ${clearBase}`,
            `asteria_oauth_nonce=; ${clearBase}`,
            `asteria_oauth_next=; ${clearBase}`,
          ],
          'cache-control': 'no-store',
        });
        res.end();
      } catch (error) {
        logger.warn?.('[dashboard] Hack Club Auth sign-in failed', error.message);
        const code =
          error?.status === 403 ? 'banned' : /Slack/i.test(error.message || '') ? 'hackclub-slack' : 'hackclub';
        redirect(res, `/?error=${code}`);
      }
      return;
    }

    if (route === '/auth/slack/callback') {
      const state = url.searchParams.get('state') || '';
      const cookies = parseCookies(req.headers.cookie || '');
      const expected = cookies.asteria_oauth_state;
      const expectedNonce = cookies.asteria_oauth_nonce || '';
      if (!expected || !expectedNonce || state !== expected) {
        sendHtml(res, 400, renderLanding({ signedIn: Boolean(readSession(req)), notice: LANDING_NOTICES.expired }));
        return;
      }
      try {
        const teamId = typeof botChannels.team === 'function' ? await botChannels.team().catch(() => '') : '';
        const slackUser = await auth.exchangeSlackCode(req, url.searchParams.get('code') || '', expectedNonce, teamId);
        const permissions = resolvePermissions({ store, slackUserId: slackUser.id });
        const token = auth.completeLogin({
          slackUserId: slackUser.id,
          displayName: slackUser.profile?.display_name || '',
          permissions,
        });
        const nextPath = safeNextRoute(safeDecode(cookies.asteria_oauth_next || '')) || '/dashboard';
        const location = isLegacyHost(req.headers.host) ? `${mainSiteUrl()}${nextPath}` : nextPath;
        const clearBase = `Path=/${cookieDomain(req) ? `; Domain=${cookieDomain(req)}` : ''}; Max-Age=0`;
        res.writeHead(302, {
          location,
          'set-cookie': [
            sessionCookie(token, req),
            `asteria_oauth_state=; ${clearBase}`,
            `asteria_oauth_nonce=; ${clearBase}`,
            `asteria_oauth_next=; ${clearBase}`,
          ],
          'cache-control': 'no-store',
        });
        res.end();
      } catch (error) {
        logger.warn?.('[dashboard] Slack sign-in failed', error.message);
        redirect(res, '/?error=slack');
      }
      return;
    }

    if (route === '/auth/magic') {
      // The link works exactly once, so only a person opening it may use it up.
      // Slack fetches links to build previews, and a HEAD probe is not a visit.
      if (method !== 'GET' || /Slackbot|Slack-ImgProxy/i.test(String(req.headers['user-agent'] || ''))) {
        res.writeHead(204, { 'cache-control': 'no-store' });
        res.end();
        return;
      }
      const result = auth.consumeMagicLink(url.searchParams.get('token') || '');
      if (!result.ok) {
        res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
        res.end(result.error);
        return;
      }
      const permissions = resolvePermissions({ store, slackUserId: result.slackUserId });
      let token;
      try {
        token = auth.completeLogin({
          slackUserId: result.slackUserId,
          displayName: store.getDashboardUser?.(result.slackUserId)?.display_name || '',
          permissions,
        });
      } catch (error) {
        if (error?.status === 403) {
          redirect(res, '/?error=banned');
          return;
        }
        throw error;
      }
      // Straight into the dashboard with the session already set, which is the
      // whole point of a link: nothing to copy, nothing to type.
      res.writeHead(302, {
        location: '/dashboard',
        'set-cookie': [sessionCookie(token, req)],
        'cache-control': 'no-store',
      });
      res.end();
      return;
    }

    if (route === '/logout' && method === 'POST') {
      const cookies = parseCookies(req.headers.cookie || '');
      if (cookies[SESSION_COOKIE]) {
        store.deleteDashboardSession(cookies[SESSION_COOKIE]);
        // Whatever was built for this viewer goes with the session.
        invalidateStats();
      }
      res.writeHead(302, {
        location: '/',
        'set-cookie': `${SESSION_COOKIE}=; ${cookieAttrs(req, 0)}`,
        'cache-control': 'no-store',
      });
      res.end();
      return;
    }

    const auth_ = readSession(req);

    // OpenCode reports its daily spend here from the OpenCode plugin. The token
    // is generated for the server and pasted into the plugin, so this route
    // does not use a user session. Snapshots are idempotent.
    if (route === '/api/opencode/usage' && method === 'POST') {
      const expected = String(process.env.OPENCODE_USAGE_TOKEN || '');
      const header = String(req.headers.authorization || '');
      const supplied = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      // Compared as bytes. Two strings of the same length are not always the
      // same number of bytes, and timingSafeEqual throws when they differ.
      const expectedBytes = Buffer.from(expected);
      const suppliedBytes = Buffer.from(supplied);
      const matches =
        expectedBytes.length > 0 &&
        suppliedBytes.length === expectedBytes.length &&
        timingSafeEqual(expectedBytes, suppliedBytes);
      if (!matches) {
        sendJson(res, 401, { error: 'Bad OpenCode usage token' });
        return;
      }
      const body = await readJsonBody(req, 32768, { anyType: true });
      const requestedDay = String(body?.day || '');
      const settings = store.getSettings();
      const day = /^\d{4}-\d{2}-\d{2}$/.test(requestedDay)
        ? requestedDay
        : getLocalDateKey(new Date(), settings.timezone || 'UTC');
      const cost = Number(body?.cost);
      if (!Number.isFinite(cost) || cost < 0 || cost > 1_000_000) {
        sendJson(res, 400, { error: 'cost must be a finite non-negative number' });
        return;
      }
      const result = store.recordOpencodeUsage({
        day,
        costUsd: cost,
        tokens: body?.tokens && typeof body.tokens === 'object' ? body.tokens : {},
        sessions: Number(body?.sessions) || 0,
        models: Array.isArray(body?.models) ? body.models : [],
        atIso: typeof body?.at === 'string' && body.at ? body.at : '',
      });
      sendJson(res, 200, {
        ok: true,
        day: result.day,
        total: result.costUsd,
        delta: result.delta,
      });
      return;
    }

    // Public read-only endpoints for the Slick (Slack client mod) plugin.
    // No session is needed; both responses are aggregate/public-channel only.
    if (route.startsWith('/api/plugin/') && method === 'OPTIONS') {
      res.writeHead(204, PLUGIN_CORS_HEADERS);
      res.end();
      return;
    }
    const pluginUserMatch = /^\/api\/plugin\/user\/([UW][A-Z0-9]{1,32})$/.exec(route);
    if (pluginUserMatch && method === 'GET') {
      const data = await buildPluginUser({
        store,
        botChannels,
        cachet,
        userId: pluginUserMatch[1],
      });
      sendJson(res, 200, data, PLUGIN_CORS_HEADERS);
      return;
    }
    const pluginChannelMatch = /^\/api\/plugin\/channel\/([A-Z0-9]{1,32})$/.exec(route);
    if (pluginChannelMatch && method === 'GET') {
      const data = await buildPluginChannel({
        store,
        botChannels,
        cachet,
        channelId: pluginChannelMatch[1],
      });
      sendJson(res, 200, data, PLUGIN_CORS_HEADERS);
      return;
    }

    // The public side: aggregate numbers and a leaderboard for public channels
    // only, with opted-out people excluded and no private channel or member
    // detail in the payload. No session is needed.
    if (route === '/api/public' && method === 'GET') {
      const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const pageSize = Math.max(1, Math.min(50, Number.parseInt(url.searchParams.get('limit') || '10', 10) || 10));
      const data = await publicData({ page, pageSize });
      if (getFeatures().publicLeaderboard === false) {
        sendJson(
          res,
          200,
          { ...data, leaderboard: [], pagination: { page: 1, pageSize, totalPages: 1, totalPeople: 0 } },
          { 'cache-control': 'public, max-age=20' },
        );
        return;
      }
      sendJson(res, 200, data, { 'cache-control': 'public, max-age=20' });
      return;
    }

    if (route === '/api/stats' && method === 'GET') {
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in with Slack to see the dashboard.' });
        return;
      }
      const stats = await statsFor(auth_);
      sendJson(res, 200, {
        ...stats,
        viewer: {
          ...stats.viewer,
          signedIn: true,
          userId: auth_.session.slack_user_id,
          leaderboardOptIn: store.isLeaderboardOptedIn(auth_.session.slack_user_id),
        },
      });
      return;
    }

    // The dashboard shell renders immediately and asks for these separately, so
    // one slow section never holds up the rest of the page.
    if (route === '/api/overview' && method === 'GET') {
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in with Slack to see the dashboard.' });
        return;
      }
      const channelIds = await botChannels.list();
      const overview = store.huddleOverview(channelIds);
      const events = readStatusEvents(eventsFilePath);
      sendJson(res, 200, {
        generatedAt: new Date().toISOString(),
        ...overview,
        logs: isAdmin(auth_) ? store.listTriggerLog(20, channelIds) : [],
        uptime: {
          startedAt: new Date(startedAt).toISOString(),
          seconds: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
          state: events.at(-1)?.state || 'unknown',
        },
        viewer: {
          role: auth_.permissions.role,
          isOwner: auth_.permissions.isOwner,
          isAdmin: auth_.permissions.isAdmin,
          isManager: auth_.permissions.isManager,
          signedIn: true,
          userId: auth_.session.slack_user_id,
        },
      });
      return;
    }

    if (route === '/api/leaderboard' && method === 'GET') {
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in with Slack to see the board.' });
        return;
      }
      const rows = await buildLeaderboard(auth_);
      sendJson(res, 200, {
        generatedAt: new Date().toISOString(),
        rows,
        viewer: {
          role: auth_.permissions.role,
          isOwner: auth_.permissions.isOwner,
          isAdmin: auth_.permissions.isAdmin,
          isManager: auth_.permissions.isManager,
          signedIn: true,
          userId: auth_.session.slack_user_id,
          leaderboardOptIn: store.isLeaderboardOptedIn(auth_.session.slack_user_id),
        },
      });
      return;
    }

    if (route === '/api/huddlefm' && method === 'GET') {
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in to see HuddleFM stats.' });
        return;
      }
      sendJson(res, 200, await buildHuddleFmDashboard());
      return;
    }

    if (route === '/api/channels' && method === 'GET') {
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in with Slack to see the channels.' });
        return;
      }
      const stats = await statsFor(auth_);
      sendJson(res, 200, { generatedAt: stats.generatedAt, channels: stats.channels });
      return;
    }

    if (route === '/api/huddles' && method === 'GET') {
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in with Slack to see the huddles.' });
        return;
      }
      const channelIds = await botChannels.list();
      // A private channel's huddles are only for its members, its manager and
      // the owner. Public channels are workspace-wide.
      const seesAll = isAdmin(auth_);
      const managed = new Set(
        Array.isArray(auth_.permissions.managedChannelIds) ? auth_.permissions.managedChannelIds : [],
      );
      // A channel is public only when Slack has said so. One the bot was added
      // to but nobody has configured has no row at all, and "no row" used to be
      // read as public: every signed in person could list a private channel's
      // huddles, titles and headcounts. Unknown is asked once, then remembered.
      const visibility = await Promise.all(
        channelIds.map((id) => (seesAll || managed.has(id) ? true : mayViewChannel(auth_, id))),
      );
      const visibleChannelIds = channelIds.filter((_, index) => visibility[index]);
      const limit = Math.max(1, Math.min(100, Math.floor(Number(url.searchParams.get('limit'))) || 40));
      const rawOffset = Number(url.searchParams.get('offset'));
      const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
      const sort = String(url.searchParams.get('sort') || 'recent');
      const channelId = String(url.searchParams.get('channel') || '');
      const { huddles, total } = store.listHuddleSummaries({
        limit,
        offset,
        channelId,
        channelIds: visibleChannelIds,
        sort,
      });
      const names = await resolveChannelNames(visibleChannelIds);
      const now = Math.floor(Date.now() / 1000);
      const scoped = huddles.filter((huddle) => visibleChannelIds.includes(huddle.channelId));
      // Build the filter from every channel that has huddles, not just the ones
      // that happen to be on this page of results.
      const allChannelIds = store
        .listHuddleChannelIds({ channelIds: visibleChannelIds })
        .filter((id) => visibleChannelIds.includes(id));
      const allNames = await resolveChannelNames(allChannelIds);
      const channels = allChannelIds.map((id) => ({
        id,
        name: allNames[id] || names[id] || 'Unknown channel',
      }));
      sendJson(res, 200, {
        total,
        channels,
        huddles: scoped.map((huddle) => ({
          ...huddle,
          channelName: names[huddle.channelId] || allNames[huddle.channelId] || huddle.channelName || 'Unknown channel',
          durationSeconds: huddle.endedAt
            ? Math.max(0, huddle.endedAt - huddle.startedAt)
            : Math.max(0, now - huddle.startedAt),
          isLive: huddle.status === 'active' && !huddle.endedAt,
          url: `/${huddle.callId}`,
        })),
      });
      return;
    }

    if (route === '/api/me/points' && method === 'GET') {
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in first.' });
        return;
      }
      const totals = new Map();
      for (const reasons of store.listUserAwardReasons(auth_.session.slack_user_id)) {
        for (const item of awardItems(reasons)) {
          const entry = totals.get(item.kind) ?? { kind: item.kind, points: 0, count: 0 };
          entry.points += item.points;
          entry.count += 1;
          totals.set(item.kind, entry);
        }
      }
      const items = [...totals.values()]
        .filter((entry) => entry.points !== 0)
        .sort((a, b) => b.points - a.points)
        .map((entry) => ({
          ...entry,
          label: POINT_RULES.find((rule) => rule.kind === entry.kind)?.label || 'Something else',
        }));
      sendJson(res, 200, {
        total: items.reduce((sum, entry) => sum + entry.points, 0),
        items,
        rules: POINT_RULES,
      });
      return;
    }

    if (route === '/api/feedback') {
      if (getFeatures().feedback === false) {
        sendJson(res, 404, { error: 'Feedback is turned off.' });
        return;
      }
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in first.' });
        return;
      }
      const userId = auth_.session.slack_user_id;
      if (method === 'GET') {
        sendJson(res, 200, { feedback: store.listFeedback({ userId }) });
        return;
      }
      if (method === 'POST') {
        const body = await readJsonBody(req, 16384);
        const text = String(body?.body || '').trim();
        if (!text) {
          sendJson(res, 400, { error: 'Write something first.' });
          return;
        }
        if (text.length > 4000) {
          sendJson(res, 400, { error: 'Keep it under 4000 characters.' });
          return;
        }
        const row = store.createFeedback({ userId, body: text, page: String(body?.page || '').slice(0, 80) });
        sendJson(res, 200, { ok: true, feedback: row });
        return;
      }
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    if (route === '/api/me/settings') {
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in first.' });
        return;
      }
      const userId = auth_.session.slack_user_id;
      if (method === 'POST') {
        const body = await readJsonBody(req);
        if (body?.theme !== undefined) {
          const theme = String(body.theme || '')
            .trim()
            .toLowerCase();
          if (!ORBIT_THEMES.some((entry) => entry.id === theme)) {
            sendJson(res, 400, { error: 'That is not one of the themes.' });
            return;
          }
          store.setDashboardTheme(userId, theme);
        }
        if (body?.username !== undefined) {
          const username = String(body.username || '')
            .trim()
            .toLowerCase()
            .replace(/^@/, '');
          if (username && !/^[a-z0-9][a-z0-9_.-]{1,29}$/.test(username)) {
            sendJson(res, 400, { error: 'Usernames are 2-30 characters: a-z, 0-9, dot, dash or underscore.' });
            return;
          }
          if (username) {
            const existing = store.getDashboardUserByUsername(username);
            if (existing && existing.slack_user_id !== userId) {
              sendJson(res, 409, { error: 'That username is already taken.' });
              return;
            }
          }
          store.setDashboardUsername(userId, username);
        }
        if (body?.profilePublic !== undefined) {
          store.setDashboardProfilePublic(userId, Boolean(body.profilePublic));
        }
        if (body?.leaderboardOptIn !== undefined) {
          store.setDashboardLeaderboardOptIn(userId, Boolean(body.leaderboardOptIn));
          invalidateStats();
        }
        const updated = store.getDashboardUser(userId) || {};
        sendJson(res, 200, {
          ok: true,
          theme: normalizeTheme(updated.theme),
          username: updated.username || '',
          profilePublic: Number(updated.profile_public || 0) === 1,
          leaderboardOptIn: Number(updated.leaderboard_opt_in ?? 1) === 1,
        });
        return;
      }
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }
      const row = store.getDashboardUser(userId) || {};
      const channel = await joinChannelInfo();
      const profile = cachet ? await cachet.fetchProfile(userId).catch(() => null) : null;
      const username = row.username || '';
      const displayName = profile?.displayName || row.display_name || profile?.realName || '';
      sendJson(res, 200, {
        theme: normalizeTheme(row.theme),
        displayName,
        realName: profile?.realName || '',
        pronouns: profile?.pronouns || '',
        avatarUrl: profile?.imageUrl || (cachet ? cachet.avatarUrl(userId) : ''),
        role: auth_.permissions.role,
        username,
        slugSuggestion: String(row.slack_username || displayName || row.username || '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 30),
        profilePublic: Number(row.profile_public || 0) === 1,
        profilePath: username ? `/@${username}` : '',
        leaderboardOptIn: store.isLeaderboardOptedIn(userId),
        joinChannel: channel ? { ...channel, promptDone: Number(row.join_prompt_done || 0) === 1 } : null,
      });
      return;
    }

    // First sign-in Join prompt and the Settings page both use this. Clicking
    // Join invites the signed-in person to the Asteria channel; dismissing only
    // records that the prompt was answered so it does not come back.
    if (route === '/api/me/join-channel' && method === 'POST') {
      if (getFeatures().joinPrompt === false) {
        sendJson(res, 404, { error: 'The channel join prompt is turned off.' });
        return;
      }
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in first.' });
        return;
      }
      const userId = auth_.session.slack_user_id;
      const body = await readJsonBody(req);
      if (body?.dismiss) {
        store.setDashboardJoinPromptDone(userId, true);
        sendJson(res, 200, { ok: true, dismissed: true });
        return;
      }
      const result = await inviteToJoinChannel(userId);
      if (!result.ok) {
        sendJson(res, result.status || 502, { error: result.error, channel: result.channel });
        return;
      }
      store.setDashboardJoinPromptDone(userId, true);
      sendJson(res, 200, {
        ok: true,
        joined: true,
        already: Boolean(result.already),
        channel: result.channel,
      });
      return;
    }

    if (route === '/api/me/opt-in' && method === 'POST') {
      if (!auth_) {
        sendJson(res, 401, { error: 'Sign in first.' });
        return;
      }
      const { optedIn } = await readJsonBody(req);
      const updated = store.setDashboardLeaderboardOptIn(auth_.session.slack_user_id, Boolean(optedIn));
      invalidateStats();
      sendJson(res, 200, { ok: true, leaderboardOptIn: Number(updated?.leaderboard_opt_in ?? 0) === 1 });
      return;
    }

    if (route === '/avatar' && method === 'GET') {
      const slackUserId = url.searchParams.get('u') || '';
      if (!/^[UW][A-Z0-9]{7,}$/.test(slackUserId)) {
        sendJson(res, 400, { error: 'bad user id' });
        return;
      }
      res.writeHead(302, { location: cachet.avatarUrl(slackUserId), 'cache-control': 'public, max-age=86400' });
      res.end();
      return;
    }

    // Bundled fonts and images, served locally so every page works with the
    // strict CSP and makes no third party request.
    if (STATIC_ASSETS.has(route) && method === 'GET') {
      const asset = STATIC_ASSETS.get(route);
      let bytes = staticAssetCache.get(route);
      if (!bytes) {
        try {
          bytes = fs.readFileSync(path.join(repoRoot, asset.file));
          staticAssetCache.set(route, bytes);
        } catch (error) {
          logger.warn?.(`[assets] ${asset.file} missing: ${error.message}`);
          sendJson(res, 404, { error: 'No such asset' });
          return;
        }
      }
      const range = req.headers.range;
      const match = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null;
      if (match) {
        let start = match[1] === '' ? null : Number(match[1]);
        let end = match[2] === '' ? null : Number(match[2]);
        if (start === null) {
          start = Math.max(0, bytes.length - (end || 0));
          end = bytes.length - 1;
        } else {
          end = end === null ? bytes.length - 1 : Math.min(end, bytes.length - 1);
        }
        if (start >= 0 && start <= end && start < bytes.length) {
          res.writeHead(206, {
            'content-type': asset.type,
            'content-length': end - start + 1,
            'content-range': `bytes ${start}-${end}/${bytes.length}`,
            'accept-ranges': 'bytes',
            'cache-control': 'public, max-age=31536000, immutable',
            'x-content-type-options': 'nosniff',
            'access-control-allow-origin': '*',
          });
          res.end(bytes.subarray(start, end + 1));
          return;
        }
        res.writeHead(416, { 'content-range': `bytes */${bytes.length}` });
        res.end();
        return;
      }
      res.writeHead(200, {
        'content-type': asset.type,
        'content-length': bytes.length,
        'accept-ranges': 'bytes',
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
        'access-control-allow-origin': '*',
      });
      res.end(bytes);
      return;
    }

    // The Wrapped music bed. One real track, kept out of git and served only to
    // signed in people so the public page never exposes it. Range support is
    // here because Safari asks for it before it will play a long file.
    if (route === '/assets/wrapped.mp3' && method === 'GET') {
      if (!auth_) {
        sendJson(res, 401, { error: 'sign in to listen' });
        return;
      }
      if (!wrappedAudioCache) {
        try {
          wrappedAudioCache = fs.readFileSync(WRAPPED_AUDIO_PATH);
        } catch (error) {
          // On Orchard the licensed track is uploaded into Postgres instead of
          // being committed to git. Fall back to that copy when the local file
          // is absent.
          if (remoteDatabaseConfigured()) {
            try {
              const asset = await loadRemoteAsset('wrapped.mp3');
              if (asset?.data?.length) {
                wrappedAudioCache = asset.data;
              }
            } catch (remoteError) {
              logger.warn?.(`[wrapped] remote audio lookup failed: ${remoteError?.message || remoteError}`);
            }
          }
          if (!wrappedAudioCache) {
            logger.warn?.(`[wrapped] audio missing: ${error.message}`);
            sendJson(res, 404, { error: 'No such asset' });
            return;
          }
        }
      }
      const size = wrappedAudioCache.length;
      const baseHeaders = {
        'content-type': 'audio/mpeg',
        'cache-control': 'private, max-age=3600',
        'accept-ranges': 'bytes',
        'x-content-type-options': 'nosniff',
      };
      const range = req.headers.range;
      const match = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null;
      if (match) {
        let start = match[1] === '' ? null : Number(match[1]);
        let end = match[2] === '' ? null : Number(match[2]);
        if (start === null) {
          start = Math.max(0, size - (end || 0));
          end = size - 1;
        } else {
          end = end === null ? size - 1 : Math.min(end, size - 1);
        }
        if (start >= 0 && start <= end && start < size) {
          res.writeHead(206, {
            ...baseHeaders,
            'content-range': `bytes ${start}-${end}/${size}`,
            'content-length': end - start + 1,
          });
          res.end(wrappedAudioCache.subarray(start, end + 1));
          return;
        }
        res.writeHead(416, { 'content-range': `bytes */${size}` });
        res.end();
        return;
      }
      res.writeHead(200, { ...baseHeaders, 'content-length': size });
      res.end(wrappedAudioCache);
      return;
    }

    // A huddle's own page, at /<call id>, and the live feed behind it.
    //
    // These are not linked from anywhere public. The rule is Jacob or somebody
    // who was actually in the huddle. Slack's link unfetcher has no session
    // cookie, so pasting one of these links into a channel shows nothing to
    // anyone who is not already allowed to see it.
    const huddleLiveMatch = /^\/api\/huddle\/([^/]+)\/live$/.exec(route);
    if (huddleLiveMatch && method === 'GET') {
      const callId = safeDecode(huddleLiveMatch[1]);
      if (!callId || !canViewHuddle(callId, auth_)) {
        sendJson(res, huddleNotFoundStatus(auth_), { error: 'No such huddle' });
        return;
      }
      const huddle = store.getHuddle(callId);
      if (!huddle) {
        sendJson(res, 404, { error: 'No such huddle' });
        return;
      }
      const isLive = huddle.status === 'active' && !huddle.ended_at;
      const awards = store.listHuddleAwards(callId);
      sendJson(res, 200, {
        callId,
        isLive,
        participants: store.listHuddleMembers(callId).length,
        totalPoints: awards.reduce((sum, award) => sum + award.points, 0),
      });
      return;
    }

    // Early on, huddle links were posted as /huddle/<id>, which no route ever
    // matched, so every one of them is a 404 sitting in somebody's channel
    // history right now. The page has always lived at /<id>. Send the old shape
    // to the new one rather than leaving those links dead, and rather than
    // having to recall and repost each summary.
    const legacyHuddleMatch = /^\/huddle\/(R[0-9A-Z]{6,20})$/.exec(route);
    if (legacyHuddleMatch && method === 'GET') {
      redirect(res, `/${legacyHuddleMatch[1]}`);
      return;
    }

    const huddlePageMatch = /^\/(R[0-9A-Z]{6,20})$/.exec(route);
    if (huddlePageMatch && method === 'GET') {
      const callId = huddlePageMatch[1];
      if (!canViewHuddle(callId, auth_)) {
        // Not signed in goes to sign in, which is also what makes a Slack
        // unfurl harmless. Signed in but not allowed gets a 404 rather than a
        // 403, so the page does not confirm that the huddle exists.
        if (!auth_) {
          redirect(res, `/login?next=${encodeURIComponent(route)}`);
          return;
        }
        sendHtml(res, 404, renderHuddleNotFound());
        return;
      }
      const huddle = store.getHuddle(callId);
      if (!huddle) {
        sendHtml(res, 404, renderHuddleNotFound());
        return;
      }
      const page = await buildHuddlePageView({ store, cachet, flaron, callId });
      sendHtml(res, 200, renderHuddlePage(page));
      return;
    }

    if (route === '/' && method === 'GET') {
      // Pick the message off the query string so a failed sign in says so
      // instead of dropping the person back on a page that looks untouched.
      const code = url.searchParams.get('notice') || url.searchParams.get('error') || '';

      sendHtml(
        res,
        200,
        renderLanding({ signedIn: Boolean(auth_), notice: LANDING_NOTICES[code] || '', features: getFeatures() }),
      );
      return;
    }

    if (route === '/leaderboard' && method === 'GET') {
      if (getFeatures().publicLeaderboard === false) {
        sendHtml(
          res,
          404,
          renderErrorPage({ title: 'Leaderboard off', heading: 'The leaderboard is turned off', status: 404 }),
        );
        return;
      }
      sendHtml(res, 200, renderPublicLeaderboard({ signedIn: Boolean(auth_), features: getFeatures() }));
      return;
    }

    // Public profile pages, only when the person opted in to publishing.
    const profileMatch = /^\/@([a-zA-Z0-9][a-zA-Z0-9_.-]{1,29})$/.exec(route);
    if (profileMatch && method === 'GET') {
      if (getFeatures().publicProfiles === false) {
        sendHtml(res, 404, renderErrorPage({ title: 'No such profile', heading: 'No such profile', status: 404 }));
        return;
      }
      const row = store.getDashboardUserByUsername(profileMatch[1]);
      if (!row || Number(row.profile_public) !== 1 || Number(row.banned) === 1 || Number(row.is_bot) === 1) {
        sendHtml(res, 404, renderErrorPage({ title: 'No such profile', heading: 'No such profile', status: 404 }));
        return;
      }
      const profile = cachet ? await cachet.fetchProfile(row.slack_user_id).catch(() => null) : null;
      const channelIds = await botChannels.list().catch(() => []);
      const botSet = new Set(Array.isArray(channelIds) ? channelIds : []);
      const tracked = store.listTrackedHuddleChannels().filter((channel) => botSet.has(channel.channel_id));
      const scopeIds = tracked.map((channel) => channel.channel_id);
      const publicSet = new Set(
        tracked.filter((channel) => Number(channel.is_private) === 0).map((channel) => channel.channel_id),
      );
      const entry = store.getHuddleLeaderboardEntry(row.slack_user_id, scopeIds);
      const huddles = store
        .listUserHuddles(row.slack_user_id, { limit: 300 })
        .filter((huddle) => publicSet.has(huddle.channelId));
      const publicChannelNames = await resolveChannelNames([...publicSet]);
      const byChannel = new Map();
      let totalSeconds = 0;
      for (const huddle of huddles) {
        totalSeconds += huddle.seconds || 0;
        const bucket = byChannel.get(huddle.channelId) || {
          name: huddle.channelName || publicChannelNames[huddle.channelId] || 'Unknown channel',
          huddles: 0,
          seconds: 0,
          points: 0,
        };
        bucket.huddles += 1;
        bucket.seconds += huddle.seconds || 0;
        bucket.points += huddle.points || 0;
        byChannel.set(huddle.channelId, bucket);
      }
      sendHtml(
        res,
        200,
        renderPublicProfile({
          signedIn: Boolean(auth_),
          profile: {
            name: profile?.displayName || row.display_name || profile?.realName || row.username,
            realName: profile?.realName || '',
            pronouns: profile?.pronouns || '',
            avatarUrl: profile?.imageUrl || (cachet ? cachet.avatarUrl(row.slack_user_id) : ''),
            username: row.username,
          },
          stats: {
            points: entry.points,
            rank: entry.rank,
            huddles: huddles.length,
            seconds: totalSeconds,
          },
          channels: [...byChannel.values()].sort((a, b) => b.points - a.points || b.huddles - a.huddles),
        }),
      );
      return;
    }

    // Asteria Wrapped: your own year, never anybody else's.
    //
    // It is a story rather than a tab, so it lives outside PAGES, but the same
    // rule applies as to every other number in Asteria: you have to be signed in,
    // and the only data you can ask for is your own.
    if (route === '/wrapped' && method === 'GET') {
      if (getFeatures().wrapped === false) {
        sendHtml(res, 404, renderErrorPage({ title: 'Wrapped off', heading: 'Wrapped is turned off', status: 404 }));
        return;
      }
      if (!auth_) {
        redirect(res, `/login?next=${encodeURIComponent(route)}`);
        return;
      }
      const userId = auth_.session.slack_user_id;
      const wrappedZone = store.getSettings().timezone || 'UTC';
      const year = wrappedYear(DateTime.now(), wrappedZone);
      const data = store.getWrappedData(userId, wrappedYearBounds(year, wrappedZone));
      const wrappedBotChannels = new Set(await botChannels.list().catch(() => []));
      data.huddles = data.huddles.filter(
        (huddle) => !huddle.channel_id || wrappedBotChannels.size === 0 || wrappedBotChannels.has(huddle.channel_id),
      );

      // A channel Asteria never stored a name for would otherwise appear in the
      // story as a raw id, which is the one detail that reads as unfinished.
      const wrappedNames = await resolveChannelNames([
        ...new Set(data.huddles.map((huddle) => huddle.channel_id).filter(Boolean)),
      ]);
      for (const huddle of data.huddles) {
        if (huddle.channel_id) {
          huddle.channel_name = wrappedNames[huddle.channel_id] || huddle.channel_name || 'Unknown channel';
        }
      }

      const wrappedFmSongs =
        typeof store.getHuddleFmSongsForUser === 'function'
          ? store
              .getHuddleFmSongsForUser(userId, wrappedYearBounds(year, wrappedZone))
              .filter((song) => wrappedBotChannels.size === 0 || wrappedBotChannels.has(song.channelId))
          : [];
      const report = buildWrappedReport({
        userId,
        huddles: data.huddles,
        members: data.members,
        attendance: data.attendance,
        awards: data.awards,
        huddlefmSongs: wrappedFmSongs,
        timezone: wrappedZone,
        year,
        rank: data.optedIn ? data.rank : null,
      });

      // Names and faces come from Cachet, and bots are dropped: "HuddleFM
      // [bot]" is not somebody you spent the year with, and it would otherwise
      // top every list it appears in.
      const profiles =
        cachet && report.buddies.length
          ? await cachet.list(report.buddies.map((buddy) => buddy.userId)).catch(() => ({}))
          : {};
      const people = report.buddies
        .map((buddy) => {
          const profile = profiles[buddy.userId] || {};
          const name = profile.displayName || profile.realName || buddy.userId;
          return {
            ...buddy,
            name,
            initial: (name.match(/[a-z0-9]/i) || ['?'])[0].toUpperCase(),
            avatarUrl: profile.imageUrl || '',
            isBot: /\[bot\]$/i.test(name),
          };
        })
        .filter((buddy) => !buddy.isBot);
      if (report.sameStarts) {
        const named = people.find((person) => person.userId === report.sameStarts.userId);
        if (named) {
          report.sameStarts.name = named.name;
        } else {
          report.sameStarts = null;
        }
      }
      report.buddies = people.slice(0, 12);
      // The headline count is people, not rows, and a bot is not a person.
      report.totals.people = people.length;

      const viewerProfile = cachet ? await cachet.fetchProfile(userId).catch(() => null) : null;
      const viewerName =
        viewerProfile?.displayName || viewerProfile?.realName || auth_.session.display_name || 'Asteria member';

      sendHtml(
        res,
        200,
        renderWrappedPage({
          report,
          viewer: { name: viewerName, avatarUrl: viewerProfile?.imageUrl || '' },
        }),
      );
      return;
    }

    // Admin huddle browser and per-huddle timeline. Viewers with the admin
    // role can read them; they are read-only pages with no write route here.
    const adminHuddleMatch = /^\/admin\/huddles(?:\/([^/]+))?$/.exec(route);
    if (adminHuddleMatch && method === 'GET') {
      if (!auth_) {
        redirect(res, `/login?next=${encodeURIComponent(route)}`);
        return;
      }
      if (!isAdmin(auth_)) {
        sendHtml(
          res,
          403,
          renderErrorPage({
            title: 'Admin only',
            heading: 'Not for this account',
            body: '<p>Huddle timelines are only visible to Asteria admins.</p>',
            status: 403,
          }),
        );
        return;
      }
      const timezone = store.getSettings().timezone || 'UTC';
      const requestedCallId = adminHuddleMatch[1] ? decodeURIComponent(adminHuddleMatch[1]) : '';
      if (requestedCallId) {
        const huddle = store.getHuddle(requestedCallId);
        if (!huddle) {
          sendHtml(res, 404, renderErrorPage({ title: 'No such huddle', heading: 'No such huddle', status: 404 }));
          return;
        }
        const attendanceRows = store.listHuddleAttendance(requestedCallId);
        const triggerLog = store.listHuddleTriggerLog(requestedCallId);
        const members = store.listHuddleMembers(requestedCallId);
        const membersByUser = new Map(members.map((member) => [member.user_id, member]));
        const awards = store.listHuddleAwards(requestedCallId);
        const summary = store.computeHuddleAttendance(requestedCallId, {
          startedAt: huddle.started_at,
          endedAt: huddle.ended_at,
        });
        const summaryByUser = new Map((summary.participants || []).map((entry) => [entry.userId, entry]));
        const intervalsByUser = new Map();
        for (const row of attendanceRows) {
          intervalsByUser.set(row.user_id, (intervalsByUser.get(row.user_id) || 0) + 1);
        }
        const awardsByUser = new Map(awards.map((award) => [award.userId, award]));
        const huddlefm = store.getHuddleFmForHuddle?.(requestedCallId) || null;
        const dashboardRows = store.listDashboardUsers();
        const dashboardById = new Map(dashboardRows.map((row) => [row.slack_user_id, row]));
        const userIds = new Set([
          ...members.map((member) => member.user_id),
          ...attendanceRows.map((row) => row.user_id),
          ...awards.map((award) => award.userId),
          ...summaryByUser.keys(),
          ...triggerLog.map((row) => row.user_id).filter(Boolean),
          huddle.created_by || '',
          ...(huddlefm?.requesters || []).map((row) => row.userId).filter(Boolean),
          ...(huddlefm?.hosts || []).map((row) => row.hostUserId).filter(Boolean),
          ...(huddlefm?.sessions || [])
            .flatMap((session) => [session.hostUserId, session.topRequesterId])
            .filter(Boolean),
        ]);
        const profiles = cachet && userIds.size ? await cachet.list([...userIds]).catch(() => ({})) : {};
        const profileName = (userId) => {
          const profile = profiles[userId] || {};
          const row = dashboardById.get(userId) || {};
          return profile.displayName || profile.realName || row.display_name || 'Asteria member';
        };
        const profileUsername = (userId) => {
          const row = dashboardById.get(userId) || {};
          if (row.username) return `@${row.username}`;
          if (row.slack_username) return `@${row.slack_username}`;
          return '';
        };
        const profileAvatar = (userId) => {
          const profile = profiles[userId] || {};
          return profile.imageUrl || (userId && cachet ? cachet.avatarUrl(userId) : '');
        };
        if (huddlefm) {
          const fmName = (userId) => {
            if (!userId) return '';
            const profile = profiles[userId] || {};
            const row = dashboardById.get(userId) || {};
            return profile.displayName || profile.realName || row.display_name || userId;
          };
          huddlefm.requesters = (huddlefm.requesters || []).map((row) => ({
            ...row,
            name: fmName(row.userId),
            username: profileUsername(row.userId),
            avatarUrl: profileAvatar(row.userId),
          }));
          huddlefm.hosts = (huddlefm.hosts || []).map((host) => ({
            ...host,
            name: host.hostUserId ? fmName(host.hostUserId) : host.hostLabel || 'Unknown host',
            avatarUrl: profileAvatar(host.hostUserId),
          }));
          huddlefm.sessions = (huddlefm.sessions || []).map((session) => ({
            ...session,
            hostName: session.hostUserId ? fmName(session.hostUserId) : session.hostLabel || 'unknown',
            topRequesterName: session.topRequesterId ? fmName(session.topRequesterId) : '',
            endedLabel: session.endedAt
              ? DateTime.fromSeconds(session.endedAt, { zone: timezone }).toFormat('d LLL yyyy, HH:mm')
              : '',
          }));
        }
        const people = [...userIds]
          .filter(Boolean)
          .map((userId) => {
            const entry = summaryByUser.get(userId);
            const award = awardsByUser.get(userId);
            return {
              userId,
              name: profileName(userId),
              username: profileUsername(userId),
              avatarUrl: profileAvatar(userId),
              intervals: intervalsByUser.get(userId) || 0,
              seconds: Number(entry?.seconds) || 0,
              partial: Boolean(entry?.partial),
              points: Number(award?.points) || 0,
              isIn: Boolean(Number(membersByUser.get(userId)?.is_in)),
              reasons: awardItems(award?.reasons || []).map(
                (item) => `${item.label}${item.points ? ` +${item.points}` : ''}`,
              ),
            };
          })
          .sort((a, b) => b.points - a.points || b.seconds - a.seconds || String(a.name).localeCompare(String(b.name)));
        const channelRow = store.getHuddleChannel(huddle.channel_id || '');
        const detailChannelNames = await resolveChannelNames([huddle.channel_id].filter(Boolean));
        const channelName = huddle.channel_name || detailChannelNames[huddle.channel_id] || channelRow?.name || '';
        const timeline = buildHuddleTimeline({
          huddle,
          attendance: attendanceRows,
          triggerLog,
          timezone,
        });
        const peopleByUser = new Map(people.map((person) => [person.userId, person]));
        for (const event of timeline) {
          if (!event.who) continue;
          const person = peopleByUser.get(event.who);
          event.whoName = profileName(event.who);
          event.whoUsername = profileUsername(event.who);
          event.whoAvatar = profileAvatar(event.who);
          event.whoPoints = Number(person?.points) || 0;
        }
        sendHtml(
          res,
          200,
          renderAdminHuddleDetail({
            huddle,
            channelName,
            timeline,
            people,
            attendance: attendanceRows,
            target: store.getHuddleTarget?.(requestedCallId) || null,
            huddlefm,
            timezone,
          }),
        );
        return;
      }

      // Index: filter and page in memory. There are at most a few hundred
      // huddles, and resolving per-row counts from the store is cheap.
      const filters = {
        channel: String(url.searchParams.get('channel') || ''),
        status: String(url.searchParams.get('status') || ''),
        q: String(url.searchParams.get('q') || '').trim(),
      };
      const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const pageSize = 40;
      const allHuddleRows = store.listHuddles();
      const huddleChannelIds = [...new Set(allHuddleRows.map((huddle) => huddle.channel_id).filter(Boolean))];
      const resolvedNames = await resolveChannelNames(huddleChannelIds);
      const channelNames = new Map(store.listHuddleChannels().map((row) => [row.channel_id, row.name || '']));
      for (const [id, name] of Object.entries(resolvedNames)) {
        if (name) channelNames.set(id, name);
      }
      const allHuddles = allHuddleRows.map((huddle) => {
        const members = store.listHuddleMembers(huddle.call_id);
        const points = store
          .listHuddleAwards(huddle.call_id)
          .reduce((total, award) => total + (Number(award.points) || 0), 0);
        return {
          ...huddle,
          channel_name:
            resolvedNames[huddle.channel_id] ||
            channelNames.get(huddle.channel_id) ||
            huddle.channel_name ||
            'Unknown channel',
          members: members.length,
          points,
        };
      });
      const channelOptions = [...new Set(allHuddles.map((huddle) => huddle.channel_id).filter(Boolean))].map((id) => ({
        id,
        name: channelNames.get(id) || resolvedNames[id] || 'Unknown channel',
      }));
      const filtered = allHuddles.filter((huddle) => {
        if (filters.channel && huddle.channel_id !== filters.channel) return false;
        if (filters.status && huddle.status !== filters.status) return false;
        if (filters.q && !String(huddle.call_id).toLowerCase().includes(filters.q.toLowerCase())) return false;
        return true;
      });
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      const safePage = Math.min(page, totalPages);
      const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
      sendHtml(
        res,
        200,
        renderAdminHuddlesIndex({
          huddles: pageRows,
          channels: channelOptions,
          filters,
          page: safePage,
          totalPages,
          total: filtered.length,
          timezone,
        }),
      );
      return;
    }

    // The tabbed pages. All three are signed-in only: they are settings, not a
    // public readout. The admin pages are for admins; huddles, channels and
    // daily updates belong to whoever manages at least one channel.
    if (route === '/j-log' && method === 'GET') {
      // Its old address. People have it bookmarked.
      redirect(res, '/daily');
      return;
    }
    if (PAGES[route] && method === 'GET') {
      if (!auth_) {
        redirect(res, `/login?next=${encodeURIComponent(route)}`);
        return;
      }
      const userId = auth_.session.slack_user_id;
      const userRow = store.getDashboardUser(userId) || {};
      const theme = normalizeTheme(userRow.theme);
      const displayName = userRow.display_name || '';
      const features = getFeatures();
      if (route === '/feedback' && features.feedback === false) {
        sendHtml(res, 404, renderErrorPage({ title: 'Feedback off', heading: 'Feedback is turned off', status: 404 }));
        return;
      }
      const adminPage = ['/admin', '/users', '/opencode', '/messages'].includes(route);
      const managerPage = ['/huddles', '/channels', '/daily'].includes(route);
      const pageAllowed = (!adminPage || isAdmin(auth_)) && (!managerPage || auth_.permissions.isManager);
      if (!pageAllowed) {
        sendHtml(
          res,
          403,
          renderApp({
            oauthConfigured: auth.oauthConfigured,
            signedIn: true,
            role: auth_.permissions.role,
            displayName,
            theme,
            features,
            baseUrl: '',
            view: 'forbidden',
          }),
        );
        return;
      }
      const joinPrompt =
        features.joinPrompt !== false && Number(userRow.join_prompt_done || 0) === 0 ? await joinChannelInfo() : null;
      const userProfile = cachet ? await cachet.fetchProfile(userId).catch(() => null) : null;
      sendHtml(
        res,
        200,
        renderApp({
          oauthConfigured: auth.oauthConfigured,
          signedIn: true,
          role: auth_.permissions.role,
          displayName,
          userProfile,
          theme,
          features,
          joinPrompt,
          baseUrl: '',
          view: PAGES[route],
        }),
      );
      return;
    }

    if (route === '/api/opencode' && method === 'GET') {
      if (!isAdmin(auth_)) {
        if (!auth_) {
          sendJson(res, 401, { error: 'Sign in first' });
          return;
        }
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      const timezone = store.getSettings().timezone || 'UTC';
      const today = getLocalDateKey(new Date(), timezone);
      const days = store.listOpencodeDays(180);
      const events = store.listOpencodeSpendEvents(50);
      const todayRow = days.find((entry) => entry.day === today) || null;
      const last7Cost = days.slice(0, 7).reduce((sum, entry) => sum + entry.costUsd, 0);
      const totalCost = days.reduce((sum, entry) => sum + entry.costUsd, 0);
      sendJson(res, 200, {
        today,
        todayCost: todayRow?.costUsd || 0,
        last7Cost,
        totalCost,
        days: days.slice(0, 30),
        events,
        configured: Boolean(process.env.OPENCODE_USAGE_TOKEN),
      });
      return;
    }

    if (route === '/api/daily' && method === 'GET') {
      if (!requireManager(res, auth_)) return;
      sendJson(res, 200, await describeDaily(auth_, url.searchParams.get('channel')));
      return;
    }

    if (route.startsWith('/api/daily/') && method === 'POST') {
      if (!requireManager(res, auth_)) return;
      const body = await readJsonBody(req, 65536);
      const channelId = channelIdFrom(body);
      if (!channelId || !canManageChannel(auth_, channelId)) {
        sendJson(res, 403, { error: 'Not your channel' });
        return;
      }
      const userId = auth_.session.slack_user_id;

      if (route === '/api/daily/draft') {
        // Only what was sent is changed. A draft written in Slack keeps its
        // formatting unless that box was edited here.
        const draft = body.clear ? {} : { ...store.getDraft(channelId) };
        for (const key of ['main_update_text', 'song_text', 'event_text']) {
          if (!body.clear && key in body) {
            draft[key] = String(body[key] ?? '').slice(0, 12000);
          }
        }
        sendJson(res, 200, { ok: true, draft: readableDraft(store.saveDraft(channelId, draft)) });
        return;
      }

      if (route === '/api/daily/settings') {
        const patch = {};
        for (const key of DAILY_TEXT_KEYS) {
          if (key in body) patch[key] = String(body[key] ?? '').slice(0, 3000);
        }
        for (const key of DAILY_SWITCH_KEYS) {
          if (key in body) patch[key] = [true, 1, '1'].includes(body[key]);
        }
        if ('timezone' in patch && !isValidTimeZone(patch.timezone.trim())) {
          sendJson(res, 400, { error: 'Use a timezone like Europe/London' });
          return;
        }
        const result = daily.saveSettings({ channelId, userId, patch });
        if (!result.ok) {
          sendJson(res, result.status, { error: result.error });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          startsTomorrow: result.startsTomorrow,
          settings: await describeDailySettings(channelId),
        });
        return;
      }

      if (route === '/api/daily/send') {
        const result = await daily.sendUpdate({ channelId, userId });
        sendJson(
          res,
          result.ok ? 200 : result.status,
          result.ok ? { ok: true, followUpFailed: Boolean(result.followUpFailed) } : { error: result.error },
        );
        return;
      }
      sendJson(res, 404, { error: 'Not found' });
      return;
    }

    if (route === '/api/admin/general' && method === 'POST') {
      if (!requireAdmin(res, auth_)) return;
      const body = await readJsonBody(req);
      const patch = {};
      if ('bot_display_name' in body) patch.bot_display_name = String(body.bot_display_name ?? '').slice(0, 80);
      if ('timezone' in body) {
        patch.timezone = String(body.timezone ?? '').trim();
        if (!isValidTimeZone(patch.timezone)) {
          sendJson(res, 400, { error: 'Use a timezone like Europe/London' });
          return;
        }
      }
      store.updateSettings(patch);
      sendJson(res, 200, { ok: true, general: describeGeneral() });
      return;
    }

    if (route === '/api/huddles/config' && method === 'GET') {
      if (!requireManager(res, auth_)) return;
      sendJson(res, 200, await describeHuddleConfig(auth_));
      return;
    }

    if (route === '/api/huddles/config' && method === 'POST') {
      if (!requireManager(res, auth_)) return;
      const body = await readJsonBody(req);
      const channelId = channelIdFrom(body);
      if (!channelId || !canManageChannel(auth_, channelId)) {
        sendJson(res, 403, { error: 'Not your channel' });
        return;
      }
      // A channel with no row has to exist before its flags can be set, but this
      // used to call upsertHuddleChannel with only an id, which writes the whole
      // row. Every toggle therefore reset the name, the owner list and every
      // other flag to its default, which is how a manager turned one switch on
      // and lost their own channel. Create the row only when it is missing.
      store.ensureHuddleChannel(channelId);
      const allowed = [
        'enabled',
        'auto_replies',
        'restrict_triggers',
        'triggers_enabled',
        'condensed_review',
        'bot_banned',
      ];
      for (const field of allowed) {
        if (field in (body || {})) {
          store.setHuddleChannelFlag(channelId, field, body[field] ? 1 : 0);
        }
      }
      if ('paused' in (body || {})) {
        store.setHuddleChannelFlag(channelId, 'paused_until', body.paused ? nowEpochSeconds() + PAUSE_SECONDS : 0);
      }
      invalidateStats();
      sendJson(res, 200, { ok: true });
      return;
    }

    // Find somebody by name. With no query it only gets the list ready.
    if (route === '/api/people' && method === 'GET') {
      if (!requireManager(res, auth_)) return;
      sendJson(res, 200, await people.search((url.searchParams.get('q') || '').slice(0, 100)));
      return;
    }

    if (route === '/api/huddles/owners' && method === 'POST') {
      if (!requireManager(res, auth_)) return;
      const body = await readJsonBody(req);
      const channelId = channelIdFrom(body);
      if (!channelId || !canManageChannel(auth_, channelId)) {
        sendJson(res, 403, { error: 'Not your channel' });
        return;
      }
      const row = store.getHuddleChannel(channelId);
      const current = [...parseOwnerIds(row?.owner_ids)];
      const add = String(body?.add || '')
        .trim()
        .toUpperCase();
      const remove = String(body?.remove || '')
        .trim()
        .toUpperCase();
      if (add && !isSlackUserId(add)) {
        sendJson(res, 400, { error: 'That does not look like a Slack user id' });
        return;
      }
      const next = remove ? current.filter((id) => id !== remove) : add ? [...new Set([...current, add])] : current;
      // Narrow write: the whole-row upsert here would reset the name and every
      // toggle just because somebody added a manager.
      store.setHuddleChannelOwners(channelId, next);
      invalidateStats();
      if (!remove && add && !current.includes(add)) {
        // Not waited for: the manager is added whether or not the DM arrives.
        void backstage?.ask({ userId: add, managedChannelId: channelId, addedBy: auth_.session.slack_user_id });
      }
      sendJson(res, 200, { ok: true, ownerIds: next });
      return;
    }

    if (route === '/api/admin' && method === 'GET') {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      sendJson(res, 200, { ...(await describeAdmin()), general: describeGeneral() });
      return;
    }

    // Maintenance actions.
    if (route === '/api/admin/maintenance' && method === 'POST') {
      if (!requireAdmin(res, auth_)) return;
      const body = await readJsonBody(req);
      const action = String(body?.action || '');
      const at = new Date().toISOString();
      if (action === 'snapshot') {
        await store.flushSnapshot();
        sendJson(res, 200, { ok: true, action, remote: remoteDatabaseConfigured(), at });
        return;
      }
      if (action === 'clear-caches') {
        infoCache.clear();
        invalidateStats();
        sendJson(res, 200, { ok: true, action, at });
        return;
      }
      sendJson(res, 400, { error: 'Unknown maintenance action' });
      return;
    }

    // Send somebody a DM as the bot, signed by whoever wrote it.
    if (route === '/api/admin/messages' && method === 'POST') {
      if (!requireAdmin(res, auth_)) return;
      const body = await readJsonBody(req, 8192);
      const userId = String(body?.userId || '')
        .trim()
        .toUpperCase();
      const text = String(body?.text || '').trim();
      if (!isSlackUserId(userId)) {
        sendJson(res, 400, { error: 'That does not look like a Slack user id' });
        return;
      }
      if (!text) {
        sendJson(res, 400, { error: 'Write something first' });
        return;
      }
      if (text.length > 3000) {
        sendJson(res, 400, { error: 'Keep it under 3000 characters' });
        return;
      }
      try {
        const response = await client.chat.postMessage({
          channel: userId,
          text: `${text}\n\nfrom <@${auth_.session.slack_user_id}>`,
        });
        store.recordTriggerLog({
          userId: auth_.session.slack_user_id,
          action: 'admin_dm_sent',
          detail: userId,
          channelId: userId,
        });
        sendJson(res, 200, { ok: true, ts: response?.ts || '' });
      } catch (error) {
        logger.warn?.('[dashboard] admin DM failed', error?.data?.error || error?.message || error);
        sendJson(res, 502, {
          error: 'Slack would not deliver that message',
          detail: String(error?.data?.error || error?.message || error),
        });
      }
      return;
    }

    if (route === '/api/admin/users' && method === 'GET') {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      sendJson(res, 200, await describeUsers());
      return;
    }

    if (route === '/api/admin/ai') {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      const modelChoices = [
        {
          id: 'qwen/qwen4-35b-a3b',
          label: 'Qwen4 35B A3B (lightweight MoE, default)',
          description: 'Fast and light: 35B total with only 3B active.',
        },
        { id: 'mistralai/mistral-5-flash', label: 'Mistral 5 Flash', description: 'Lightweight mid-range model.' },
        { id: 'mistralai/mistral-5-nano', label: 'Mistral 5 Nano', description: 'Very small and fast.' },
        { id: 'moonshotai/kimi-k3.2-flash', label: 'Kimi K3.2 Flash', description: 'Fast mid-range model.' },
      ];
      if (method === 'GET') {
        sendJson(res, 200, {
          settings: store.getAiSettings?.() || {
            enabled: false,
            model: 'qwen/qwen4-35b-a3b',
            accessMode: 'all',
            allowedUserIds: [],
          },
          models: modelChoices,
        });
        return;
      }
      if (method === 'POST') {
        if (!requireAdmin(res, auth_)) return;
        const body = await readJsonBody(req, 16384);
        const current = store.getAiSettings();
        const next = {
          enabled: body?.enabled !== undefined ? Boolean(body.enabled) : current.enabled,
          model:
            body?.model !== undefined
              ? String(body.model || '')
                  .trim()
                  .slice(0, 120)
              : current.model,
          accessMode: body?.accessMode !== undefined ? String(body.accessMode || 'all') : current.accessMode,
          allowedUserIds: body?.allowedUserIds !== undefined ? body.allowedUserIds : current.allowedUserIds,
        };
        if (!next.model) next.model = 'qwen/qwen4-35b-a3b';
        if (!['all', 'selected', 'none'].includes(next.accessMode)) {
          sendJson(res, 400, { error: 'Access mode must be all, selected or none.' });
          return;
        }
        const saved = store.setAiSettings(next);
        sendJson(res, 200, { ok: true, settings: saved });
        return;
      }
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    if (route === '/api/admin/features') {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      if (method === 'GET') {
        sendJson(res, 200, {
          features: getFeatures(),
          choices: [
            { id: 'wrapped', label: 'Wrapped', description: 'The yearly Wrapped story page and dashboard callout.' },
            { id: 'feedback', label: 'Feedback', description: 'The /feedback page and feedback API.' },
            {
              id: 'publicProfiles',
              label: 'Public profiles',
              description: 'Public /@username pages and profile links.',
            },
            {
              id: 'joinPrompt',
              label: 'Join channel prompt',
              description: 'The first sign-in prompt asking people to join the Asteria Slack channel.',
            },
            {
              id: 'publicLeaderboard',
              label: 'Public leaderboard',
              description: 'The public /leaderboard page and public board payload.',
            },
          ],
        });
        return;
      }
      if (method === 'POST') {
        if (!requireAdmin(res, auth_)) return;
        const body = await readJsonBody(req);
        const patch = body?.features && typeof body.features === 'object' ? body.features : body;
        const next = store.setFeatureFlags(patch || {});
        invalidateStats();
        sendJson(res, 200, { ok: true, features: next });
        return;
      }
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    if (route === '/api/admin/points' && method === 'GET') {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      const rows = typeof store.listManualPoints === 'function' ? store.listManualPoints('', { limit: 100 }) : [];
      const ids = [...new Set(rows.map((row) => row.user_id).filter(Boolean))];
      const profiles = cachet && ids.length ? await cachet.list(ids).catch(() => ({})) : {};
      sendJson(res, 200, {
        points: rows.map((row) => ({
          ...row,
          userName: profiles[row.user_id]?.displayName || profiles[row.user_id]?.realName || row.user_id,
          avatarUrl: profiles[row.user_id]?.imageUrl || (row.user_id && cachet ? cachet.avatarUrl(row.user_id) : ''),
        })),
      });
      return;
    }

    // Manual points: admins can award or correct points with a reason.
    if (route === '/api/admin/points' && method === 'POST') {
      if (!requireAdmin(res, auth_)) return;
      const body = await readJsonBody(req, 8192);
      const userId = String(body?.userId || '')
        .trim()
        .toUpperCase();
      const points = Math.trunc(Number(body?.points));
      const reason = String(body?.reason || '').trim();
      if (!isSlackUserId(userId)) {
        sendJson(res, 400, { error: 'That does not look like a Slack user id' });
        return;
      }
      if (!Number.isFinite(points) || points === 0 || Math.abs(points) > 100000) {
        sendJson(res, 400, { error: 'Points must be a whole number between 1 and 100000.' });
        return;
      }
      if (!reason) {
        sendJson(res, 400, { error: 'Add a reason for the points.' });
        return;
      }
      if (reason.length > 200) {
        sendJson(res, 400, { error: 'Keep the reason under 200 characters.' });
        return;
      }
      const huddleId = String(body?.huddleId || '').trim();
      const huddle = huddleId ? store.getHuddle(huddleId) : null;
      const channelId = huddle?.channel_id || String(body?.channelId || '');
      const saved = store.addManualPoints({
        userId,
        points,
        reason,
        huddleId: huddle ? huddleId : '',
        channelId,
        awardedBy: auth_.session.slack_user_id,
      });
      store.recordTriggerLog({
        userId,
        action: 'points_added',
        detail: `${huddle ? `${huddleId}:` : ''}${points > 0 ? '+' : ''}${points} pts · ${reason}`,
        channelId,
      });
      invalidateStats();
      sendJson(res, 200, {
        ok: true,
        points: saved,
        entry: store.getHuddleLeaderboardEntry(userId),
      });
      return;
    }

    const adminUserMatch = /^\/api\/admin\/users\/([^/]+)$/.exec(route);
    if (adminUserMatch) {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      const targetId = decodeURIComponent(adminUserMatch[1]).trim().toUpperCase();
      if (method === 'GET') {
        const detail = await describeUserDetail(targetId);
        if (!detail) {
          sendJson(res, 404, { error: 'No such user' });
          return;
        }
        sendJson(res, 200, detail);
        return;
      }
      if (method === 'POST') {
        if (!requireAdmin(res, auth_)) return;
        if (!isSlackUserId(targetId)) {
          sendJson(res, 400, { error: 'That does not look like a Slack user id' });
          return;
        }
        const body = await readJsonBody(req, 16384);
        const ownerId = store.getSettings().personal_channel_owner_id;
        if (ownerId === targetId && (body?.banned || body?.isBot)) {
          sendJson(res, 400, { error: 'The owner cannot be banned or marked as a bot.' });
          return;
        }
        // Blocking an admin takes the role away, and only the owner may do that.
        const blocksAdmin = Boolean(body?.banned || body?.isBot) && store.getAdminIds().includes(targetId);
        if (blocksAdmin && !auth_.permissions.isOwner) {
          sendJson(res, 403, { error: 'Only the owner can ban an admin.' });
          return;
        }
        if (blocksAdmin) {
          store.setAdminIds(store.getAdminIds().filter((id) => id !== targetId));
        }
        if ('banned' in (body || {}) || 'isBot' in (body || {})) {
          store.setDashboardAccountFlags(targetId, {
            ...('banned' in (body || {}) ? { banned: Boolean(body.banned) } : {}),
            ...('isBot' in (body || {}) ? { isBot: Boolean(body.isBot) } : {}),
          });
        }
        if ('username' in (body || {})) {
          const username = String(body.username || '')
            .trim()
            .toLowerCase()
            .replace(/^@/, '');
          if (username && !/^[a-z0-9][a-z0-9_.-]{1,29}$/.test(username)) {
            sendJson(res, 400, { error: 'Usernames are 2-30 characters: a-z, 0-9, dot, dash or underscore.' });
            return;
          }
          if (username) {
            const existing = store.getDashboardUserByUsername(username);
            if (existing && existing.slack_user_id !== targetId) {
              sendJson(res, 409, { error: 'That username is already taken.' });
              return;
            }
          }
          store.setDashboardUsername(targetId, username);
        }
        if ('profilePublic' in (body || {})) {
          store.setDashboardProfilePublic(targetId, Boolean(body.profilePublic));
        }
        const detail = await describeUserDetail(targetId);
        sendJson(res, 200, { ok: true, user: detail });
        return;
      }
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    // Target pool control for the super admin. Huddles draw one random target
    // when they start from whichever targets are enabled here.
    if (route === '/api/admin/targets') {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      if (method === 'GET') {
        const disabled = new Set(store.getDisabledTargetIds());
        sendJson(res, 200, {
          targets: TARGETS.map((target) => ({
            id: target.id,
            label: target.label,
            blurb: target.blurb,
            metric: target.metric,
            direction: target.direction,
            enabled: !disabled.has(target.id),
          })),
        });
        return;
      }
      if (method === 'POST') {
        if (!requireAdmin(res, auth_)) return;
        const body = await readJsonBody(req);
        let disabled;
        if (Array.isArray(body?.disabledTargetIds)) {
          const valid = new Set(TARGETS.map((target) => target.id));
          disabled = body.disabledTargetIds.filter((id) => valid.has(id));
        } else if (body?.targetId) {
          const valid = new Set(TARGETS.map((target) => target.id));
          if (!valid.has(body.targetId)) {
            sendJson(res, 400, { error: 'Unknown target' });
            return;
          }
          const current = new Set(store.getDisabledTargetIds());
          if (body.enabled === false) current.add(body.targetId);
          else current.delete(body.targetId);
          disabled = [...current];
        } else {
          sendJson(res, 400, { error: 'Send disabledTargetIds or targetId and enabled.' });
          return;
        }
        store.setDisabledTargetIds(disabled);
        sendJson(res, 200, {
          ok: true,
          disabledTargetIds: disabled,
          enabledTargets: TARGETS.filter((target) => !disabled.includes(target.id)).map((target) => target.id),
        });
        return;
      }
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    // Configurable bot triggers/responses.
    if (route === '/api/admin/triggers') {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      if (method === 'GET') {
        sendJson(res, 200, { triggers: store.listBotTriggers() });
        return;
      }
      if (method === 'POST') {
        if (!requireAdmin(res, auth_)) return;
        const body = await readJsonBody(req, 16384);
        const trigger = store.saveBotTrigger({
          id: body?.id ? Number(body.id) : null,
          name: String(body?.name || ''),
          triggerWords: Array.isArray(body?.triggerWords)
            ? body.triggerWords
            : String(body?.triggerWords || '').split('\n'),
          scope: String(body?.scope || 'anywhere'),
          matchMode: String(body?.matchMode || 'contains'),
          responseChoices: Array.isArray(body?.responseChoices)
            ? body.responseChoices
            : String(body?.responseChoices || '').split('\n'),
          enabled: body?.enabled !== false,
        });
        sendJson(res, 200, { ok: true, trigger });
        return;
      }
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const triggerMatch = /^\/api\/admin\/triggers\/(\d+)$/.exec(route);
    if (triggerMatch && method === 'DELETE') {
      if (!requireAdmin(res, auth_)) return;
      store.deleteBotTrigger(Number(triggerMatch[1]));
      sendJson(res, 200, { ok: true });
      return;
    }

    // Feedback submitted on /feedback. Admins can read; manage_feedback can reply/resolve.
    if (route === '/api/admin/feedback' && method === 'GET') {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      const rows = store.listFeedback({ limit: 300 });
      const ids = [...new Set(rows.map((row) => row.user_id).filter(Boolean))];
      const profiles = cachet && ids.length ? await cachet.list(ids).catch(() => ({})) : {};
      sendJson(res, 200, {
        feedback: rows.map((row) => {
          const profile = profiles[row.user_id] || {};
          return {
            ...row,
            userName: profile.displayName || profile.realName || row.user_id,
            avatarUrl: profile.imageUrl || (row.user_id && cachet ? cachet.avatarUrl(row.user_id) : ''),
          };
        }),
      });
      return;
    }

    const feedbackMatch = /^\/api\/admin\/feedback\/(\d+)$/.exec(route);
    if (feedbackMatch) {
      if (!isAdmin(auth_)) {
        sendJson(res, 403, { error: 'Admins only' });
        return;
      }
      if (!requireAdmin(res, auth_)) return;
      const id = Number(feedbackMatch[1]);
      if (method === 'POST') {
        const body = await readJsonBody(req, 8192);
        const updated = store.updateFeedback(id, {
          ...(body?.status !== undefined ? { status: String(body.status) } : {}),
          ...(body?.adminReply !== undefined ? { adminReply: String(body.adminReply || '') } : {}),
        });
        if (!updated) {
          sendJson(res, 404, { error: 'No such feedback' });
          return;
        }
        sendJson(res, 200, { ok: true, feedback: updated });
        return;
      }
      if (method === 'DELETE') {
        store.deleteFeedback(id);
        sendJson(res, 200, { ok: true });
        return;
      }
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    // Make somebody an admin, or stop them being one.
    if (route === '/api/admin/admins' && method === 'POST') {
      if (!requireOwner(res, auth_)) return;
      const body = await readJsonBody(req);
      const userId = String(body?.userId || '')
        .trim()
        .toUpperCase();
      if (!isSlackUserId(userId)) {
        sendJson(res, 400, { error: 'That does not look like a Slack user id' });
        return;
      }
      if (body?.enabled && store.isDashboardUserBlocked(userId)) {
        sendJson(res, 400, { error: 'A banned account or bot cannot be an admin.' });
        return;
      }
      const current = store.getAdminIds();
      const next = store.setAdminIds(body?.enabled ? [...current, userId] : current.filter((id) => id !== userId));
      store.recordTriggerLog({
        userId: auth_.session.slack_user_id,
        action: body?.enabled ? 'admin_added' : 'admin_removed',
        detail: userId,
        channelId: '',
      });
      invalidateStats();
      sendJson(res, 200, { ok: true, adminIds: next });
      return;
    }

    // A browser asking for a page that does not exist gets a page, not JSON.
    if (wantsHtml(req)) {
      sendHtml(res, 404, renderErrorPage({ title: 'Not found', heading: 'Nothing here' }));
      return;
    }
    sendJson(res, 404, { error: 'Not found' });
  }

  return {
    server,
    // Exposed so the bot can mint sign in links for DMs without reaching into
    // module internals. Callers only get what the public sign in path uses.
    auth,
    publicUrl: (req) => auth.publicUrl(req),
    listen(port, host = '0.0.0.0') {
      // A taken port is an 'error' event, and with nobody listening for it that
      // is an uncaught exception: the process died without ever reaching the
      // startup error handler. Now it rejects, so the caller can say why.
      return new Promise((resolve, reject) => {
        const onError = (error) => reject(error);
        server.once('error', onError);
        server.listen(port, host, () => {
          server.off('error', onError);
          // After startup a socket error is logged, never thrown.
          server.on('error', (error) => logger.error?.('[dashboard] server error', error));
          logger.info?.(`[dashboard] listening on ${host}:${port}`);
          resolve(server);
        });
      });
    },
    close() {
      // server.close() waits for every open connection, and one stalled client
      // is enough to hold shutdown until systemd gives up and kills the process.
      return new Promise((resolve) => {
        if (!server.listening) {
          resolve();
          return;
        }
        server.close(() => resolve());
        server.closeIdleConnections?.();
        setTimeout(() => server.closeAllConnections?.(), 3000).unref?.();
      });
    },
  };
}

/**
 * True when the caller is a browser navigating to a page rather than a script
 * calling the API. Used to decide whether an error should be HTML or JSON.
 */
function wantsHtml(req) {
  const accept = String(req.headers?.accept || '');
  return accept.includes('text/html');
}

// The settings the Daily Update page reads and writes. Nothing else in the
// settings row leaves the server through that page.
const DAILY_TEXT_KEYS = [
  'daily_question_prompt',
  'daily_question_send_time',
  'daily_question_reply_text',
  'daily_update_thread_message',
  'daily_update_reminder_time',
  'daily_update_ping_user_group_id',
  'timezone',
  'welcome_message_content',
  'rules_canvas_url',
];
const DAILY_SWITCH_KEYS = [
  'daily_question_enabled',
  'daily_question_include_in_daily_update',
  'daily_update_thread_enabled',
  'daily_update_reminder_enabled',
  'welcomer_enabled',
];

/** Text written in Slack's editor is stored as blocks. The website shows it as text. */
function readableDraft(draft) {
  return Object.fromEntries(
    ['main_update_text', 'song_text', 'event_text'].map((key) => [key, contentToMrkdwn(draft?.[key])]),
  );
}

function readableDailySettings(settings) {
  return {
    ...Object.fromEntries([...DAILY_TEXT_KEYS, ...DAILY_SWITCH_KEYS].map((key) => [key, settings[key]])),
    daily_update_thread_message: contentToMrkdwn(settings.daily_update_thread_message),
    welcome_message_content: contentToMrkdwn(settings.welcome_message_content),
  };
}

/** decodeURIComponent that answers '' for a malformed escape instead of throwing. */
function safeDecode(value) {
  try {
    return decodeURIComponent(String(value));
  } catch {
    return '';
  }
}

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=');
    if (index === -1) {
      continue;
    }
    // A cookie value is attacker controlled, and a stray "%" made
    // decodeURIComponent throw, which turned every request from that browser
    // into a 500 until the cookie was cleared. Fall back to the raw value.
    const raw = part.slice(index + 1).trim();
    let value = raw;
    try {
      value = decodeURIComponent(raw);
    } catch {
      value = raw;
    }
    out[part.slice(0, index).trim()] = value;
  }
  return out;
}

function isSecure(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim();
  if (proto === 'https' || req.socket.encrypted) {
    return true;
  }
  // A proxy that does not forward the scheme would otherwise have the session
  // cookie go out without Secure on a site that is only ever served over https.
  return /^https:\/\//i.test(process.env.PUBLIC_URL || process.env.ASTERIA_PUBLIC_URL || '');
}
