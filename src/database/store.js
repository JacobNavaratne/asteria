import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs from 'sql.js';
import { summariseAttendance } from '../huddles/attendance.js';
import { parseParticipantHistory } from '../huddles/points.js';
import { isSlackUserId } from '../permissions.js';
import { DEFAULT_QUESTION_PROMPT } from '../services/ai.js';
import { neutralizeMentions } from '../utils/messages.js';
import { isValidTimeZone, normalizeTimeValue } from '../utils/time.js';
import {
  closeRemoteDatabase,
  loadRemoteSnapshot,
  remoteDatabaseConfigured,
  saveRemoteSnapshot,
} from './remote-store.js';

const DEFAULT_SETTINGS = {
  personal_channel_owner_id: '',
  personal_channel_id: '',
  timezone: 'UTC',
  bot_display_name: 'Asteria',
  daily_question_enabled: 1,
  daily_question_prompt: DEFAULT_QUESTION_PROMPT,
  daily_question_include_in_daily_update: 0,
  daily_question_send_time: '09:00',
  daily_question_reply_text: 'Reply to this message in a thread!',
  welcomer_enabled: 1,
  welcome_message_content: 'Welcome {user}! 🎉\n\nPlease make yourself at home.',
  rules_canvas_url: '',
  daily_update_ping_user_group_id: '',
  daily_update_thread_enabled: 0,
  daily_update_thread_message: ':thread: here please!!',
  daily_update_reminder_enabled: 1,
  daily_update_reminder_time: '17:00',
  home_assistant_url: '',
  home_assistant_token: '',
  home_assistant_steps_entity: '',
  updated_at: new Date().toISOString(),
};

/**
 * What a channel's daily messages look like before anybody sets them up: all
 * off. An empty timezone follows the general one.
 */
const DEFAULT_DAILY_SETTINGS = {
  timezone: '',
  daily_question_enabled: 0,
  daily_question_prompt: DEFAULT_QUESTION_PROMPT,
  daily_question_include_in_daily_update: 0,
  daily_question_send_time: '09:00',
  daily_question_reply_text: 'Reply to this message in a thread!',
  welcomer_enabled: 0,
  welcome_message_content: DEFAULT_SETTINGS.welcome_message_content,
  rules_canvas_url: '',
  daily_update_ping_user_group_id: '',
  daily_update_thread_enabled: 0,
  daily_update_thread_message: ':thread: here please!!',
  daily_update_reminder_enabled: 0,
  daily_update_reminder_time: '17:00',
};
const DAILY_SETTING_KEYS = Object.keys(DEFAULT_DAILY_SETTINGS);
const DAILY_BOOLEAN_KEYS = [
  'daily_question_enabled',
  'daily_question_include_in_daily_update',
  'welcomer_enabled',
  'daily_update_thread_enabled',
  'daily_update_reminder_enabled',
];

const DEFAULT_SYNC_SETTINGS = {
  enabled: 0,
  todoist_api_token: '',
  slack_list_id: '',
  todoist_project_name: 'Public Slack To Do List',
  notification_channel_id: '',
  poll_interval_seconds: 300,
  webhook_secret: '',
  updated_at: new Date().toISOString(),
};

function ensureDirectoryForFile(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function toBooleanInteger(value) {
  return value ? 1 : 0;
}

/**
 * Epoch seconds from whatever a timestamp column happens to hold.
 *
 * The two huddle tables disagree and both are load bearing: `huddle_members`
 * is written with epoch seconds from the tracker, while `huddles.last_seen_at`
 * is filled in by `CURRENT_TIMESTAMP`, which SQLite stores as `YYYY-MM-DD
 * HH:MM:SS` in UTC. Comparing the two directly in SQL puts every integer before
 * every string, so a mixed `MAX()` silently returns the wrong column. Read them
 * separately and normalise here instead.
 */
function toEpochSeconds(value) {
  if (value === null || value === undefined || value === '') {
    return 0;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const raw = String(value).trim();
  if (/^\d+$/.test(raw)) {
    return Number(raw);
  }
  const parsed = Date.parse(raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`);
  return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : 0;
}

function parseBoolean(value) {
  return value === 1 || value === '1' || value === true;
}

function parseStringList(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.filter((entry) => typeof entry === 'string' && entry) : [];
  } catch {
    return [];
  }
}

function parseJsonList(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function sanitizeSettingsPatch(patch, stored = {}) {
  const sanitizedPatch = { ...patch };

  if ('timezone' in sanitizedPatch) {
    const timezone = typeof sanitizedPatch.timezone === 'string' ? sanitizedPatch.timezone.trim() : '';
    // A zone Intl does not know gives the scheduler no local date at all, and
    // with no date nothing is ever due. Keep whatever was stored instead. The
    // column is NOT NULL, so the key cannot simply be dropped.
    if (timezone && isValidTimeZone(timezone)) {
      sanitizedPatch.timezone = timezone;
    } else {
      const kept = typeof stored.timezone === 'string' ? stored.timezone : '';
      sanitizedPatch.timezone = kept && isValidTimeZone(kept) ? kept : 'UTC';
    }
  }

  if ('bot_display_name' in sanitizedPatch) {
    sanitizedPatch.bot_display_name = String(sanitizedPatch.bot_display_name ?? '').trim() || 'Asteria';
  }

  if (sanitizedPatch.daily_question_send_time) {
    sanitizedPatch.daily_question_send_time = normalizeTimeValue(sanitizedPatch.daily_question_send_time, '09:00');
  }

  if (sanitizedPatch.daily_update_reminder_time) {
    sanitizedPatch.daily_update_reminder_time = normalizeTimeValue(sanitizedPatch.daily_update_reminder_time, '17:00');
  }

  if ('daily_question_prompt' in sanitizedPatch) {
    // 3000 is the most a Slack text input will take back as its starting
    // value. A longer prompt saved from the dashboard made the Daily Question
    // tab impossible to open.
    const trimmedPrompt = String(sanitizedPatch.daily_question_prompt ?? '')
      .trim()
      .slice(0, 3000);
    sanitizedPatch.daily_question_prompt = trimmedPrompt || DEFAULT_QUESTION_PROMPT;
  }

  for (const booleanKey of DAILY_BOOLEAN_KEYS) {
    if (booleanKey in sanitizedPatch) {
      sanitizedPatch[booleanKey] = toBooleanInteger(sanitizedPatch[booleanKey]);
    }
  }

  if (sanitizedPatch.daily_question_reply_text) {
    sanitizedPatch.daily_question_reply_text = String(sanitizedPatch.daily_question_reply_text).trim();
  }

  return sanitizedPatch;
}

function dailySettingsFrom(row, general) {
  const settings = {
    ...row,
    timezone: row.timezone || general.timezone,
    bot_display_name: general.bot_display_name,
    contact_user_id: row.contact_user_id || '',
  };
  for (const key of DAILY_BOOLEAN_KEYS) {
    settings[key] = parseBoolean(row[key]);
  }
  return settings;
}

function sanitizeSyncSettingsPatch(patch) {
  const sanitizedPatch = { ...patch };

  for (const textKey of [
    'todoist_api_token',
    'slack_list_id',
    'todoist_project_name',
    'notification_channel_id',
    'webhook_secret',
  ]) {
    if (textKey in sanitizedPatch) {
      sanitizedPatch[textKey] = String(sanitizedPatch[textKey] ?? '').trim();
    }
  }

  if ('todoist_project_name' in sanitizedPatch) {
    sanitizedPatch.todoist_project_name =
      sanitizedPatch.todoist_project_name || DEFAULT_SYNC_SETTINGS.todoist_project_name;
  }

  if ('enabled' in sanitizedPatch) {
    sanitizedPatch.enabled = toBooleanInteger(sanitizedPatch.enabled);
  }

  if ('poll_interval_seconds' in sanitizedPatch) {
    const parsedInterval = Number.parseInt(sanitizedPatch.poll_interval_seconds, 10);
    if (Number.isFinite(parsedInterval) && parsedInterval >= 15) {
      sanitizedPatch.poll_interval_seconds = parsedInterval;
    } else {
      sanitizedPatch.poll_interval_seconds = DEFAULT_SYNC_SETTINGS.poll_interval_seconds;
    }
  }

  return sanitizedPatch;
}

function bindAndFetchAll(database, sql, params = {}) {
  const statement = database.prepare(sql);
  try {
    statement.bind(normalizeParams(params));
    const rows = [];
    while (statement.step()) {
      rows.push(statement.getAsObject());
    }
    return rows;
  } finally {
    statement.free();
  }
}

function bindAndFetchOne(database, sql, params = {}) {
  return bindAndFetchAll(database, sql, params)[0] ?? null;
}

function bindAndRun(database, sql, params = {}) {
  const statement = database.prepare(sql);
  try {
    statement.bind(normalizeParams(params));
    while (statement.step()) {
      // consume the statement
    }
  } finally {
    statement.free();
  }
}

function getRowsChanged(database) {
  return bindAndFetchOne(database, 'SELECT changes() AS changes')?.changes ?? 0;
}

function parseOwnerIds(value) {
  if (Array.isArray(value)) {
    return value.filter((id) => typeof id === 'string' && id);
  }
  try {
    const parsed = JSON.parse(value ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id) : [];
  } catch {
    return [];
  }
}

/**
 * A pass-through question is { id, label, required }. Ids are positional
 * (`q1`, `q2`, …) and assigned when the owner saves the form, so a question can
 * be reworded without orphaning the answers people already sent.
 */
function normalizePassthroughQuestions(questions) {
  if (!Array.isArray(questions)) {
    return [];
  }
  return questions
    .map((entry, index) => {
      const label = typeof entry === 'string' ? entry : entry?.label;
      if (typeof label !== 'string' || !label.trim()) {
        return null;
      }
      return {
        id: typeof entry === 'object' && typeof entry.id === 'string' && entry.id ? entry.id : `q${index + 1}`,
        label: label.trim().slice(0, 150),
        required: typeof entry === 'object' ? Boolean(entry.required) : false,
      };
    })
    .filter(Boolean)
    .slice(0, 10);
}

function parsePassthroughQuestions(value) {
  if (Array.isArray(value)) {
    return normalizePassthroughQuestions(value);
  }
  try {
    return normalizePassthroughQuestions(JSON.parse(value ?? '[]'));
  } catch {
    return [];
  }
}

function parsePassthroughAnswers(value) {
  if (Array.isArray(value)) {
    return value;
  }
  try {
    const parsed = JSON.parse(value ?? '[]');
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((entry) => entry && typeof entry.question === 'string')
      .map((entry) => ({ question: entry.question, answer: String(entry.answer ?? '') }));
  } catch {
    return [];
  }
}

function safeCount(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? Math.floor(numeric) : 0;
}

function mapHuddleFmSession(row) {
  return {
    sessionId: row.session_id || '',
    huddleId: row.huddle_id || '',
    channelId: row.channel_id || '',
    messageTs: row.message_ts || '',
    endedAt: safeCount(row.ended_at),
    reason: row.reason || '',
    hostUserId: row.host_user_id || '',
    hostLabel: row.host_label || '',
    listeningSeconds: safeCount(row.listening_seconds),
    watchingSeconds: safeCount(row.watching_seconds),
    songsPlayed: safeCount(row.songs_played),
    requestedSongs: safeCount(row.requested_songs),
    autoplaySongs: safeCount(row.autoplay_songs),
    autoplayPercent: safeCount(row.autoplay_percent),
    uniqueArtists: safeCount(row.unique_artists),
    topRequesterId: row.top_requester_id || '',
    topRequesterCount: safeCount(row.top_requester_count),
    topArtist: row.top_artist || '',
    topArtistCount: safeCount(row.top_artist_count),
    longestSongTitle: row.longest_song_title || '',
    longestSongArtist: row.longest_song_artist || '',
    longestSongSeconds: safeCount(row.longest_song_seconds),
    averageSongSeconds: safeCount(row.average_song_seconds),
  };
}

function mapHuddleFmSong(row) {
  return {
    sessionId: row.session_id || '',
    huddleId: row.huddle_id || '',
    channelId: row.channel_id || '',
    position: safeCount(row.position),
    title: row.title || '',
    artist: row.artist || '',
    requesterId: row.requester_id || '',
    autoplay: Number(row.autoplay) === 1 ? 1 : 0,
  };
}

function normalizeParams(params) {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => {
      if (key.startsWith('$') || key.startsWith(':') || key.startsWith('@')) {
        return [key, value];
      }

      return [`$${key}`, value];
    }),
  );
}

export async function createStore(databasePath, options = {}) {
  ensureDirectoryForFile(databasePath);

  const sqlJsDistDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../node_modules/sql.js/dist');
  const SQL = await initSqlJs({
    locateFile: (fileName) => path.join(sqlJsDistDir, fileName),
  });

  let databaseBytes = null;
  if (remoteDatabaseConfigured()) {
    // On Orchard the durable copy lives in managed Postgres. The local file is
    // only a cache; the Postgres snapshot always wins on boot. If the remote
    // copy cannot be read we must not silently start empty and overwrite it.
    let snapshot = null;
    try {
      snapshot = await loadRemoteSnapshot('sqlite');
    } catch (error) {
      throw new Error(`Could not load the Asteria database snapshot from Postgres: ${error?.message || error}`);
    }
    if (snapshot) {
      databaseBytes = snapshot;
    } else if (fs.existsSync(databasePath)) {
      databaseBytes = fs.readFileSync(databasePath);
    } else {
      throw new Error('Orchard Postgres has no Asteria database snapshot yet; upload one before starting the bot');
    }
  } else if (fs.existsSync(databasePath)) {
    databaseBytes = fs.readFileSync(databasePath);
  }
  if (databaseBytes && databaseBytes.length === 0) {
    // An empty file is not a new database, it is one that lost its contents.
    // sql.js would open it as a blank database without a word, so say so.
    console.warn(`[store] ${databasePath} exists but is empty. Starting from a blank database.`);
  }
  const database = databaseBytes?.length ? new SQL.Database(databaseBytes) : new SQL.Database();

  database.exec(`
    CREATE TABLE IF NOT EXISTS app_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      personal_channel_owner_id TEXT NOT NULL DEFAULT '',
      personal_channel_id TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT 'UTC',
      bot_display_name TEXT NOT NULL DEFAULT 'Asteria',
      -- Members the owner has made admins.
      admin_ids TEXT NOT NULL DEFAULT '[]',
      -- Target ids the super admin has switched off. Empty means every target
      -- in the pool is eligible when a huddle draws one.
      disabled_targets TEXT NOT NULL DEFAULT '[]',
      -- JSON map of feature switches: wrapped, feedback, publicProfiles,
      -- joinPrompt, publicLeaderboard.
      feature_flags TEXT NOT NULL DEFAULT '{}',
      -- Mention AI settings.
      ai_enabled INTEGER NOT NULL DEFAULT 1,
      ai_model TEXT NOT NULL DEFAULT 'qwen/qwen4-35b-a3b',
      ai_access_mode TEXT NOT NULL DEFAULT 'all',
      ai_allowed_users TEXT NOT NULL DEFAULT '[]',
      daily_question_enabled INTEGER NOT NULL DEFAULT 1,
      daily_question_prompt TEXT NOT NULL DEFAULT '',
      daily_question_include_in_daily_update INTEGER NOT NULL DEFAULT 0,
      daily_question_send_time TEXT NOT NULL DEFAULT '09:00',
      daily_question_reply_text TEXT NOT NULL DEFAULT 'Reply to this message in a thread!',
      welcomer_enabled INTEGER NOT NULL DEFAULT 1,
      welcome_message_content TEXT NOT NULL DEFAULT 'Welcome {user}! 🎉\n\nPlease make yourself at home.',
      rules_canvas_url TEXT NOT NULL DEFAULT '',
      daily_update_ping_user_group_id TEXT NOT NULL DEFAULT '',
      daily_update_thread_enabled INTEGER NOT NULL DEFAULT 0,
      daily_update_thread_message TEXT NOT NULL DEFAULT ':thread: here please!!',
      daily_update_reminder_enabled INTEGER NOT NULL DEFAULT 1,
      daily_update_reminder_time TEXT NOT NULL DEFAULT '17:00',
      home_assistant_url TEXT NOT NULL DEFAULT '',
      home_assistant_token TEXT NOT NULL DEFAULT '',
      home_assistant_steps_entity TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Last Slack status we saw for the owner, so the scheduler can tell when
    -- they update it and post a notification once for each change.
    CREATE TABLE IF NOT EXISTS owner_status_state (
      owner_id TEXT PRIMARY KEY,
      status_text TEXT NOT NULL DEFAULT '',
      status_emoji TEXT NOT NULL DEFAULT '',
      status_expiration INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- OpenCode spend reported from the OpenCode plugin. One row per local day
    -- holds the latest total; each positive change is also kept as an event so
    -- the dashboard can show when money was spent.
    CREATE TABLE IF NOT EXISTS opencode_usage_days (
      day TEXT PRIMARY KEY,
      cost_usd REAL NOT NULL DEFAULT 0,
      tokens TEXT NOT NULL DEFAULT '{}',
      sessions INTEGER NOT NULL DEFAULT 0,
      models TEXT NOT NULL DEFAULT '[]',
      reported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS opencode_spend_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day TEXT NOT NULL,
      amount_usd REAL NOT NULL DEFAULT 0,
      day_total_usd REAL NOT NULL DEFAULT 0,
      model TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_opencode_spend_day ON opencode_spend_events(day);

    -- Who wants to be pinged when a huddle starts in a channel, how they want
    -- to be told (thread mention, DM, or both) and any custom message.
    CREATE TABLE IF NOT EXISTS huddle_subscriptions (
      user_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'thread',
      message TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, channel_id)
    );

    CREATE INDEX IF NOT EXISTS idx_huddle_subscriptions_channel ON huddle_subscriptions(channel_id);

    -- Daily messages, one row per channel that has set any up. The matching
    -- columns in app_settings are from when only one channel had them; they are
    -- copied here once and not read again.
    CREATE TABLE IF NOT EXISTS channel_daily_settings (
      channel_id TEXT PRIMARY KEY,
      timezone TEXT NOT NULL,
      daily_question_enabled INTEGER NOT NULL,
      daily_question_prompt TEXT NOT NULL,
      daily_question_include_in_daily_update INTEGER NOT NULL,
      daily_question_send_time TEXT NOT NULL,
      daily_question_reply_text TEXT NOT NULL,
      welcomer_enabled INTEGER NOT NULL,
      welcome_message_content TEXT NOT NULL,
      rules_canvas_url TEXT NOT NULL,
      daily_update_ping_user_group_id TEXT NOT NULL,
      daily_update_thread_enabled INTEGER NOT NULL,
      daily_update_thread_message TEXT NOT NULL,
      daily_update_reminder_enabled INTEGER NOT NULL,
      daily_update_reminder_time TEXT NOT NULL,
      -- Who switched the question or the reminder on. The bot DMs them about
      -- it and nobody else: people complained about DMs they never asked for.
      contact_user_id TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Who has been asked to join the backstage channel, so nobody is asked twice.
    CREATE TABLE IF NOT EXISTS backstage_asks (
      user_id TEXT PRIMARY KEY,
      asked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS channel_daily_drafts (
      channel_id TEXT PRIMARY KEY,
      main_update_text TEXT NOT NULL DEFAULT '',
      song_text TEXT NOT NULL DEFAULT '',
      event_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- The single shared draft from before, kept only to be copied.
    CREATE TABLE IF NOT EXISTS daily_update_drafts (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      main_update_text TEXT NOT NULL DEFAULT '',
      song_text TEXT NOT NULL DEFAULT '',
      event_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS daily_update_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sent_at_utc TEXT NOT NULL,
      local_date TEXT NOT NULL,
      message_ts TEXT NOT NULL,
      thread_ts TEXT,
      main_update_text TEXT NOT NULL,
      song_text TEXT NOT NULL DEFAULT '',
      event_text TEXT NOT NULL DEFAULT '',
      question_text TEXT NOT NULL DEFAULT '',
      user_group_id TEXT NOT NULL DEFAULT '',
      sent_by_user_id TEXT NOT NULL DEFAULT '',
      channel_id TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS daily_question_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      local_date TEXT NOT NULL,
      question_text TEXT NOT NULL,
      topics_json TEXT NOT NULL,
      tone TEXT NOT NULL,
      custom_instructions TEXT NOT NULL DEFAULT '',
      question_hash TEXT NOT NULL,
      message_ts TEXT,
      generated_at_utc TEXT NOT NULL,
      sent_at_utc TEXT,
      channel_id TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS scheduled_job_runs (
      job_name TEXT NOT NULL,
      local_date TEXT NOT NULL,
      status TEXT NOT NULL,
      claimed_at_utc TEXT NOT NULL,
      completed_at_utc TEXT,
      error_text TEXT,
      payload_json TEXT NOT NULL DEFAULT '{}',
      PRIMARY KEY (job_name, local_date)
    );

    CREATE TABLE IF NOT EXISTS welcome_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_ts TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      sent_at_utc TEXT NOT NULL,
      message_ts TEXT NOT NULL,
      UNIQUE(event_ts, channel_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS group_opt_outs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      user_group_id TEXT NOT NULL,
      opted_out_at_utc TEXT NOT NULL,
      UNIQUE(user_id, user_group_id)
    );

    CREATE TABLE IF NOT EXISTS sync_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      enabled INTEGER NOT NULL DEFAULT 0,
      todoist_api_token TEXT NOT NULL DEFAULT '',
      slack_list_id TEXT NOT NULL DEFAULT '',
      todoist_project_name TEXT NOT NULL DEFAULT 'Public Slack To Do List',
      notification_channel_id TEXT NOT NULL DEFAULT '',
      poll_interval_seconds INTEGER NOT NULL DEFAULT 300,
      webhook_secret TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sync_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slack_item_id TEXT NOT NULL,
      todoist_task_id TEXT NOT NULL,
      last_synced_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      added_by TEXT NOT NULL DEFAULT '',
      is_completed INTEGER NOT NULL DEFAULT 0,
      name_hash TEXT NOT NULL DEFAULT '',
      UNIQUE(slack_item_id),
      UNIQUE(todoist_task_id)
    );

    CREATE TABLE IF NOT EXISTS huddles (
      call_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL DEFAULT '',
      channel_name TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT '',
      started_at INTEGER NOT NULL DEFAULT 0,
      ended_at INTEGER,
      thread_root_ts TEXT NOT NULL DEFAULT '',
      participant_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'active',
      last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS huddle_members (
      call_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      first_seen_at INTEGER,
      last_seen_at INTEGER,
      is_in INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (call_id, user_id)
    );

    -- One row per stretch of time somebody was actually in a huddle.
    --
    -- huddle_members only keeps a single (first_seen_at, last_seen_at) pair per
    -- person, which silently assumes they never left: rejoining overwrote the
    -- leave and the gap was destroyed, so a 58 second appearance was billed as
    -- 182 minutes. Intervals keep the gaps, and attendance is their sum.
    CREATE TABLE IF NOT EXISTS huddle_attendance (
      call_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      joined_at INTEGER NOT NULL,
      left_at INTEGER,
      -- 1 when we filled the leave time in ourselves because Slack never sent
      -- one. The span is a ceiling, not a measurement, so it is never awarded
      -- as points and never counted as proven.
      inferred INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (call_id, user_id, joined_at)
    );

    -- Frozen copy of the leaderboard as it stood before attendance was
    -- recomputed from real intervals, so the old totals can still be audited.
    CREATE TABLE IF NOT EXISTS huddle_leaderboard_v1 (
      user_id TEXT PRIMARY KEY,
      points INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS huddle_user_state (
      user_id TEXT PRIMARY KEY,
      call_id TEXT NOT NULL DEFAULT '',
      is_in INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS huddle_leaderboard (
      user_id TEXT PRIMARY KEY,
      points INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS huddle_channel_points (
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      points INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (channel_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS dashboard_sessions (
      token TEXT PRIMARY KEY,
      slack_user_id TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS dashboard_users (
      slack_user_id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL DEFAULT '',
      leaderboard_opt_in INTEGER NOT NULL DEFAULT 1,
      theme TEXT NOT NULL DEFAULT 'gruvbox',
      join_prompt_done INTEGER NOT NULL DEFAULT 0,
      hackclub_id TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      slack_username TEXT NOT NULL DEFAULT '',
      username TEXT NOT NULL DEFAULT '',
      profile_public INTEGER NOT NULL DEFAULT 0,
      banned INTEGER NOT NULL DEFAULT 0,
      is_bot INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS magic_links (
      token TEXT PRIMARY KEY,
      slack_user_id TEXT NOT NULL,
      purpose TEXT NOT NULL DEFAULT 'dashboard',
      expires_at INTEGER NOT NULL DEFAULT 0,
      used_at INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      page TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      admin_reply TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS manual_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      points INTEGER NOT NULL DEFAULT 0,
      reason TEXT NOT NULL DEFAULT '',
      huddle_id TEXT NOT NULL DEFAULT '',
      channel_id TEXT NOT NULL DEFAULT '',
      awarded_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_manual_points_user ON manual_points(user_id);

    -- Configurable bot triggers. Each row owns a set of trigger words, where
    -- they are allowed to fire, and the list of responses to choose from.
    CREATE TABLE IF NOT EXISTS bot_triggers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL DEFAULT '',
      trigger_words TEXT NOT NULL DEFAULT '[]',
      scope TEXT NOT NULL DEFAULT 'anywhere',
      match_mode TEXT NOT NULL DEFAULT 'contains',
      response_choices TEXT NOT NULL DEFAULT '[]',
      enabled INTEGER NOT NULL DEFAULT 1,
      uses INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Per-channel on/off for one configured trigger. A row here overrides that
    -- trigger's own "enabled" for this channel only, so a manager can silence
    -- one trigger without turning off every other trigger in the channel.
    -- A missing row means "whatever the trigger itself says".
    CREATE TABLE IF NOT EXISTS channel_trigger_overrides (
      channel_id TEXT NOT NULL,
      trigger_id INTEGER NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (channel_id, trigger_id)
    );

    CREATE TABLE IF NOT EXISTS huddle_channels (
      channel_id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      auto_replies INTEGER NOT NULL DEFAULT 1,
      restrict_triggers INTEGER NOT NULL DEFAULT 0,
      owner_ids TEXT NOT NULL DEFAULT '[]',
      paused_until INTEGER NOT NULL DEFAULT 0,
      -- 0 = the channel is public, 1 = private, -1 = we have not been told yet.
      -- Anything other than 0 is treated as private, so an unanswered Slack
      -- lookup hides detail rather than publishing a private channel.
      is_private INTEGER NOT NULL DEFAULT -1,
      -- When on, the bot posts only the one line summary and leaves the detail
      -- on the huddle's own page.
      condensed_review INTEGER NOT NULL DEFAULT 0,
      -- The super admin can switch the bot off entirely for a channel. While
      -- banned it does not track huddles, reply or run triggers there.
      bot_banned INTEGER NOT NULL DEFAULT 0,
      -- 1 once the manager list has been set by anyone, a person or the one
      -- automatic seed. After that the seed never runs again, so removing the
      -- last manager stays removed.
      owners_seeded INTEGER NOT NULL DEFAULT 0,
      -- The channel manager's master switch for the configurable trigger words
      -- and their responses. Off means handleCustomTriggers stays silent here;
      -- channel_trigger_overrides then only decides the details while it is on.
      triggers_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Why each person got the points they got, per huddle.
    --
    -- huddle_leaderboard only ever held a running total, which made it
    -- impossible to answer "why does this person have 808 points" or to show the
    -- breakdown on a huddle's own page. Reasons are kept as written by
    -- computeHuddlePoints ("12m", "rank 1", "longest message") so the wording
    -- on the page is the wording the rules produced.
    CREATE TABLE IF NOT EXISTS huddle_awards (
      huddle_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      channel_id TEXT NOT NULL DEFAULT '',
      points INTEGER NOT NULL DEFAULT 0,
      reasons TEXT NOT NULL DEFAULT '[]',
      awarded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (huddle_id, user_id)
    );

    -- The target a huddle played, and who hit it. Stored rather than recomputed
    -- because the target pool can change: a page opened next year has to show
    -- what was actually awarded, not what today's pool would pick.
    CREATE TABLE IF NOT EXISTS huddle_targets (
      huddle_id TEXT PRIMARY KEY,
      target_id TEXT NOT NULL DEFAULT '',
      label TEXT NOT NULL DEFAULT '',
      blurb TEXT NOT NULL DEFAULT '',
      winners TEXT NOT NULL DEFAULT '[]',
      value REAL,
      fell_back INTEGER NOT NULL DEFAULT 0,
      resolved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- HuddleFM can join and leave a huddle several times. Every recap message it
    -- posts is one session; the songs are stored separately so requester and
    -- artist leaderboards can be queried without reparsing Slack messages.
    CREATE TABLE IF NOT EXISTS huddlefm_sessions (
      session_id TEXT PRIMARY KEY,
      huddle_id TEXT NOT NULL,
      channel_id TEXT NOT NULL DEFAULT '',
      message_ts TEXT NOT NULL DEFAULT '',
      ended_at INTEGER NOT NULL DEFAULT 0,
      reason TEXT NOT NULL DEFAULT '',
      host_user_id TEXT NOT NULL DEFAULT '',
      host_label TEXT NOT NULL DEFAULT '',
      listening_seconds INTEGER NOT NULL DEFAULT 0,
      watching_seconds INTEGER NOT NULL DEFAULT 0,
      songs_played INTEGER NOT NULL DEFAULT 0,
      requested_songs INTEGER NOT NULL DEFAULT 0,
      autoplay_songs INTEGER NOT NULL DEFAULT 0,
      autoplay_percent INTEGER NOT NULL DEFAULT 0,
      unique_artists INTEGER NOT NULL DEFAULT 0,
      top_requester_id TEXT NOT NULL DEFAULT '',
      top_requester_count INTEGER NOT NULL DEFAULT 0,
      top_artist TEXT NOT NULL DEFAULT '',
      top_artist_count INTEGER NOT NULL DEFAULT 0,
      longest_song_title TEXT NOT NULL DEFAULT '',
      longest_song_artist TEXT NOT NULL DEFAULT '',
      longest_song_seconds INTEGER NOT NULL DEFAULT 0,
      average_song_seconds INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS huddlefm_songs (
      session_id TEXT NOT NULL,
      huddle_id TEXT NOT NULL,
      channel_id TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      artist TEXT NOT NULL DEFAULT '',
      requester_id TEXT NOT NULL DEFAULT '',
      autoplay INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (session_id, position)
    );

    CREATE TABLE IF NOT EXISTS huddlefm_synced (
      huddle_id TEXT PRIMARY KEY,
      synced_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      sessions_found INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_huddles_channel_started ON huddles(channel_id, started_at);
    CREATE INDEX IF NOT EXISTS idx_huddles_started ON huddles(started_at);
    CREATE INDEX IF NOT EXISTS idx_huddle_awards_user ON huddle_awards(user_id);
    CREATE INDEX IF NOT EXISTS idx_huddle_awards_channel ON huddle_awards(channel_id);
    CREATE INDEX IF NOT EXISTS idx_huddlefm_sessions_huddle ON huddlefm_sessions(huddle_id);
    CREATE INDEX IF NOT EXISTS idx_huddlefm_sessions_channel ON huddlefm_sessions(channel_id);
    CREATE INDEX IF NOT EXISTS idx_huddlefm_songs_huddle ON huddlefm_songs(huddle_id);
    CREATE INDEX IF NOT EXISTS idx_huddlefm_songs_requester ON huddlefm_songs(requester_id);
    CREATE INDEX IF NOT EXISTS idx_huddlefm_songs_artist ON huddlefm_songs(artist);

    CREATE TABLE IF NOT EXISTS trigger_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- A channel people can ask to be let into, plus the questions they have to
    -- answer first. The questions live here rather than in app_settings because
    -- every channel gets its own form, and the owner edits them one at a time.
    CREATE TABLE IF NOT EXISTS passthrough_channels (
      channel_id TEXT PRIMARY KEY,
      label TEXT NOT NULL DEFAULT '',
      -- JSON array of { id, label, required }. Kept as JSON because a form is
      -- read and written whole, never queried by question.
      questions TEXT NOT NULL DEFAULT '[]',
      -- Where a request is announced. Empty means the personal channel.
      main_channel_id TEXT NOT NULL DEFAULT '',
      -- The message carrying the "request access" button, so it can be edited
      -- in place instead of piling up a new one every time the owner saves.
      anchor_ts TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS passthrough_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      -- JSON array of { question, answer }, in the order the form asked them.
      answers TEXT NOT NULL DEFAULT '[]',
      main_channel_id TEXT NOT NULL DEFAULT '',
      -- The announcement in the main channel, and the thread under it.
      message_ts TEXT NOT NULL DEFAULT '',
      thread_ts TEXT NOT NULL DEFAULT '',
      -- The message carrying the two vote buttons.
      vote_ts TEXT NOT NULL DEFAULT '',
      -- The message carrying the owner-only approve/deny buttons, so a decision
      -- can be stamped onto it afterwards.
      decision_ts TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      -- When the owner said yes or no. A denial starts the waiting period, so
      -- this has to be a real timestamp rather than only a status.
      decided_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Who voted is stored so nobody can vote twice, and never rendered: the
    -- tally is the only thing that leaves this table.
    CREATE TABLE IF NOT EXISTS passthrough_votes (
      request_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      vote TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (request_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_passthrough_requests_thread ON passthrough_requests(thread_ts);
    CREATE INDEX IF NOT EXISTS idx_passthrough_requests_channel ON passthrough_requests(channel_id);
  `);

  const existingSettingColumns = bindAndFetchAll(database, 'PRAGMA table_info(app_settings)').map(
    (column) => column.name,
  );
  if (!existingSettingColumns.includes('bot_display_name')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN bot_display_name TEXT NOT NULL DEFAULT 'Asteria'");
  }
  if (!existingSettingColumns.includes('admin_ids')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN admin_ids TEXT NOT NULL DEFAULT '[]'");
  }
  // The old view-only role. Nobody on that list becomes an admin by default:
  // it gave read access only, so each person has to be promoted on purpose.
  if (existingSettingColumns.includes('fake_admin_ids')) {
    try {
      bindAndRun(database, 'ALTER TABLE app_settings DROP COLUMN fake_admin_ids');
    } catch {
      bindAndRun(database, "UPDATE app_settings SET fake_admin_ids = '[]'");
    }
  }
  if (!existingSettingColumns.includes('daily_question_prompt')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN daily_question_prompt TEXT NOT NULL DEFAULT ''");
    bindAndRun(
      database,
      "UPDATE app_settings SET daily_question_prompt = $prompt WHERE daily_question_prompt = '' OR daily_question_prompt IS NULL",
      { prompt: DEFAULT_QUESTION_PROMPT },
    );
  }
  if (!existingSettingColumns.includes('home_assistant_url')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN home_assistant_url TEXT NOT NULL DEFAULT ''");
  }
  if (!existingSettingColumns.includes('home_assistant_token')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN home_assistant_token TEXT NOT NULL DEFAULT ''");
  }
  if (!existingSettingColumns.includes('home_assistant_steps_entity')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN home_assistant_steps_entity TEXT NOT NULL DEFAULT ''");
  }

  if (!existingSettingColumns.includes('daily_moved')) {
    bindAndRun(database, 'ALTER TABLE app_settings ADD COLUMN daily_moved INTEGER NOT NULL DEFAULT 0');
  }
  for (const table of ['daily_update_history', 'daily_question_history']) {
    const columns = bindAndFetchAll(database, `PRAGMA table_info(${table})`).map((column) => column.name);
    if (!columns.includes('channel_id')) {
      bindAndRun(database, `ALTER TABLE ${table} ADD COLUMN channel_id TEXT NOT NULL DEFAULT ''`);
    }
  }

  const huddleColumns = bindAndFetchAll(database, 'PRAGMA table_info(huddles)').map((column) => column.name);
  if (!huddleColumns.includes('last_reply_ts')) {
    bindAndRun(database, "ALTER TABLE huddles ADD COLUMN last_reply_ts TEXT NOT NULL DEFAULT ''");
  }

  const triggerLogColumns = bindAndFetchAll(database, 'PRAGMA table_info(trigger_log)').map((column) => column.name);
  if (!triggerLogColumns.includes('channel_id')) {
    bindAndRun(database, "ALTER TABLE trigger_log ADD COLUMN channel_id TEXT NOT NULL DEFAULT ''");
  }

  // The decision message and the waiting period after a denial landed after the
  // pass-through tables were first created, so live databases need them added.
  const requestColumns = bindAndFetchAll(database, 'PRAGMA table_info(passthrough_requests)').map(
    (column) => column.name,
  );
  if (!requestColumns.includes('decision_ts')) {
    bindAndRun(database, "ALTER TABLE passthrough_requests ADD COLUMN decision_ts TEXT NOT NULL DEFAULT ''");
  }
  if (!requestColumns.includes('decided_at')) {
    bindAndRun(database, "ALTER TABLE passthrough_requests ADD COLUMN decided_at TEXT NOT NULL DEFAULT ''");
  }

  // Per-account appearance, identity, moderation and prompt state landed after
  // the first release, so older databases need the columns added.
  const dashboardUserColumns = bindAndFetchAll(database, 'PRAGMA table_info(dashboard_users)').map(
    (column) => column.name,
  );
  const dashboardUserMigrations = [
    ['theme', "ALTER TABLE dashboard_users ADD COLUMN theme TEXT NOT NULL DEFAULT 'gruvbox'"],
    ['join_prompt_done', 'ALTER TABLE dashboard_users ADD COLUMN join_prompt_done INTEGER NOT NULL DEFAULT 0'],
    ['hackclub_id', "ALTER TABLE dashboard_users ADD COLUMN hackclub_id TEXT NOT NULL DEFAULT ''"],
    ['email', "ALTER TABLE dashboard_users ADD COLUMN email TEXT NOT NULL DEFAULT ''"],
    ['slack_username', "ALTER TABLE dashboard_users ADD COLUMN slack_username TEXT NOT NULL DEFAULT ''"],
    ['username', "ALTER TABLE dashboard_users ADD COLUMN username TEXT NOT NULL DEFAULT ''"],
    ['profile_public', 'ALTER TABLE dashboard_users ADD COLUMN profile_public INTEGER NOT NULL DEFAULT 0'],
    ['banned', 'ALTER TABLE dashboard_users ADD COLUMN banned INTEGER NOT NULL DEFAULT 0'],
    ['is_bot', 'ALTER TABLE dashboard_users ADD COLUMN is_bot INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [column, sql] of dashboardUserMigrations) {
    if (!dashboardUserColumns.includes(column)) {
      bindAndRun(database, sql);
    }
  }
  // Per-person permission lists, replaced by the admin role.
  if (dashboardUserColumns.includes('permissions')) {
    bindAndRun(database, 'ALTER TABLE dashboard_users DROP COLUMN permissions');
  }
  bindAndRun(
    database,
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_dashboard_users_username ON dashboard_users(username) WHERE username != ''",
  );
  if (!existingSettingColumns.includes('disabled_targets')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN disabled_targets TEXT NOT NULL DEFAULT '[]'");
  }
  if (!existingSettingColumns.includes('feature_flags')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN feature_flags TEXT NOT NULL DEFAULT '{}'");
  }
  if (!existingSettingColumns.includes('ai_enabled')) {
    bindAndRun(database, 'ALTER TABLE app_settings ADD COLUMN ai_enabled INTEGER NOT NULL DEFAULT 1');
  }
  if (!existingSettingColumns.includes('ai_model')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN ai_model TEXT NOT NULL DEFAULT 'qwen/qwen4-35b-a3b'");
  }
  if (!existingSettingColumns.includes('ai_access_mode')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN ai_access_mode TEXT NOT NULL DEFAULT 'all'");
  }
  if (!existingSettingColumns.includes('ai_allowed_users')) {
    bindAndRun(database, "ALTER TABLE app_settings ADD COLUMN ai_allowed_users TEXT NOT NULL DEFAULT '[]'");
  }

  // Added after the first release, so existing databases need them backfilled.
  // is_private defaults to -1 (unknown) rather than 0, because guessing "public"
  // for a channel we have not checked would publish a private channel's detail.
  const huddleChannelColumns = bindAndFetchAll(database, 'PRAGMA table_info(huddle_channels)').map(
    (column) => column.name,
  );
  if (!huddleChannelColumns.includes('is_private')) {
    bindAndRun(database, 'ALTER TABLE huddle_channels ADD COLUMN is_private INTEGER NOT NULL DEFAULT -1');
  }
  if (!huddleChannelColumns.includes('condensed_review')) {
    bindAndRun(database, 'ALTER TABLE huddle_channels ADD COLUMN condensed_review INTEGER NOT NULL DEFAULT 0');
  }
  if (!huddleChannelColumns.includes('bot_banned')) {
    bindAndRun(database, 'ALTER TABLE huddle_channels ADD COLUMN bot_banned INTEGER NOT NULL DEFAULT 0');
  }
  if (!huddleChannelColumns.includes('owners_seeded')) {
    bindAndRun(database, 'ALTER TABLE huddle_channels ADD COLUMN owners_seeded INTEGER NOT NULL DEFAULT 0');
    // A channel that already has managers has been set up; leave it be.
    bindAndRun(database, "UPDATE huddle_channels SET owners_seeded = 1 WHERE owner_ids NOT IN ('', '[]')");
  }
  // Default 1 keeps every existing channel exactly as loud as it is today; the
  // manager switches it off from the channel settings.
  if (!huddleChannelColumns.includes('triggers_enabled')) {
    bindAndRun(database, 'ALTER TABLE huddle_channels ADD COLUMN triggers_enabled INTEGER NOT NULL DEFAULT 1');
  }

  // Indexes for the queries the timers run every 30 and 60 seconds, which were
  // all full scans of huddles. Created down here, after the column migrations,
  // so an old database has every column they name. The three dropped ones each
  // repeated the leading column of their table's primary key.
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_huddles_status_started ON huddles(status, started_at);
    CREATE INDEX IF NOT EXISTS idx_huddles_thread_root ON huddles(thread_root_ts);
    CREATE INDEX IF NOT EXISTS idx_huddle_members_user ON huddle_members(user_id);
    DROP INDEX IF EXISTS idx_huddle_members_call;
    DROP INDEX IF EXISTS idx_huddle_attendance_call;
    DROP INDEX IF EXISTS idx_passthrough_votes_request;
  `);

  bindAndRun(
    database,
    `
    INSERT OR IGNORE INTO app_settings (
      id,
      personal_channel_owner_id,
      personal_channel_id,
      timezone,
      bot_display_name,
      daily_question_enabled,
      daily_question_prompt,
      daily_question_include_in_daily_update,
      daily_question_send_time,
      daily_question_reply_text,
      welcomer_enabled,
      welcome_message_content,
      rules_canvas_url,
      daily_update_ping_user_group_id,
      daily_update_thread_enabled,
      daily_update_thread_message,
      daily_update_reminder_enabled,
      daily_update_reminder_time,
      home_assistant_url,
      home_assistant_token,
      home_assistant_steps_entity,
      updated_at
    ) VALUES (
      1,
      $personal_channel_owner_id,
      $personal_channel_id,
      $timezone,
      $bot_display_name,
      $daily_question_enabled,
      $daily_question_prompt,
      $daily_question_include_in_daily_update,
      $daily_question_send_time,
      $daily_question_reply_text,
      $welcomer_enabled,
      $welcome_message_content,
      $rules_canvas_url,
      $daily_update_ping_user_group_id,
      $daily_update_thread_enabled,
      $daily_update_thread_message,
      $daily_update_reminder_enabled,
      $daily_update_reminder_time,
      $home_assistant_url,
      $home_assistant_token,
      $home_assistant_steps_entity,
      $updated_at
    )
  `,
    DEFAULT_SETTINGS,
  );

  bindAndRun(
    database,
    `
    INSERT OR IGNORE INTO daily_update_drafts (id, main_update_text, song_text, event_text, created_at, updated_at)
    VALUES (1, '', '', '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `,
  );

  bindAndRun(
    database,
    `
    INSERT OR IGNORE INTO sync_settings (
      id,
      enabled,
      todoist_api_token,
      slack_list_id,
      todoist_project_name,
      notification_channel_id,
      poll_interval_seconds,
      webhook_secret,
      updated_at
    ) VALUES (
      1,
      $enabled,
      $todoist_api_token,
      $slack_list_id,
      $todoist_project_name,
      $notification_channel_id,
      $poll_interval_seconds,
      $webhook_secret,
      $updated_at
    )
  `,
    DEFAULT_SYNC_SETTINGS,
  );
  const syncSettingsSeedAppliedThisBoot = getRowsChanged(database) > 0;

  let remotePending = null;
  let remoteBusy = false;
  let remoteRetryTimer = null;

  async function pumpRemote() {
    if (remoteBusy) {
      return;
    }
    remoteBusy = true;
    try {
      while (remotePending) {
        const bytes = remotePending;
        remotePending = null;
        try {
          await saveRemoteSnapshot('sqlite', bytes);
        } catch (error) {
          console.error('[store] could not save the Postgres snapshot:', error?.message || error);
          if (!remotePending) {
            remotePending = bytes;
          }
          remoteRetryTimer = setTimeout(() => {
            remoteRetryTimer = null;
            void pumpRemote();
          }, 2000);
          remoteRetryTimer.unref?.();
          break;
        }
      }
    } finally {
      remoteBusy = false;
      if (remotePending && !remoteRetryTimer) {
        void pumpRemote();
      }
    }
  }

  async function drainRemote(maxWaitMs = 15000) {
    const startedAt = Date.now();
    while ((remoteBusy || remotePending) && Date.now() - startedAt < maxWaitMs) {
      if (remoteRetryTimer) {
        clearTimeout(remoteRetryTimer);
        remoteRetryTimer = null;
      }
      if (!remoteBusy && remotePending) {
        await pumpRemote();
      } else {
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    }
  }

  // sql.js keeps the whole database in memory, so saving means serialising all
  // of it. Writes mark the database dirty and one export covers everything that
  // changed inside the window. persistDelayMs = 0 (the default, used by tests
  // and one-off scripts) writes before the call returns.
  const persistDelayMs = Math.max(0, Number(options.persistDelayMs) || 0);
  const syncToDisk = options.fsync ?? persistDelayMs > 0;
  // Written through to the real file when the path is a link to it. Renaming
  // a new file over the path would replace the link and leave its target stale.
  let targetPath = databasePath;
  try {
    targetPath = fs.realpathSync(databasePath);
  } catch {
    // Not there yet: the first save creates it.
  }
  const tempPath = `${targetPath}.tmp`;
  const CANNOT_REPLACE = new Set(['EPERM', 'EACCES', 'EBUSY', 'EROFS']);
  // How soon a failed save is tried again.
  const FLUSH_RETRY_MS = 15_000;
  let dirty = false;
  let flushTimer = null;
  let closed = false;

  const queueRemote = (bytes) => {
    if (!remoteDatabaseConfigured()) {
      return;
    }
    // Coalesce bursts: only the newest snapshot matters, and an in-flight
    // upload never blocks the bot's synchronous store calls.
    remotePending = bytes;
    if (!remoteBusy && !remoteRetryTimer) {
      void pumpRemote();
    }
  };

  /**
   * Write the database out now, if anything changed. The file is written
   * beside the real one and renamed over it, so a crash mid-write leaves the
   * previous copy intact instead of a truncated one that will not open.
   */
  const flush = () => {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (!dirty || closed) {
      return false;
    }
    const bytes = Buffer.from(database.export());
    // The new file takes the old one's permissions. It holds tokens, and a
    // database somebody had restricted came back readable by everyone.
    let mode = null;
    try {
      mode = fs.statSync(targetPath).mode & 0o777;
    } catch {
      // First save.
    }
    let fd;
    try {
      fd = fs.openSync(tempPath, 'w');
    } catch (error) {
      // The file can be written but its folder cannot take a second one.
      if (!CANNOT_REPLACE.has(error?.code)) {
        throw error;
      }
      fs.writeFileSync(targetPath, bytes);
      dirty = false;
      queueRemote(bytes);
      return true;
    }
    try {
      fs.writeFileSync(fd, bytes);
      if (mode !== null) {
        try {
          fs.fchmodSync(fd, mode);
        } catch {
          // Not every filesystem has permissions to set.
        }
      }
      if (syncToDisk) {
        fs.fsyncSync(fd);
      }
    } finally {
      fs.closeSync(fd);
    }
    try {
      fs.renameSync(tempPath, targetPath);
    } catch (error) {
      // Windows refuses to replace a file another program has open (a sync
      // client, a virus scanner). Losing atomicity once beats losing the write.
      if (!CANNOT_REPLACE.has(error?.code)) {
        throw error;
      }
      fs.writeFileSync(targetPath, bytes);
      fs.rmSync(tempPath, { force: true });
    }
    dirty = false;
    queueRemote(bytes);
    return true;
  };

  const flushLater = (delayMs) => {
    if (flushTimer || closed) {
      return;
    }
    flushTimer = setTimeout(() => {
      flushTimer = null;
      try {
        flush();
      } catch (error) {
        // Still dirty. Tried again on its own, and not only when the next
        // write happens to come along: on a quiet night that could be hours
        // with the changes held in memory and nowhere else.
        console.error('[store] Could not save the database', error);
        flushLater(Math.max(persistDelayMs, FLUSH_RETRY_MS));
      }
    }, delayMs);
    flushTimer.unref?.();
  };

  const persist = () => {
    dirty = true;
    if (!persistDelayMs) {
      flush();
      return;
    }
    flushLater(persistDelayMs);
  };

  /**
   * For the few rows that decide whether the bot posts something: a job claim,
   * a sent Daily Update. Losing one of those to a hard kill means posting twice,
   * so they do not wait for the window.
   */
  const persistNow = () => {
    dirty = true;
    flush();
  };

  const getSettingsRow = () => bindAndFetchOne(database, 'SELECT * FROM app_settings WHERE id = 1');
  const updateSettingsRow = (params) => {
    bindAndRun(
      database,
      `
      UPDATE app_settings SET
        personal_channel_owner_id = $personal_channel_owner_id,
        personal_channel_id = $personal_channel_id,
        timezone = $timezone,
        bot_display_name = $bot_display_name,
        home_assistant_url = $home_assistant_url,
        home_assistant_token = $home_assistant_token,
        home_assistant_steps_entity = $home_assistant_steps_entity,
        updated_at = $updated_at
      WHERE id = 1
    `,
      params,
    );
    persist();
  };

  const emptyDraft = (channelId) => ({
    channel_id: channelId,
    main_update_text: '',
    song_text: '',
    event_text: '',
  });
  const getDraftRow = (channelId) =>
    bindAndFetchOne(database, 'SELECT * FROM channel_daily_drafts WHERE channel_id = $channel_id', {
      $channel_id: channelId,
    });
  const upsertDraftRow = (params) => {
    bindAndRun(
      database,
      `
      INSERT INTO channel_daily_drafts (channel_id, main_update_text, song_text, event_text, created_at, updated_at)
      VALUES ($channel_id, $main_update_text, $song_text, $event_text, $created_at, $updated_at)
      ON CONFLICT(channel_id) DO UPDATE SET
        main_update_text = excluded.main_update_text,
        song_text = excluded.song_text,
        event_text = excluded.event_text,
        updated_at = excluded.updated_at
    `,
      params,
    );
    persist();
  };

  const insertDailyUpdateRow = (params) => {
    bindAndRun(
      database,
      `
      INSERT INTO daily_update_history (
        sent_at_utc,
        local_date,
        message_ts,
        thread_ts,
        main_update_text,
        song_text,
        event_text,
        question_text,
        user_group_id,
        sent_by_user_id,
        channel_id
      ) VALUES (
        $sent_at_utc,
        $local_date,
        $message_ts,
        $thread_ts,
        $main_update_text,
        $song_text,
        $event_text,
        $question_text,
        $user_group_id,
        $sent_by_user_id,
        $channel_id
      )
    `,
      params,
    );
    persistNow();
  };

  const insertDailyQuestionRow = (params) => {
    bindAndRun(
      database,
      `
      INSERT INTO daily_question_history (
        local_date,
        question_text,
        topics_json,
        tone,
        custom_instructions,
        question_hash,
        message_ts,
        generated_at_utc,
        sent_at_utc,
        channel_id
      ) VALUES (
        $local_date,
        $question_text,
        $topics_json,
        $tone,
        $custom_instructions,
        $question_hash,
        $message_ts,
        $generated_at_utc,
        $sent_at_utc,
        $channel_id
      )
    `,
      params,
    );
    persistNow();
  };

  const claimJobRow = (params) => {
    const existingRow = bindAndFetchOne(
      database,
      'SELECT status, completed_at_utc FROM scheduled_job_runs WHERE job_name = $job_name AND local_date = $local_date',
      params,
    );

    if (existingRow) {
      if (existingRow.status === 'completed') {
        return false;
      }

      bindAndRun(
        database,
        `
        UPDATE scheduled_job_runs SET
          status = $status,
          claimed_at_utc = $claimed_at_utc,
          completed_at_utc = NULL,
          error_text = NULL,
          payload_json = $payload_json
        WHERE job_name = $job_name AND local_date = $local_date
      `,
        params,
      );
      persistNow();
      return true;
    }

    bindAndRun(
      database,
      `
      INSERT OR IGNORE INTO scheduled_job_runs (job_name, local_date, status, claimed_at_utc, payload_json)
      VALUES ($job_name, $local_date, $status, $claimed_at_utc, $payload_json)
    `,
      params,
    );
    const changes = getRowsChanged(database);
    persistNow();
    return changes > 0;
  };

  const updateJobRow = (params) => {
    bindAndRun(
      database,
      `
      UPDATE scheduled_job_runs SET
        status = $status,
        completed_at_utc = $completed_at_utc,
        error_text = $error_text,
        payload_json = $payload_json
      WHERE job_name = $job_name AND local_date = $local_date
    `,
      params,
    );
    persistNow();
  };

  const insertWelcomeEvent = (params) => {
    bindAndRun(
      database,
      `
      INSERT OR IGNORE INTO welcome_events (event_ts, channel_id, user_id, sent_at_utc, message_ts)
      VALUES ($event_ts, $channel_id, $user_id, $sent_at_utc, $message_ts)
    `,
      params,
    );
    const changes = getRowsChanged(database);
    persistNow();
    return changes > 0;
  };

  const getSyncSettingsRow = () => bindAndFetchOne(database, 'SELECT * FROM sync_settings WHERE id = 1');

  const updateSyncSettingsRow = (params) => {
    bindAndRun(
      database,
      `
      UPDATE sync_settings SET
        enabled = $enabled,
        todoist_api_token = $todoist_api_token,
        slack_list_id = $slack_list_id,
        todoist_project_name = $todoist_project_name,
        notification_channel_id = $notification_channel_id,
        poll_interval_seconds = $poll_interval_seconds,
        webhook_secret = $webhook_secret,
        updated_at = $updated_at
      WHERE id = 1
    `,
      params,
    );
    persist();
  };

  /**
   * Daily messages used to belong to one channel and live in app_settings. Give
   * them to that channel, once. Today's jobs are renamed along with them, so a
   * question already asked this morning is not asked again after the update.
   */
  function moveDailyMessagesToTheirChannel() {
    const legacy = getSettingsRow();
    const channelId = legacy.personal_channel_id;
    if (legacy.daily_moved) {
      return;
    }
    if (!channelId) {
      // Nothing was ever set up. Remembered, so a channel chosen later is not
      // overwritten by these defaults at the next start.
      bindAndRun(database, 'UPDATE app_settings SET daily_moved = 1 WHERE id = 1');
      persistNow();
      return;
    }
    store.updateDailySettings(channelId, legacy, { userId: legacy.personal_channel_owner_id });
    const draft = bindAndFetchOne(database, 'SELECT * FROM daily_update_drafts WHERE id = 1');
    if (draft) {
      store.saveDraft(channelId, draft);
    }
    const params = { $channel_id: channelId };
    bindAndRun(database, "UPDATE daily_update_history SET channel_id = $channel_id WHERE channel_id = ''", params);
    bindAndRun(database, "UPDATE daily_question_history SET channel_id = $channel_id WHERE channel_id = ''", params);
    for (const job of ['daily-question', 'daily-reminder']) {
      bindAndRun(
        database,
        `UPDATE scheduled_job_runs SET job_name = '${job}:' || $channel_id || ':' || local_date
         WHERE job_name = '${job}:' || local_date`,
        params,
      );
    }
    bindAndRun(database, 'UPDATE app_settings SET daily_moved = 1 WHERE id = 1');
    persistNow();
  }

  const store = {
    getSettings() {
      const settings = { ...getSettingsRow() };
      for (const key of DAILY_SETTING_KEYS) {
        if (key !== 'timezone') {
          delete settings[key];
        }
      }
      return settings;
    },

    /** One channel's daily messages. A channel nobody has set up reads as all off. */
    getDailySettings(channelId) {
      const row = bindAndFetchOne(database, 'SELECT * FROM channel_daily_settings WHERE channel_id = $channel_id', {
        $channel_id: channelId,
      });
      return dailySettingsFrom(row || { ...DEFAULT_DAILY_SETTINGS, channel_id: channelId }, getSettingsRow());
    },

    /** Every channel that has set up daily messages. */
    listDailySettings() {
      const general = getSettingsRow();
      return bindAndFetchAll(database, 'SELECT * FROM channel_daily_settings ORDER BY channel_id').map((row) =>
        dailySettingsFrom(row, general),
      );
    },

    /** Change some of one channel's daily messages. Unknown keys are ignored. */
    updateDailySettings(channelId, patch = {}, { userId = '', takeOver = false } = {}) {
      if (!channelId) {
        throw new Error('updateDailySettings needs a channel');
      }
      const current = this.getDailySettings(channelId);
      const merged = {};
      for (const key of DAILY_SETTING_KEYS) {
        merged[key] = key in patch ? patch[key] : current[key];
      }
      const clean = sanitizeSettingsPatch(merged, current);
      if (clean.timezone === getSettingsRow().timezone) {
        clean.timezone = '';
      }
      const switchedOn = ['daily_question_enabled', 'daily_update_reminder_enabled'].some(
        (key) => clean[key] && !current[key],
      );
      const contact =
        userId && (switchedOn || takeOver || !current.contact_user_id) ? userId : current.contact_user_id || '';
      const params = Object.fromEntries(DAILY_SETTING_KEYS.map((key) => [`$${key}`, clean[key] ?? '']));
      bindAndRun(
        database,
        `
        INSERT INTO channel_daily_settings (channel_id, updated_at, contact_user_id, ${DAILY_SETTING_KEYS.join(', ')})
        VALUES ($channel_id, $updated_at, $contact_user_id, ${DAILY_SETTING_KEYS.map((key) => `$${key}`).join(', ')})
        ON CONFLICT(channel_id) DO UPDATE SET
          updated_at = excluded.updated_at,
          contact_user_id = excluded.contact_user_id,
          ${DAILY_SETTING_KEYS.map((key) => `${key} = excluded.${key}`).join(',\n          ')}
      `,
        {
          ...params,
          $channel_id: channelId,
          $contact_user_id: contact,
          $updated_at: new Date().toISOString(),
        },
      );
      persist();
      return this.getDailySettings(channelId);
    },

    /** Slack ids the owner has made admins. */
    getAdminIds() {
      return parseOwnerIds(this.getSettings().admin_ids);
    },

    setAdminIds(ids) {
      const clean = [...new Set((ids || []).filter(isSlackUserId))];
      bindAndRun(database, 'UPDATE app_settings SET admin_ids = $ids WHERE id = 1', { $ids: JSON.stringify(clean) });
      persist();
      return clean;
    },

    getAiSettings() {
      const row = this.getSettings();
      const mode = ['all', 'selected', 'none'].includes(row.ai_access_mode) ? row.ai_access_mode : 'all';
      return {
        enabled: row.ai_enabled == null ? true : Number(row.ai_enabled) === 1,
        model: String(row.ai_model || 'qwen/qwen4-35b-a3b').trim() || 'qwen/qwen4-35b-a3b',
        accessMode: mode,
        allowedUserIds: parseStringList(row.ai_allowed_users),
      };
    },

    setAiSettings(patch = {}) {
      const current = this.getAiSettings();
      const enabled = 'enabled' in patch ? Boolean(patch.enabled) : current.enabled;
      const model =
        patch.model !== undefined
          ? String(patch.model || '')
              .trim()
              .slice(0, 120) || current.model
          : current.model;
      const accessMode =
        patch.accessMode !== undefined && ['all', 'selected', 'none'].includes(patch.accessMode)
          ? patch.accessMode
          : current.accessMode;
      const allowedUserIds =
        patch.allowedUserIds !== undefined
          ? [...new Set((Array.isArray(patch.allowedUserIds) ? patch.allowedUserIds : []).filter(isSlackUserId))]
          : current.allowedUserIds;
      bindAndRun(
        database,
        `UPDATE app_settings SET
           ai_enabled = $enabled,
           ai_model = $model,
           ai_access_mode = $mode,
           ai_allowed_users = $allowed
         WHERE id = 1`,
        {
          $enabled: enabled ? 1 : 0,
          $model: model,
          $mode: accessMode,
          $allowed: JSON.stringify(allowedUserIds),
        },
      );
      persist();
      return this.getAiSettings();
    },

    isAiAllowed(userId) {
      const settings = this.getAiSettings();
      if (!settings.enabled || settings.accessMode === 'none') {
        return false;
      }
      if (settings.accessMode === 'all') {
        return true;
      }
      return settings.allowedUserIds.includes(String(userId || ''));
    },

    getFeatureFlags() {
      const defaults = {
        wrapped: true,
        feedback: true,
        publicProfiles: true,
        joinPrompt: true,
        publicLeaderboard: true,
      };
      let stored = {};
      try {
        const parsed = JSON.parse(this.getSettings().feature_flags || '{}');
        stored = parsed && typeof parsed === 'object' ? parsed : {};
      } catch {
        stored = {};
      }
      const out = { ...defaults };
      for (const key of Object.keys(defaults)) {
        if (key in stored) out[key] = stored[key] !== false;
      }
      return out;
    },

    setFeatureFlags(patch = {}) {
      const current = this.getFeatureFlags();
      const next = { ...current };
      for (const key of Object.keys(current)) {
        if (key in patch) next[key] = Boolean(patch[key]);
      }
      bindAndRun(database, 'UPDATE app_settings SET feature_flags = $flags WHERE id = 1', {
        $flags: JSON.stringify(next),
      });
      persist();
      return next;
    },

    getDisabledTargetIds() {
      const raw = this.getSettings().disabled_targets;
      try {
        const parsed = JSON.parse(raw || '[]');
        return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id) : [];
      } catch {
        return [];
      }
    },

    setDisabledTargetIds(ids) {
      const clean = [...new Set((ids || []).filter((id) => typeof id === 'string' && id))];
      bindAndRun(database, 'UPDATE app_settings SET disabled_targets = $ids WHERE id = 1', {
        $ids: JSON.stringify(clean),
      });
      persist();
      return clean;
    },

    updateSettings(patch) {
      const currentSettings = this.getSettings();
      const mergedSettings = sanitizeSettingsPatch(
        {
          ...currentSettings,
          ...patch,
          updated_at: new Date().toISOString(),
        },
        currentSettings,
      );
      updateSettingsRow(mergedSettings);
      return this.getSettings();
    },

    getOwnerStatusState(ownerId) {
      const row = bindAndFetchOne(
        database,
        'SELECT owner_id, status_text, status_emoji, status_expiration, updated_at FROM owner_status_state WHERE owner_id = $owner_id',
        { $owner_id: String(ownerId || '') },
      );
      if (!row) {
        return null;
      }
      return {
        owner_id: row.owner_id,
        status_text: row.status_text || '',
        status_emoji: row.status_emoji || '',
        status_expiration: Number(row.status_expiration) || 0,
        updated_at: row.updated_at || '',
      };
    },

    saveOwnerStatusState({ ownerId, statusText = '', statusEmoji = '', statusExpiration = 0 } = {}) {
      const id = String(ownerId || '');
      if (!id) {
        return null;
      }
      bindAndRun(
        database,
        `
        INSERT INTO owner_status_state (owner_id, status_text, status_emoji, status_expiration, updated_at)
        VALUES ($owner_id, $status_text, $status_emoji, $status_expiration, CURRENT_TIMESTAMP)
        ON CONFLICT(owner_id) DO UPDATE SET
          status_text = excluded.status_text,
          status_emoji = excluded.status_emoji,
          status_expiration = excluded.status_expiration,
          updated_at = CURRENT_TIMESTAMP
      `,
        {
          $owner_id: id,
          $status_text: String(statusText ?? ''),
          $status_emoji: String(statusEmoji ?? ''),
          $status_expiration: Number(statusExpiration) || 0,
        },
      );
      persist();
      return this.getOwnerStatusState(id);
    },

    upsertHuddleSubscription({ userId, channelId, mode = 'thread', message = '', enabled = true } = {}) {
      const uid = String(userId || '');
      const cid = String(channelId || '');
      if (!uid || !cid) {
        return null;
      }
      const allowedModes = new Set(['thread', 'dm', 'both']);
      const cleanMode = allowedModes.has(String(mode)) ? String(mode) : 'thread';
      // The bot posts this line for the member, so it must not be able to ping
      // anybody they could not ping themselves.
      const cleanMessage = neutralizeMentions(String(message ?? '').trim()).slice(0, 200);
      bindAndRun(
        database,
        `
        INSERT INTO huddle_subscriptions (user_id, channel_id, mode, message, enabled, updated_at)
        VALUES ($user_id, $channel_id, $mode, $message, $enabled, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id, channel_id) DO UPDATE SET
          mode = excluded.mode,
          message = excluded.message,
          enabled = excluded.enabled,
          updated_at = CURRENT_TIMESTAMP
      `,
        {
          $user_id: uid,
          $channel_id: cid,
          $mode: cleanMode,
          $message: cleanMessage,
          $enabled: enabled ? 1 : 0,
        },
      );
      persist();
      return { userId: uid, channelId: cid, mode: cleanMode, message: cleanMessage, enabled: Boolean(enabled) };
    },

    deleteHuddleSubscription(userId, channelId) {
      const uid = String(userId || '');
      const cid = String(channelId || '');
      if (!uid || !cid) {
        return false;
      }
      bindAndRun(database, 'DELETE FROM huddle_subscriptions WHERE user_id = $user_id AND channel_id = $channel_id', {
        $user_id: uid,
        $channel_id: cid,
      });
      const changed = Number(bindAndFetchOne(database, 'SELECT changes() AS changes')?.changes) || 0;
      persist();
      return changed > 0;
    },

    listHuddleSubscriptionsForUser(userId) {
      return bindAndFetchAll(
        database,
        'SELECT user_id, channel_id, mode, message, enabled, updated_at FROM huddle_subscriptions WHERE user_id = $user_id ORDER BY channel_id ASC',
        { $user_id: String(userId || '') },
      ).map((row) => ({
        userId: row.user_id,
        channelId: row.channel_id,
        mode: row.mode || 'thread',
        message: row.message || '',
        enabled: Number(row.enabled) !== 0,
        updatedAt: row.updated_at || '',
      }));
    },

    listHuddleSubscriptionsForChannel(channelId) {
      return bindAndFetchAll(
        database,
        'SELECT user_id, channel_id, mode, message, enabled, updated_at FROM huddle_subscriptions WHERE channel_id = $channel_id AND enabled = 1 ORDER BY user_id ASC',
        { $channel_id: String(channelId || '') },
      ).map((row) => ({
        userId: row.user_id,
        channelId: row.channel_id,
        mode: row.mode || 'thread',
        message: row.message || '',
        enabled: Number(row.enabled) !== 0,
        updatedAt: row.updated_at || '',
      }));
    },

    getOpencodeDay(day) {
      const row = bindAndFetchOne(
        database,
        'SELECT day, cost_usd, tokens, sessions, models, reported_at FROM opencode_usage_days WHERE day = $day',
        { $day: String(day || '') },
      );
      if (!row) {
        return null;
      }
      const parse = (value, fallback) => {
        try {
          const parsed = JSON.parse(value || '');
          return parsed ?? fallback;
        } catch {
          return fallback;
        }
      };
      return {
        day: row.day,
        costUsd: Number(row.cost_usd) || 0,
        tokens: parse(row.tokens, {}),
        sessions: Number(row.sessions) || 0,
        models: parse(row.models, []),
        reportedAt: row.reported_at || '',
      };
    },

    /**
     * Record the latest total OpenCode spend for a day. The total is a snapshot
     * (idempotent); when it is higher than the last one we also keep the
     * difference as a spend event, so re-reporting the same total adds nothing.
     */
    recordOpencodeUsage({ day, costUsd = 0, tokens = null, sessions = 0, models = [], atIso = '' } = {}) {
      const dayKey = String(day || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
        return null;
      }
      const cost = Math.max(0, Number(costUsd) || 0);
      const previous = this.getOpencodeDay(dayKey);
      const previousCost = previous?.costUsd || 0;
      const delta = Math.round((cost - previousCost) * 1_000_000) / 1_000_000;
      bindAndRun(
        database,
        `
        INSERT INTO opencode_usage_days (day, cost_usd, tokens, sessions, models, reported_at)
        VALUES ($day, $cost_usd, $tokens, $sessions, $models, CURRENT_TIMESTAMP)
        ON CONFLICT(day) DO UPDATE SET
          cost_usd = excluded.cost_usd,
          tokens = excluded.tokens,
          sessions = excluded.sessions,
          models = excluded.models,
          reported_at = CURRENT_TIMESTAMP
      `,
        {
          $day: dayKey,
          $cost_usd: cost,
          $tokens: JSON.stringify(tokens || {}),
          $sessions: Math.max(0, Number(sessions) || 0),
          $models: JSON.stringify(Array.isArray(models) ? models.slice(0, 20) : []),
        },
      );
      let event = null;
      if (delta > 0.0000005) {
        const model =
          Array.isArray(models) && models.length
            ? String(models[0]?.model?.id || models[0]?.model || models[0]?.id || models[0]?.providerID || '')
            : '';
        const occurredAt = atIso || new Date().toISOString();
        bindAndRun(
          database,
          `
          INSERT INTO opencode_spend_events (day, amount_usd, day_total_usd, model, title, occurred_at)
          VALUES ($day, $amount_usd, $day_total_usd, $model, $title, $occurred_at)
        `,
          {
            $day: dayKey,
            $amount_usd: delta,
            $day_total_usd: cost,
            $model: model,
            $title: '',
            $occurred_at: occurredAt,
          },
        );
        const id = Number(bindAndFetchOne(database, 'SELECT last_insert_rowid() AS id')?.id);
        event = { id, day: dayKey, amountUsd: delta, dayTotalUsd: cost, model, occurredAt };
      }
      persist();
      return {
        day: dayKey,
        costUsd: cost,
        previousCostUsd: previousCost,
        delta: delta > 0 ? delta : 0,
        event,
      };
    },

    listOpencodeDays(limit = 30) {
      const max = Math.min(Math.max(Number.parseInt(limit, 10) || 30, 1), 180);
      return bindAndFetchAll(
        database,
        'SELECT day, cost_usd, tokens, sessions, models, reported_at FROM opencode_usage_days ORDER BY day DESC LIMIT $limit',
        { $limit: max },
      ).map((row) => {
        const parse = (value, fallback) => {
          try {
            const parsed = JSON.parse(value || '');
            return parsed ?? fallback;
          } catch {
            return fallback;
          }
        };
        return {
          day: row.day,
          costUsd: Number(row.cost_usd) || 0,
          tokens: parse(row.tokens, {}),
          sessions: Number(row.sessions) || 0,
          models: parse(row.models, []),
          reportedAt: row.reported_at || '',
        };
      });
    },

    listOpencodeSpendEvents(limit = 50) {
      const max = Math.min(Math.max(Number.parseInt(limit, 10) || 50, 1), 200);
      return bindAndFetchAll(
        database,
        'SELECT id, day, amount_usd, day_total_usd, model, title, occurred_at FROM opencode_spend_events ORDER BY id DESC LIMIT $limit',
        { $limit: max },
      ).map((row) => ({
        id: Number(row.id),
        day: row.day,
        amountUsd: Number(row.amount_usd) || 0,
        dayTotalUsd: Number(row.day_total_usd) || 0,
        model: row.model || '',
        title: row.title || '',
        occurredAt: row.occurred_at || '',
      }));
    },

    getDraft(channelId) {
      return getDraftRow(channelId) || emptyDraft(channelId);
    },

    saveDraft(channelId, payload = {}) {
      const mainUpdateText = payload.mainUpdateText ?? payload.main_update_text ?? '';
      const songText = payload.songText ?? payload.song_text ?? '';
      const eventText = payload.eventText ?? payload.event_text ?? '';
      const existingDraft = getDraftRow(channelId);
      const nowIso = new Date().toISOString();
      upsertDraftRow({
        $channel_id: channelId,
        $main_update_text: mainUpdateText,
        $song_text: songText,
        $event_text: eventText,
        $created_at: existingDraft?.created_at ?? nowIso,
        $updated_at: nowIso,
      });
      return getDraftRow(channelId);
    },

    clearDraft(channelId) {
      return this.saveDraft(channelId, {});
    },

    recordDailyUpdateSend(payload) {
      insertDailyUpdateRow({ channel_id: '', ...payload });
    },

    hasDailyUpdateOnDate(channelId, localDate) {
      const row = bindAndFetchOne(
        database,
        'SELECT COUNT(1) AS count FROM daily_update_history WHERE channel_id = $channel_id AND local_date = $local_date',
        { $channel_id: channelId, $local_date: localDate },
      );
      return row.count > 0;
    },

    getRecentDailyQuestionTexts(channelId, limit = 5) {
      const rows = bindAndFetchAll(
        database,
        'SELECT question_text FROM daily_question_history WHERE channel_id = $channel_id ORDER BY id DESC LIMIT $limit',
        { $channel_id: channelId, $limit: limit },
      );
      return rows.map((row) => row.question_text);
    },

    getLastDailyQuestion(channelId) {
      return bindAndFetchOne(
        database,
        'SELECT * FROM daily_question_history WHERE channel_id = $channel_id ORDER BY id DESC LIMIT 1',
        { $channel_id: channelId },
      );
    },

    recordDailyQuestion({
      channelId,
      localDate,
      questionText,
      topics,
      tone,
      customInstructions,
      questionHash,
      messageTs = null,
      sentAtUtc = null,
    }) {
      insertDailyQuestionRow({
        $local_date: localDate,
        $question_text: questionText,
        $topics_json: JSON.stringify(topics),
        $tone: tone,
        $custom_instructions: customInstructions,
        $question_hash: questionHash,
        $message_ts: messageTs,
        $generated_at_utc: new Date().toISOString(),
        $sent_at_utc: sentAtUtc,
        $channel_id: channelId,
      });
    },

    claimScheduledJob(jobName, localDate, payload = {}) {
      return claimJobRow({
        $job_name: jobName,
        $local_date: localDate,
        $status: 'claimed',
        $claimed_at_utc: new Date().toISOString(),
        $payload_json: JSON.stringify(payload),
      });
    },

    completeScheduledJob(jobName, localDate, payload = {}) {
      updateJobRow({
        $job_name: jobName,
        $local_date: localDate,
        $status: 'completed',
        $completed_at_utc: new Date().toISOString(),
        $error_text: null,
        $payload_json: JSON.stringify(payload),
      });
    },

    failScheduledJob(jobName, localDate, errorText, payload = {}) {
      updateJobRow({
        $job_name: jobName,
        $local_date: localDate,
        $status: 'failed',
        $completed_at_utc: new Date().toISOString(),
        $error_text: errorText,
        $payload_json: JSON.stringify(payload),
      });
    },

    getScheduledJob(jobName, localDate) {
      return bindAndFetchOne(
        database,
        'SELECT * FROM scheduled_job_runs WHERE job_name = $job_name AND local_date = $local_date',
        {
          $job_name: jobName,
          $local_date: localDate,
        },
      );
    },

    recordWelcomeEvent({ eventTs, channelId, userId, messageTs }) {
      return insertWelcomeEvent({
        $event_ts: eventTs,
        $channel_id: channelId,
        $user_id: userId,
        $sent_at_utc: new Date().toISOString(),
        $message_ts: messageTs,
      });
    },

    hasWelcomeEvent({ eventTs, channelId, userId }) {
      const row = bindAndFetchOne(
        database,
        'SELECT COUNT(1) AS count FROM welcome_events WHERE event_ts = $event_ts AND channel_id = $channel_id AND user_id = $user_id',
        {
          $event_ts: eventTs,
          $channel_id: channelId,
          $user_id: userId,
        },
      );

      return row.count > 0;
    },

    hasGroupOptOut({ userId, userGroupId }) {
      const row = bindAndFetchOne(
        database,
        'SELECT COUNT(1) AS count FROM group_opt_outs WHERE user_id = $user_id AND user_group_id = $user_group_id',
        {
          $user_id: userId,
          $user_group_id: userGroupId,
        },
      );

      return row.count > 0;
    },

    recordGroupOptOut({ userId, userGroupId, optedOutAtUtc }) {
      bindAndRun(
        database,
        `
        INSERT OR IGNORE INTO group_opt_outs (user_id, user_group_id, opted_out_at_utc)
        VALUES ($user_id, $user_group_id, $opted_out_at_utc)
      `,
        {
          $user_id: userId,
          $user_group_id: userGroupId,
          $opted_out_at_utc: optedOutAtUtc || new Date().toISOString(),
        },
      );
      persist();
    },

    getSyncSettings() {
      const syncSettingsRow = getSyncSettingsRow();
      return {
        ...syncSettingsRow,
        enabled: parseBoolean(syncSettingsRow.enabled),
      };
    },

    updateSyncSettings(patch) {
      const currentSyncSettings = this.getSyncSettings();
      const mergedSyncSettings = sanitizeSyncSettingsPatch({
        ...currentSyncSettings,
        ...patch,
        updated_at: new Date().toISOString(),
      });
      updateSyncSettingsRow(mergedSyncSettings);
      return this.getSyncSettings();
    },

    listSyncItems() {
      return bindAndFetchAll(database, 'SELECT * FROM sync_items ORDER BY id ASC');
    },

    getSyncItemBySlackItemId(slackItemId) {
      return bindAndFetchOne(database, 'SELECT * FROM sync_items WHERE slack_item_id = $slack_item_id', {
        $slack_item_id: slackItemId,
      });
    },

    getSyncItemByTodoistTaskId(todoistTaskId) {
      return bindAndFetchOne(database, 'SELECT * FROM sync_items WHERE todoist_task_id = $todoist_task_id', {
        $todoist_task_id: todoistTaskId,
      });
    },

    upsertSyncItem({ slackItemId, todoistTaskId, addedBy = '', isCompleted = false, nameHash = '' }) {
      const nowIso = new Date().toISOString();
      bindAndRun(
        database,
        `
        INSERT INTO sync_items (
          slack_item_id,
          todoist_task_id,
          last_synced_at,
          created_at,
          added_by,
          is_completed,
          name_hash
        ) VALUES (
          $slack_item_id,
          $todoist_task_id,
          $last_synced_at,
          $created_at,
          $added_by,
          $is_completed,
          $name_hash
        )
        ON CONFLICT(slack_item_id) DO UPDATE SET
          todoist_task_id = excluded.todoist_task_id,
          last_synced_at = excluded.last_synced_at,
          added_by = excluded.added_by,
          is_completed = excluded.is_completed,
          name_hash = excluded.name_hash
      `,
        {
          $slack_item_id: slackItemId,
          $todoist_task_id: todoistTaskId,
          $last_synced_at: nowIso,
          $created_at: nowIso,
          $added_by: addedBy,
          $is_completed: toBooleanInteger(isCompleted),
          $name_hash: nameHash,
        },
      );
      persist();
      return this.getSyncItemBySlackItemId(slackItemId);
    },

    /**
     * Leaving `nameHash` out keeps the one already stored. It used to be
     * blanked, which made the next poll think the item had been edited.
     */
    updateSyncItemCompletion(todoistTaskId, isCompleted, nameHash = null) {
      bindAndRun(
        database,
        `
        UPDATE sync_items SET
          is_completed = $is_completed,
          name_hash = COALESCE($name_hash, name_hash),
          last_synced_at = $last_synced_at
        WHERE todoist_task_id = $todoist_task_id
      `,
        {
          $todoist_task_id: String(todoistTaskId),
          $is_completed: toBooleanInteger(isCompleted),
          $name_hash: nameHash === null || nameHash === undefined ? null : String(nameHash),
          $last_synced_at: new Date().toISOString(),
        },
      );
      persist();
      return this.getSyncItemByTodoistTaskId(todoistTaskId);
    },

    getHuddle(callId) {
      return bindAndFetchOne(database, 'SELECT * FROM huddles WHERE call_id = $call_id', {
        $call_id: callId,
      });
    },

    saveHuddleFmSession({
      huddleId = '',
      channelId = '',
      sessionId = '',
      messageTs = '',
      endedAt = 0,
      reason = '',
      hostUserId = '',
      hostLabel = '',
      listeningSeconds = 0,
      watchingSeconds = 0,
      songsPlayed = 0,
      requestedSongs = 0,
      autoplaySongs = 0,
      autoplayPercent = 0,
      uniqueArtists = 0,
      topRequesterId = '',
      topRequesterCount = 0,
      topArtist = '',
      topArtistCount = 0,
      longestSongTitle = '',
      longestSongArtist = '',
      longestSongSeconds = 0,
      averageSongSeconds = 0,
      songs = [],
    } = {}) {
      const huddle = String(huddleId || '').trim();
      if (!huddle) {
        return null;
      }
      const id = String(sessionId || `${huddle}:${messageTs || endedAt || Date.now()}`).trim();
      bindAndRun(
        database,
        `
        INSERT INTO huddlefm_sessions (
          session_id, huddle_id, channel_id, message_ts, ended_at, reason,
          host_user_id, host_label, listening_seconds, watching_seconds, songs_played,
          requested_songs, autoplay_songs, autoplay_percent, unique_artists,
          top_requester_id, top_requester_count, top_artist, top_artist_count,
          longest_song_title, longest_song_artist, longest_song_seconds, average_song_seconds
        ) VALUES (
          $session_id, $huddle_id, $channel_id, $message_ts, $ended_at, $reason,
          $host_user_id, $host_label, $listening_seconds, $watching_seconds, $songs_played,
          $requested_songs, $autoplay_songs, $autoplay_percent, $unique_artists,
          $top_requester_id, $top_requester_count, $top_artist, $top_artist_count,
          $longest_song_title, $longest_song_artist, $longest_song_seconds, $average_song_seconds
        )
        ON CONFLICT(session_id) DO UPDATE SET
          huddle_id = excluded.huddle_id,
          channel_id = excluded.channel_id,
          message_ts = excluded.message_ts,
          ended_at = excluded.ended_at,
          reason = excluded.reason,
          host_user_id = excluded.host_user_id,
          host_label = excluded.host_label,
          listening_seconds = excluded.listening_seconds,
          watching_seconds = excluded.watching_seconds,
          songs_played = excluded.songs_played,
          requested_songs = excluded.requested_songs,
          autoplay_songs = excluded.autoplay_songs,
          autoplay_percent = excluded.autoplay_percent,
          unique_artists = excluded.unique_artists,
          top_requester_id = excluded.top_requester_id,
          top_requester_count = excluded.top_requester_count,
          top_artist = excluded.top_artist,
          top_artist_count = excluded.top_artist_count,
          longest_song_title = excluded.longest_song_title,
          longest_song_artist = excluded.longest_song_artist,
          longest_song_seconds = excluded.longest_song_seconds,
          average_song_seconds = excluded.average_song_seconds
      `,
        {
          $session_id: id,
          $huddle_id: huddle,
          $channel_id: String(channelId || ''),
          $message_ts: String(messageTs || ''),
          $ended_at: safeCount(endedAt),
          $reason: String(reason || '').slice(0, 120),
          $host_user_id: String(hostUserId || ''),
          $host_label: String(hostLabel || '').slice(0, 120),
          $listening_seconds: safeCount(listeningSeconds),
          $watching_seconds: safeCount(watchingSeconds),
          $songs_played: safeCount(songsPlayed),
          $requested_songs: safeCount(requestedSongs),
          $autoplay_songs: safeCount(autoplaySongs),
          $autoplay_percent: Math.min(100, safeCount(autoplayPercent)),
          $unique_artists: safeCount(uniqueArtists),
          $top_requester_id: String(topRequesterId || ''),
          $top_requester_count: safeCount(topRequesterCount),
          $top_artist: String(topArtist || '').slice(0, 200),
          $top_artist_count: safeCount(topArtistCount),
          $longest_song_title: String(longestSongTitle || '').slice(0, 300),
          $longest_song_artist: String(longestSongArtist || '').slice(0, 200),
          $longest_song_seconds: safeCount(longestSongSeconds),
          $average_song_seconds: safeCount(averageSongSeconds),
        },
      );
      bindAndRun(database, 'DELETE FROM huddlefm_songs WHERE session_id = $session_id', { $session_id: id });
      const list = Array.isArray(songs) ? songs : [];
      for (const [index, song] of list.entries()) {
        const position = Number.isFinite(Number(song?.position))
          ? Math.max(0, Math.floor(Number(song.position)))
          : index + 1;
        bindAndRun(
          database,
          `
          INSERT OR REPLACE INTO huddlefm_songs
            (session_id, huddle_id, channel_id, position, title, artist, requester_id, autoplay)
          VALUES ($session_id, $huddle_id, $channel_id, $position, $title, $artist, $requester_id, $autoplay)
        `,
          {
            $session_id: id,
            $huddle_id: huddle,
            $channel_id: String(channelId || ''),
            $position: position,
            $title: String(song?.title || '').slice(0, 300),
            $artist: String(song?.artist || '').slice(0, 200),
            $requester_id: String(song?.requesterId || ''),
            $autoplay: Number(song?.autoplay) === 1 || !song?.requesterId ? 1 : 0,
          },
        );
      }
      persist();
      return { sessionId: id };
    },

    getHuddleFmForHuddle(huddleId) {
      const id = String(huddleId || '');
      const emptyTotals = {
        sessionCount: 0,
        listeningSeconds: 0,
        watchingSeconds: 0,
        songsPlayed: 0,
        requestedSongs: 0,
        autoplaySongs: 0,
        autoplayPercent: 0,
        uniqueArtists: 0,
        averageSongSeconds: 0,
        longestSong: null,
        topArtist: null,
        topRequester: null,
      };
      if (!id) {
        return { sessions: [], totals: emptyTotals, requesters: [], topArtists: [], topSongs: [], hosts: [] };
      }
      const sessions = bindAndFetchAll(
        database,
        'SELECT * FROM huddlefm_sessions WHERE huddle_id = $huddle_id ORDER BY ended_at ASC, message_ts ASC',
        { $huddle_id: id },
      ).map(mapHuddleFmSession);
      if (sessions.length === 0) {
        return { sessions: [], totals: emptyTotals, requesters: [], topArtists: [], topSongs: [], hosts: [] };
      }
      const songs = bindAndFetchAll(
        database,
        'SELECT * FROM huddlefm_songs WHERE huddle_id = $huddle_id ORDER BY session_id, position',
        { $huddle_id: id },
      ).map(mapHuddleFmSong);
      const sum = (key) => sessions.reduce((total, session) => total + (Number(session[key]) || 0), 0);
      const songsPlayed = sum('songsPlayed');
      const requestedSongs = sum('requestedSongs');
      const autoplaySongs = sum('autoplaySongs');

      const requesterMap = new Map();
      const artistMap = new Map();
      const songMap = new Map();
      for (const song of songs) {
        if (song.requesterId) {
          const entry = requesterMap.get(song.requesterId) || {
            userId: song.requesterId,
            songs: 0,
            artists: new Set(),
          };
          entry.songs += 1;
          if (song.artist) {
            entry.artists.add(song.artist.toLowerCase());
          }
          requesterMap.set(song.requesterId, entry);
        }
        if (song.artist) {
          const key = song.artist.toLowerCase();
          const entry = artistMap.get(key) || { artist: song.artist, songs: 0, requested: 0, autoplay: 0 };
          entry.songs += 1;
          if (song.autoplay) {
            entry.autoplay += 1;
          } else {
            entry.requested += 1;
          }
          artistMap.set(key, entry);
        }
        if (song.title || song.artist) {
          const key = `${song.title.toLowerCase()}\u0000${song.artist.toLowerCase()}`;
          const entry = songMap.get(key) || {
            title: song.title,
            artist: song.artist,
            plays: 0,
            requested: 0,
            autoplay: 0,
          };
          entry.plays += 1;
          if (song.autoplay) {
            entry.autoplay += 1;
          } else {
            entry.requested += 1;
          }
          songMap.set(key, entry);
        }
      }
      let requesters = [...requesterMap.values()]
        .map((entry) => ({
          userId: entry.userId,
          songs: entry.songs,
          artists: entry.artists.size,
        }))
        .sort((a, b) => b.songs - a.songs || a.userId.localeCompare(b.userId));
      let topArtists = [...artistMap.values()].sort((a, b) => b.songs - a.songs || a.artist.localeCompare(b.artist));
      if (topArtists.length === 0) {
        const fallbackArtists = new Map();
        for (const session of sessions) {
          if (!session.topArtist) {
            continue;
          }
          const key = session.topArtist.toLowerCase();
          const entry = fallbackArtists.get(key) || {
            artist: session.topArtist,
            songs: 0,
            requested: 0,
            autoplay: 0,
          };
          entry.songs += session.topArtistCount || 1;
          fallbackArtists.set(key, entry);
        }
        topArtists = [...fallbackArtists.values()].sort(
          (a, b) => b.songs - a.songs || a.artist.localeCompare(b.artist),
        );
      }
      if (requesters.length === 0) {
        const fallbackRequesters = new Map();
        for (const session of sessions) {
          if (!session.topRequesterId) {
            continue;
          }
          const entry = fallbackRequesters.get(session.topRequesterId) || {
            userId: session.topRequesterId,
            songs: 0,
            artists: 0,
          };
          entry.songs += session.topRequesterCount || 1;
          fallbackRequesters.set(session.topRequesterId, entry);
        }
        requesters = [...fallbackRequesters.values()].sort(
          (a, b) => b.songs - a.songs || a.userId.localeCompare(b.userId),
        );
      }
      const topSongs = [...songMap.values()]
        .sort((a, b) => b.plays - a.plays || a.title.localeCompare(b.title) || a.artist.localeCompare(b.artist))
        .slice(0, 10);
      const distinctArtists = new Set(songs.map((song) => song.artist.toLowerCase()).filter(Boolean)).size;
      const longestSong =
        [...sessions]
          .filter((session) => session.longestSongSeconds > 0)
          .sort((a, b) => b.longestSongSeconds - a.longestSongSeconds)[0] || null;
      const weightedAverage = sessions.reduce(
        (total, session) => total + (session.averageSongSeconds || 0) * (session.songsPlayed || 0),
        0,
      );
      const hostsMap = new Map();
      for (const session of sessions) {
        const key = session.hostUserId || session.hostLabel || '';
        if (!key) {
          continue;
        }
        const entry = hostsMap.get(key) || {
          hostUserId: session.hostUserId,
          hostLabel: session.hostLabel,
          sessions: 0,
          listeningSeconds: 0,
        };
        entry.sessions += 1;
        entry.listeningSeconds += session.listeningSeconds || 0;
        hostsMap.set(key, entry);
      }
      const hosts = [...hostsMap.values()].sort(
        (a, b) => b.sessions - a.sessions || b.listeningSeconds - a.listeningSeconds,
      );
      return {
        sessions,
        totals: {
          sessionCount: sessions.length,
          listeningSeconds: sum('listeningSeconds'),
          watchingSeconds: sum('watchingSeconds'),
          songsPlayed,
          requestedSongs,
          autoplaySongs,
          autoplayPercent: songsPlayed ? Math.round((autoplaySongs / songsPlayed) * 100) : sum('autoplayPercent'),
          uniqueArtists: distinctArtists || Math.max(0, ...sessions.map((session) => session.uniqueArtists || 0)),
          averageSongSeconds: songsPlayed ? Math.round(weightedAverage / songsPlayed) : 0,
          longestSong: longestSong
            ? {
                title: longestSong.longestSongTitle,
                artist: longestSong.longestSongArtist,
                seconds: longestSong.longestSongSeconds,
              }
            : null,
          topArtist: topArtists[0] || null,
          topRequester: requesters[0] || null,
        },
        requesters,
        topArtists: topArtists.slice(0, 10),
        topSongs,
        hosts,
      };
    },

    listHuddleFmLeaderboards({ channelIds = null, limit = 10 } = {}) {
      const scoped = Array.isArray(channelIds) ? channelIds.filter(Boolean).map(String) : null;
      const empty = {
        totals: {
          sessions: 0,
          huddles: 0,
          listeningSeconds: 0,
          watchingSeconds: 0,
          songsPlayed: 0,
          requestedSongs: 0,
          autoplaySongs: 0,
          autoplayPercent: 0,
          uniqueArtists: 0,
        },
        requesters: [],
        artists: [],
        songs: [],
        hosts: [],
        topHuddles: [],
      };
      if (scoped && scoped.length === 0) {
        return empty;
      }
      const max = Math.max(1, Math.min(50, Math.floor(Number(limit)) || 10));
      const placeholders = scoped ? scoped.map((_, index) => `$c${index}`).join(',') : '';
      const channelParams = scoped ? Object.fromEntries(scoped.map((id, index) => [`$c${index}`, id])) : {};
      const channelFilter = scoped ? `AND h.channel_id IN (${placeholders})` : '';

      const totalsRow =
        bindAndFetchOne(
          database,
          `
          SELECT COUNT(*) AS sessions,
            COUNT(DISTINCT f.huddle_id) AS huddles,
            COALESCE(SUM(f.listening_seconds), 0) AS listening,
            COALESCE(SUM(f.watching_seconds), 0) AS watching,
            COALESCE(SUM(f.songs_played), 0) AS songs,
            COALESCE(SUM(f.requested_songs), 0) AS requested,
            COALESCE(SUM(f.autoplay_songs), 0) AS autoplay
          FROM huddlefm_sessions f
          JOIN huddles h ON h.call_id = f.huddle_id
          WHERE h.status <> 'opted_out' ${channelFilter}
        `,
          channelParams,
        ) || {};
      const uniqueArtistsRow =
        bindAndFetchOne(
          database,
          `
          SELECT COUNT(DISTINCT LOWER(s.artist)) AS n
          FROM huddlefm_songs s
          JOIN huddles h ON h.call_id = s.huddle_id
          WHERE s.artist <> '' AND h.status <> 'opted_out' ${channelFilter}
        `,
          channelParams,
        ) || {};
      const limitParams = { ...channelParams, $limit: max };
      const requesters = bindAndFetchAll(
        database,
        `
        SELECT s.requester_id AS user_id, COUNT(*) AS songs,
          COUNT(DISTINCT s.huddle_id) AS huddles,
          COUNT(DISTINCT LOWER(s.artist)) AS artists
        FROM huddlefm_songs s
        JOIN huddles h ON h.call_id = s.huddle_id
        WHERE s.requester_id <> '' AND h.status <> 'opted_out' ${channelFilter}
        GROUP BY s.requester_id
        ORDER BY songs DESC, s.requester_id ASC
        LIMIT $limit
      `,
        limitParams,
      ).map((row) => ({
        userId: row.user_id,
        songs: safeCount(row.songs),
        huddles: safeCount(row.huddles),
        artists: safeCount(row.artists),
      }));
      const artists = bindAndFetchAll(
        database,
        `
        SELECT MAX(s.artist) AS artist, COUNT(*) AS songs,
          COUNT(DISTINCT s.huddle_id) AS huddles,
          COUNT(DISTINCT CASE WHEN s.requester_id <> '' THEN s.requester_id END) AS requesters
        FROM huddlefm_songs s
        JOIN huddles h ON h.call_id = s.huddle_id
        WHERE s.artist <> '' AND h.status <> 'opted_out' ${channelFilter}
        GROUP BY LOWER(s.artist)
        ORDER BY songs DESC, artist ASC
        LIMIT $limit
      `,
        limitParams,
      ).map((row) => ({
        artist: row.artist || '',
        songs: safeCount(row.songs),
        huddles: safeCount(row.huddles),
        requesters: safeCount(row.requesters),
      }));
      const songs = bindAndFetchAll(
        database,
        `
        SELECT MAX(s.title) AS title, MAX(s.artist) AS artist, COUNT(*) AS plays,
          COALESCE(SUM(CASE WHEN s.autoplay = 1 THEN 1 ELSE 0 END), 0) AS autoplay_plays,
          COALESCE(SUM(CASE WHEN s.autoplay = 0 THEN 1 ELSE 0 END), 0) AS requested_plays
        FROM huddlefm_songs s
        JOIN huddles h ON h.call_id = s.huddle_id
        WHERE (s.title <> '' OR s.artist <> '') AND h.status <> 'opted_out' ${channelFilter}
        GROUP BY LOWER(s.title), LOWER(s.artist)
        ORDER BY plays DESC, title ASC
        LIMIT $limit
      `,
        limitParams,
      ).map((row) => ({
        title: row.title || '',
        artist: row.artist || '',
        plays: safeCount(row.plays),
        requestedPlays: safeCount(row.requested_plays),
        autoplayPlays: safeCount(row.autoplay_plays),
      }));
      const hosts = bindAndFetchAll(
        database,
        `
        SELECT CASE WHEN f.host_user_id <> '' THEN 'u:' || f.host_user_id ELSE 'l:' || f.host_label END AS host_key,
          MAX(f.host_user_id) AS host_user_id, MAX(f.host_label) AS host_label,
          COUNT(*) AS sessions, COUNT(DISTINCT f.huddle_id) AS huddles,
          COALESCE(SUM(f.listening_seconds), 0) AS listening
        FROM huddlefm_sessions f
        JOIN huddles h ON h.call_id = f.huddle_id
        WHERE (f.host_user_id <> '' OR f.host_label <> '') AND h.status <> 'opted_out' ${channelFilter}
        GROUP BY host_key
        ORDER BY sessions DESC, listening DESC
        LIMIT $limit
      `,
        limitParams,
      ).map((row) => ({
        hostUserId: row.host_user_id || '',
        hostLabel: row.host_label || '',
        sessions: safeCount(row.sessions),
        huddles: safeCount(row.huddles),
        listeningSeconds: safeCount(row.listening),
      }));
      const topHuddles = bindAndFetchAll(
        database,
        `
        SELECT h.call_id, h.channel_id,
          COALESCE(NULLIF(h.channel_name, ''), NULLIF(c.name, ''), h.channel_id) AS channel_name,
          h.started_at, h.ended_at,
          COUNT(*) AS sessions, COALESCE(SUM(f.songs_played), 0) AS songs,
          COALESCE(SUM(f.listening_seconds), 0) AS listening
        FROM huddlefm_sessions f
        JOIN huddles h ON h.call_id = f.huddle_id
        LEFT JOIN huddle_channels c ON c.channel_id = h.channel_id
        WHERE h.status <> 'opted_out' ${channelFilter}
        GROUP BY h.call_id
        ORDER BY songs DESC, h.started_at DESC
        LIMIT 5
      `,
        channelParams,
      ).map((row) => ({
        callId: row.call_id,
        channelId: row.channel_id || '',
        channelName: row.channel_name || '',
        startedAt: safeCount(row.started_at),
        endedAt: safeCount(row.ended_at),
        sessions: safeCount(row.sessions),
        songs: safeCount(row.songs),
        listeningSeconds: safeCount(row.listening),
      }));
      const songsPlayed = safeCount(totalsRow.songs);
      const autoplaySongs = safeCount(totalsRow.autoplay);
      return {
        totals: {
          sessions: safeCount(totalsRow.sessions),
          huddles: safeCount(totalsRow.huddles),
          listeningSeconds: safeCount(totalsRow.listening),
          watchingSeconds: safeCount(totalsRow.watching),
          songsPlayed,
          requestedSongs: safeCount(totalsRow.requested),
          autoplaySongs,
          autoplayPercent: songsPlayed ? Math.round((autoplaySongs / songsPlayed) * 100) : 0,
          uniqueArtists: safeCount(uniqueArtistsRow.n),
        },
        requesters,
        artists,
        songs,
        hosts,
        topHuddles,
      };
    },

    getHuddleFmSongsForUser(userId, { from = 0, to = Number.MAX_SAFE_INTEGER } = {}) {
      const id = String(userId || '');
      if (!id) {
        return [];
      }
      return bindAndFetchAll(
        database,
        `
        SELECT s.title, s.artist, s.huddle_id, h.channel_id, h.started_at
        FROM huddlefm_songs s
        JOIN huddles h ON h.call_id = s.huddle_id
        WHERE s.requester_id = $user_id AND s.autoplay = 0
          AND h.status = 'ended'
          AND h.started_at >= $from AND h.started_at < $to
      `,
        {
          $user_id: id,
          $from: Math.floor(Number(from) || 0),
          $to: Math.floor(Number(to) || Number.MAX_SAFE_INTEGER),
        },
      ).map((row) => ({
        title: row.title || '',
        artist: row.artist || '',
        channelId: row.channel_id || '',
        huddleId: row.huddle_id || '',
        startedAt: safeCount(row.started_at),
      }));
    },

    markHuddleFmSynced(huddleId, sessionsFound = 0) {
      const id = String(huddleId || '').trim();
      if (!id) {
        return;
      }
      bindAndRun(
        database,
        `
        INSERT INTO huddlefm_synced (huddle_id, synced_at, sessions_found)
        VALUES ($huddle_id, CURRENT_TIMESTAMP, $sessions_found)
        ON CONFLICT(huddle_id) DO UPDATE SET
          synced_at = CURRENT_TIMESTAMP,
          sessions_found = excluded.sessions_found
      `,
        { $huddle_id: id, $sessions_found: safeCount(sessionsFound) },
      );
      persist();
    },

    listHuddlesMissingHuddleFm(limit = 20) {
      const cutoff = Math.floor(Date.now() / 1000) - 10 * 60;
      return bindAndFetchAll(
        database,
        `
        SELECT h.* FROM huddles h
        WHERE h.status IN ('active', 'ended')
          AND h.channel_id <> ''
          AND h.thread_root_ts <> ''
          AND (
            h.status = 'active'
            OR (h.ended_at IS NOT NULL AND h.ended_at < $cutoff)
          )
          AND NOT EXISTS (SELECT 1 FROM huddlefm_synced s WHERE s.huddle_id = h.call_id)
        ORDER BY COALESCE(h.ended_at, h.started_at) DESC
        LIMIT $limit
      `,
        {
          $cutoff: cutoff,
          $limit: Math.max(1, Math.min(100, Math.floor(Number(limit)) || 20)),
        },
      );
    },

    /**
     * The four numbers the dashboard header needs, straight from SQL.
     *
     * Deliberately does not go near Slack, Cachet or Flaron, so the shell can
     * paint while the slower sections are still loading.
     */
    huddleOverview(channelIds = []) {
      const ids = Array.isArray(channelIds) ? channelIds.filter(Boolean) : [];
      if (ids.length === 0) {
        return { total: 0, active: 0, ended24h: 0, people: 0, points: 0, channels: 0 };
      }
      const placeholders = ids.map((_, index) => `$c${index}`).join(',');
      const params = Object.fromEntries(ids.map((id, index) => [`$c${index}`, String(id)]));
      const now = Math.floor(Date.now() / 1000);
      const row = bindAndFetchOne(
        database,
        `
        SELECT COUNT(1) AS total,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
          SUM(CASE WHEN status = 'ended' AND ended_at >= $since THEN 1 ELSE 0 END) AS ended24h,
          SUM(CASE WHEN status = 'opted_out' THEN 1 ELSE 0 END) AS optedOut,
          MAX(CASE WHEN status = 'ended' AND ended_at > started_at THEN ended_at - started_at END) AS longest,
          AVG(CASE WHEN status = 'ended' AND ended_at > started_at THEN ended_at - started_at END) AS average
        FROM huddles WHERE channel_id IN (${placeholders})
      `,
        { ...params, $since: now - 86400 },
      );
      const people = bindAndFetchOne(
        database,
        `
        SELECT COUNT(DISTINCT m.user_id) AS n FROM huddle_members m
        JOIN huddles h ON h.call_id = m.call_id
        WHERE h.channel_id IN (${placeholders})
      `,
        params,
      );
      const points = bindAndFetchOne(
        database,
        `
        SELECT COALESCE(SUM(a.points), 0) AS n FROM huddle_awards a
        JOIN huddles h ON h.call_id = a.huddle_id
        WHERE h.channel_id IN (${placeholders})
      `,
        params,
      );
      return {
        total: Number(row?.total) || 0,
        active: Number(row?.active) || 0,
        ended24h: Number(row?.ended24h) || 0,
        people: Number(people?.n) || 0,
        points: Number(points?.n) || 0,
        channels: ids.length,
        longestSeconds: Number(row?.longest) || 0,
        averageSeconds: Number(row?.average) || 0,
        optedOut: Number(row?.optedOut) || 0,
      };
    },

    listHuddles() {
      return bindAndFetchAll(database, 'SELECT * FROM huddles ORDER BY started_at DESC');
    },

    /** The newest huddles that have a channel and were not opted out. */
    listRecentHuddles(limit = 10) {
      return bindAndFetchAll(
        database,
        `
        SELECT * FROM huddles
        WHERE channel_id <> '' AND status <> 'opted_out'
        ORDER BY started_at DESC
        LIMIT $limit
      `,
        { $limit: Math.max(1, Math.min(200, Math.floor(Number(limit)) || 10)) },
      );
    },

    /**
     * Just the columns the dashboard totals need, for every huddle in a channel.
     * listHuddles() is SELECT *, which drags every other column along.
     */
    listHuddleStatRows() {
      return bindAndFetchAll(
        database,
        `
        SELECT call_id, channel_id, status, started_at, ended_at, participant_json FROM huddles
        WHERE channel_id <> ''
        ORDER BY started_at DESC
      `,
      );
    },

    /**
     * Everyone ever seen in a huddle, per channel, one row per (channel, person).
     * One query in place of one per huddle.
     */
    listHuddleChannelMembers() {
      return bindAndFetchAll(
        database,
        `
        SELECT DISTINCT h.channel_id AS channel_id, m.user_id AS user_id
        FROM huddle_members m
        JOIN huddles h ON h.call_id = m.call_id
        WHERE h.channel_id <> '' AND m.user_id <> ''
      `,
      );
    },

    /**
     * The huddle whose thread hangs off this message, or null.
     *
     * An empty ts never matches: every placeholder has an empty thread root,
     * so "the huddle with no thread" would be an arbitrary stranger's.
     */
    getHuddleByThreadRoot(threadRootTs) {
      const ts = String(threadRootTs || '');
      if (!ts) {
        return null;
      }
      return bindAndFetchOne(
        database,
        'SELECT * FROM huddles WHERE thread_root_ts = $ts ORDER BY started_at DESC LIMIT 1',
        { $ts: ts },
      );
    },

    /**
     * One row per huddle with the counts a list needs, sorted deliberately.
     *
     * This exists so the huddle list does not have to run a per-huddle query for
     * members and points from the client, and so the ordering is defined once.
     */
    listHuddleSummaries({ limit = 50, offset = 0, channelId = '', channelIds = null, sort = 'recent' } = {}) {
      // Looked up with hasOwn: "constructor" and friends are keys on any plain
      // object, and one of those as the sort put a function into the SQL.
      const orders = {
        recent: 'h.started_at DESC',
        longest: `(COALESCE(h.ended_at, CAST(strftime('%s', 'now') AS INTEGER)) - h.started_at) DESC`,
        points: 'points DESC, h.started_at DESC',
      };
      const order = Object.hasOwn(orders, sort) ? orders[sort] : orders.recent;
      // channelIds is the set the viewer is allowed to see, channelId is the
      // one they asked for. Both apply. channelIds used to replace channelId,
      // so picking a channel on the Huddles page filtered nothing, and an empty
      // scope fell through to "everything" instead of "nothing".
      if (Array.isArray(channelIds) && channelIds.length === 0) {
        return { total: 0, huddles: [] };
      }
      const scopedIds = Array.isArray(channelIds) ? channelIds : null;
      const filter = [
        scopedIds ? `AND channel_id IN (${scopedIds.map((_, index) => `$c${index}`).join(',')})` : '',
        channelId ? 'AND channel_id = $channel_id' : '',
      ].join(' ');
      const filterParams = {
        ...(scopedIds ? Object.fromEntries(scopedIds.map((id, index) => [`$c${index}`, String(id)])) : {}),
        ...(channelId ? { $channel_id: String(channelId) } : {}),
      };
      const rows = bindAndFetchAll(
        database,
        `
        SELECT h.call_id, h.channel_id, h.status, h.started_at, h.ended_at,
          (SELECT COUNT(*) FROM huddle_members m WHERE m.call_id = h.call_id) AS members,
          (SELECT COALESCE(SUM(a.points), 0) FROM huddle_awards a WHERE a.huddle_id = h.call_id) AS points
        FROM huddles h
        WHERE h.channel_id <> '' ${filter}
        ORDER BY ${order}
        LIMIT $limit OFFSET $offset
      `,
        {
          $limit: Math.max(1, Math.min(200, Math.floor(Number(limit)) || 50)),
          $offset: Number.isFinite(Number(offset)) ? Math.max(0, Math.floor(Number(offset))) : 0,
          ...filterParams,
        },
      );
      const total =
        Number(
          bindAndFetchOne(database, `SELECT COUNT(1) AS n FROM huddles WHERE channel_id <> '' ${filter}`, filterParams)
            ?.n,
        ) || 0;
      return {
        total,
        huddles: rows.map((row) => ({
          callId: row.call_id,
          channelId: row.channel_id,
          status: row.status,
          startedAt: Number(row.started_at) || 0,
          endedAt: row.ended_at ? Number(row.ended_at) : null,
          members: Number(row.members) || 0,
          points: Number(row.points) || 0,
        })),
      };
    },

    /** Huddles the bot still believes are running, oldest first. */
    /**
     * Drop placeholders for huddles whose channel was never confirmed.
     *
     * A join event can arrive before the thread message that names the channel.
     * The placeholder is held unverified, and if that message never turns up the
     * huddle was never in a channel the bot is in, so it is discarded rather than
     * left lying around in the database.
     */
    purgeUnverifiedHuddles(olderThanSeconds) {
      const cutoff = Math.floor(Date.now() / 1000) - Math.max(60, Number(olderThanSeconds) || 3600);
      // Any huddle still open with no channel, plus every unverified placeholder.
      // An ended row is left alone: history that is already closed is not this
      // sweep's business, and the migration decides what to do with it.
      const rows = bindAndFetchAll(
        database,
        `
        SELECT call_id FROM huddles
        WHERE (status = 'unverified' OR (channel_id = '' AND status IN ('active', 'opted_out')))
          AND started_at > 0 AND started_at < $cutoff
        `,
        { $cutoff: cutoff },
      );
      for (const row of rows) {
        bindAndRun(database, 'DELETE FROM huddle_members WHERE call_id = $call_id', { $call_id: row.call_id });
        bindAndRun(database, 'DELETE FROM huddle_attendance WHERE call_id = $call_id', { $call_id: row.call_id });
        // The award rows have to go too. purgeOrphanHuddles always did this and
        // this one did not, so a purged placeholder could leave awards behind
        // pointing at a huddle that no longer exists.
        bindAndRun(database, 'DELETE FROM huddle_awards WHERE huddle_id = $call_id', { $call_id: row.call_id });
        // Who was in a huddle the bot was never part of is not ours to keep.
        bindAndRun(database, 'DELETE FROM huddle_user_state WHERE call_id = $call_id', { $call_id: row.call_id });
        bindAndRun(database, 'DELETE FROM huddles WHERE call_id = $call_id', { $call_id: row.call_id });
      }
      if (rows.length > 0) {
        persist();
      }
      return rows.length;
    },

    /**
     * Housekeeping for the tables that only ever grew.
     *
     * The trigger log gets a row for every join and leave, and only the newest
     * hundred are ever shown. The presence table kept a row for everyone ever
     * seen in any huddle in the workspace. Sessions past their lifetime are
     * refused at the door but were never removed.
     */
    pruneStaleRows({ triggerLogDays = 90, sessionDays = 30 } = {}) {
      const before = (days) =>
        new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);
      // Joins and leaves are kept. They are the only record attendance can be
      // rebuilt from, and the rebuild rewrites every huddle: with those rows
      // gone it would rebuild the older ones to nothing and take their points.
      bindAndRun(
        database,
        "DELETE FROM trigger_log WHERE created_at < $cutoff AND action NOT IN ('huddle_join', 'huddle_leave')",
        { $cutoff: before(triggerLogDays) },
      );
      let removed = getRowsChanged(database);
      bindAndRun(database, 'DELETE FROM huddle_user_state WHERE is_in = 0 AND updated_at < $cutoff', {
        $cutoff: before(1),
      });
      removed += getRowsChanged(database);
      bindAndRun(database, 'DELETE FROM dashboard_sessions WHERE created_at < $cutoff OR last_seen_at < $cutoff', {
        $cutoff: before(sessionDays),
      });
      removed += getRowsChanged(database);
      if (removed > 0) {
        persist();
      }
      return removed;
    },

    /**
     * Drop closed huddles that never got a channel.
     *
     * These are the leftovers from before huddles were attributed to a channel
     * (late September, 439 of them). With no channel they can never be shown,
     * scored, reviewed or linked: every reader filters them out. They only make
     * `listHuddles()` slower and inflate the orphan count on the admin tab, so
     * the closed ones are removed along with their member and award rows. The
     * live placeholder version of the same thing is handled by
     * purgeUnverifiedHuddles.
     */
    /** Remove one huddle and everything attached to it. Used when a huddle is
     * discovered to be in a channel Asteria is not in, or a channel is banned. */
    deleteHuddle(callId) {
      const id = String(callId || '');
      if (!id) {
        return false;
      }
      const existing = bindAndFetchOne(database, 'SELECT call_id FROM huddles WHERE call_id = $call_id', {
        $call_id: id,
      });
      if (!existing) {
        return false;
      }
      bindAndRun(database, 'DELETE FROM huddle_members WHERE call_id = $call_id', { $call_id: id });
      bindAndRun(database, 'DELETE FROM huddle_attendance WHERE call_id = $call_id', { $call_id: id });
      bindAndRun(database, 'DELETE FROM huddle_awards WHERE huddle_id = $call_id', { $call_id: id });
      bindAndRun(database, 'DELETE FROM huddle_targets WHERE huddle_id = $call_id', { $call_id: id });
      bindAndRun(database, 'DELETE FROM huddles WHERE call_id = $call_id', { $call_id: id });
      persist();
      return true;
    },

    purgeOrphanHuddles() {
      const rows = bindAndFetchAll(database, `SELECT call_id FROM huddles WHERE channel_id = '' AND status = 'ended'`);
      for (const row of rows) {
        bindAndRun(database, 'DELETE FROM huddle_members WHERE call_id = $call_id', { $call_id: row.call_id });
        bindAndRun(database, 'DELETE FROM huddle_attendance WHERE call_id = $call_id', { $call_id: row.call_id });
        bindAndRun(database, 'DELETE FROM huddle_awards WHERE huddle_id = $call_id', { $call_id: row.call_id });
        bindAndRun(database, 'DELETE FROM huddles WHERE call_id = $call_id', { $call_id: row.call_id });
      }
      if (rows.length > 0) {
        persist();
      }
      return rows.length;
    },

    listActiveHuddles() {
      // A channel_id is required, so the reconciler never touches a huddle the
      // bot has not confirmed it is inside.
      return bindAndFetchAll(
        database,
        `
        SELECT * FROM huddles
        WHERE status = 'active' AND started_at > 0 AND channel_id <> ''
        ORDER BY started_at ASC
        `,
      );
    },

    /**
     * When we last heard anything about a huddle, as epoch seconds, or 0.
     *
     * Used to decide whether a huddle has gone quiet enough to be worth asking
     * Slack about. A huddle people are still joining and leaving in is never
     * polled, which keeps the reconciler off Slack almost entirely.
     */
    lastHuddleActivityAt(callId) {
      const row = bindAndFetchOne(
        database,
        `
        SELECT MAX(m.last_seen_at) AS member_at, h.last_seen_at AS huddle_at
        FROM huddles h
        LEFT JOIN huddle_members m ON m.call_id = h.call_id
        WHERE h.call_id = $call_id
      `,
        { $call_id: callId },
      );
      return Math.max(toEpochSeconds(row?.member_at), toEpochSeconds(row?.huddle_at));
    },

    /** Everyone still flagged as in a huddle is not in it any more. */
    clearHuddleMembers(callId) {
      bindAndRun(database, 'UPDATE huddle_members SET is_in = 0 WHERE call_id = $call_id AND is_in = 1', {
        $call_id: callId,
      });
      persist();
    },

    /**
     * Rewrite huddles that were closed at exactly the stale window's length.
     *
     * The old sweep gave up on a huddle and wrote `started_at + 12h` as its end,
     * so the stored duration says nothing about how long the huddle actually
     * ran. The last time any member was recorded as present bounds it from
     * above, and that is what these rows are moved to.
     *
     * Only rows matching the exact placeholder are touched, so this is safe to
     * run repeatedly and cannot shorten a huddle that ended normally.
     */
    repairPlaceholderHuddleEnds(windowSeconds = 12 * 60 * 60) {
      const rows = bindAndFetchAll(
        database,
        `
        SELECT h.call_id, h.started_at, MAX(m.last_seen_at) AS last_seen
        FROM huddles h
        JOIN huddle_members m ON m.call_id = h.call_id
        WHERE h.status = 'ended' AND (h.ended_at - h.started_at) = $window
        GROUP BY h.call_id
      `,
        { $window: windowSeconds },
      );
      let changed = 0;
      for (const row of rows) {
        const endedAt = toEpochSeconds(row.last_seen);
        // Only accept something inside the window, otherwise the row was closed
        // for a real reason and the placeholder length is a coincidence.
        if (!Number.isFinite(endedAt) || endedAt <= row.started_at || endedAt >= row.started_at + windowSeconds) {
          continue;
        }
        bindAndRun(database, "UPDATE huddles SET ended_at = $ended_at WHERE call_id = $call_id AND status = 'ended'", {
          $ended_at: endedAt,
          $call_id: row.call_id,
        });
        changed += 1;
      }
      persist();
      const durations = bindAndFetchAll(
        database,
        "SELECT (ended_at - started_at) AS d FROM huddles WHERE status = 'ended' AND ended_at > started_at ORDER BY d",
      ).map((row) => Number(row.d));
      return {
        rows: changed,
        medianSeconds: durations[Math.floor(durations.length / 2)] ?? 0,
        total: durations.length,
      };
    },

    upsertHuddle({
      callId,
      channelId = '',
      channelName = '',
      createdBy = '',
      startedAt = 0,
      endedAt = null,
      threadRootTs = '',
      participantHistory = [],
      // When Slack last told us about this huddle, as epoch seconds. Defaults to
      // now, which is right for a row we have just created. It is passed
      // explicitly when replaying an older huddle_thread message, because
      // CURRENT_TIMESTAMP would otherwise make a two hour old huddle look like
      // it was reported on a moment ago and the reconciler would never poll it.
      lastSeenAt = 0,
      // Only used when the row is created. 'unverified' marks a huddle that was
      // seen joining before we knew which channel it was in; it may not be scored,
      // reviewed, shown or linked until a thread message proves the bot is inside.
      status = 'active',
    }) {
      const currentHuddle = this.getHuddle(callId);
      const mergedStartedAt =
        startedAt > 0 ? startedAt : currentHuddle?.started_at > 0 ? currentHuddle.started_at : startedAt;
      const mergedEndedAt = endedAt ?? currentHuddle?.ended_at ?? null;
      const mergedStatus = currentHuddle?.status || status;
      bindAndRun(
        database,
        `
        INSERT INTO huddles (call_id, channel_id, channel_name, created_by, started_at, ended_at, thread_root_ts, participant_json, status, last_seen_at, created_at)
        VALUES ($call_id, $channel_id, $channel_name, $created_by, $started_at, $ended_at, $thread_root_ts, $participant_json, $status, $last_seen_at, CURRENT_TIMESTAMP)
        ON CONFLICT(call_id) DO UPDATE SET
          -- A huddle row is created by the join event, which carries no channel,
          -- and the channel only arrives with the later thread message. Updating
          -- unconditionally meant any event without a channel wiped a channel we
          -- already knew, losing the attribution that points and per-channel
          -- stats depend on.
          channel_id = CASE
            WHEN excluded.channel_id <> '' THEN excluded.channel_id
            ELSE huddles.channel_id
          END,
          -- Same reasoning for everything else the join event cannot know. A
          -- later payload without a thread root used to blank thread_root_ts,
          -- which broke fetchRoomState for good: the huddle could then never be
          -- verified, reconciled or ended from Slack's own room state.
          channel_name = CASE
            WHEN excluded.channel_name <> '' THEN excluded.channel_name
            ELSE huddles.channel_name
          END,
          created_by = CASE
            WHEN excluded.created_by <> '' THEN excluded.created_by
            ELSE huddles.created_by
          END,
          started_at = excluded.started_at,
          ended_at = excluded.ended_at,
          thread_root_ts = CASE
            WHEN excluded.thread_root_ts <> '' THEN excluded.thread_root_ts
            ELSE huddles.thread_root_ts
          END,
          -- participant_json only ever grows, so an empty list is a payload that
          -- did not carry it rather than a huddle whose history was erased.
          participant_json = CASE
            WHEN excluded.participant_json NOT IN ('', '[]') THEN excluded.participant_json
            ELSE huddles.participant_json
          END,
          status = excluded.status,
          last_seen_at = excluded.last_seen_at
      `,
        {
          $call_id: callId,
          $channel_id: channelId,
          $channel_name: channelName,
          $created_by: createdBy,
          $started_at: mergedStartedAt,
          $ended_at: mergedEndedAt,
          $thread_root_ts: threadRootTs,
          $participant_json: JSON.stringify(participantHistory ?? []),
          $status: mergedStatus,
          $last_seen_at: lastSeenAt > 0 ? lastSeenAt : Math.floor(Date.now() / 1000),
        },
      );
      persist();
      return this.getHuddle(callId);
    },

    setHuddleStatus(callId, status, endedAt = null) {
      bindAndRun(
        database,
        `
        UPDATE huddles SET
          status = $status,
          ended_at = COALESCE($ended_at, ended_at),
          last_seen_at = CURRENT_TIMESTAMP
        WHERE call_id = $call_id AND status IN ('active', 'opted_out', 'unverified')
      `,
        {
          $call_id: callId,
          $status: status,
          $ended_at: endedAt,
        },
      );
      const changes = getRowsChanged(database);
      // The end of a huddle decides whether the summary and the review prompt
      // are posted. Left in the write window, a hard kill meant the restart
      // found it still running and posted both again.
      if (changes > 0 && endedAt != null) {
        persistNow();
      } else {
        persist();
      }
      return changes > 0;
    },

    setHuddleOptedOut(callId) {
      bindAndRun(
        database,
        `
        UPDATE huddles SET status = 'opted_out', last_seen_at = CURRENT_TIMESTAMP
        WHERE call_id = $call_id AND status IN ('active', 'unverified')
      `,
        {
          $call_id: callId,
        },
      );
      const changes = getRowsChanged(database);
      persist();
      return changes > 0;
    },

    reactivateHuddle(callId) {
      bindAndRun(
        database,
        `
        UPDATE huddles SET status = 'active', ended_at = NULL, last_seen_at = CURRENT_TIMESTAMP
        WHERE call_id = $call_id AND status IN ('opted_out', 'ended')
      `,
        {
          $call_id: callId,
        },
      );
      const changes = getRowsChanged(database);
      persist();
      return changes > 0;
    },

    listStaleActiveHuddles(beforeStartedAt) {
      return bindAndFetchAll(
        database,
        `
        SELECT * FROM huddles
        WHERE status = 'active' AND started_at > 0 AND started_at < $before_started_at
      `,
        {
          $before_started_at: beforeStartedAt,
        },
      );
    },

    setHuddleLastReplyTs(callId, ts) {
      bindAndRun(
        database,
        `
        UPDATE huddles SET last_reply_ts = $ts, last_seen_at = CURRENT_TIMESTAMP
        WHERE call_id = $call_id
      `,
        {
          $call_id: callId,
          $ts: ts,
        },
      );
      persist();
    },

    awardHuddlePoints(userId, points, channelId = '') {
      const award = Math.max(0, Math.floor(points));
      if (!userId || award <= 0 || this.isDashboardUserBlocked(userId)) {
        return;
      }
      bindAndRun(
        database,
        `
        INSERT INTO huddle_leaderboard (user_id, points, updated_at)
        VALUES ($user_id, $points, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          points = huddle_leaderboard.points + excluded.points,
          updated_at = CURRENT_TIMESTAMP
      `,
        {
          $user_id: userId,
          $points: award,
        },
      );
      // Attributed copy, so the leaderboard can be scoped to the channels the bot is in.
      if (channelId) {
        bindAndRun(
          database,
          `
          INSERT INTO huddle_channel_points (channel_id, user_id, points, updated_at)
          VALUES ($channel_id, $user_id, $points, CURRENT_TIMESTAMP)
          ON CONFLICT(channel_id, user_id) DO UPDATE SET
            points = huddle_channel_points.points + excluded.points,
            updated_at = CURRENT_TIMESTAMP
        `,
          {
            $channel_id: channelId,
            $user_id: userId,
            $points: award,
          },
        );
      }
      persist();
    },

    _leaderboardRows(channelIds = null, limit = null) {
      const limitClause = limit == null ? '' : 'LIMIT $limit';
      const limitParam = limit == null ? {} : { $limit: Math.max(1, Math.min(10000, Number(limit) || 100)) };
      const blocked = `user_id NOT IN (
        SELECT slack_user_id FROM dashboard_users
        WHERE leaderboard_opt_in = 0 OR banned = 1 OR is_bot = 1
      )`;
      if (Array.isArray(channelIds)) {
        if (channelIds.length === 0) {
          return [];
        }
        const placeholders = channelIds.map((_, index) => `$channel_${index}`).join(', ');
        const params = { ...limitParam };
        channelIds.forEach((channelId, index) => {
          params[`$channel_${index}`] = channelId;
        });
        return bindAndFetchAll(
          database,
          `
          SELECT user_id, SUM(points) AS points
          FROM (
            SELECT user_id, SUM(points) AS points
            FROM huddle_channel_points
            WHERE channel_id IN (${placeholders})
            GROUP BY user_id
            UNION ALL
            SELECT user_id, SUM(points) AS points
            FROM manual_points
            GROUP BY user_id
          ) AS totals
          WHERE ${blocked}
          GROUP BY user_id
          HAVING SUM(points) > 0
          ORDER BY points DESC, user_id ASC
          ${limitClause}
        `,
          params,
        );
      }
      return bindAndFetchAll(
        database,
        `
        SELECT user_id, points FROM huddle_leaderboard
        WHERE ${blocked}
        ORDER BY points DESC, updated_at ASC, user_id ASC
        ${limitClause}
      `,
        limitParam,
      );
    },

    listHuddleLeaderboard(limit = 50, channelIds = null) {
      return this._leaderboardRows(channelIds, limit);
    },

    listHuddleLeaderboardAll(channelIds = null) {
      return this._leaderboardRows(channelIds, null);
    },

    /** Every stored leaderboard row, including hidden or blocked accounts, for admin views. */
    listHuddleLeaderboardRaw(limit = 2000) {
      return bindAndFetchAll(
        database,
        'SELECT user_id, points FROM huddle_leaderboard ORDER BY points DESC, user_id ASC LIMIT $limit',
        { $limit: Math.max(1, Math.min(10000, Number(limit) || 2000)) },
      );
    },

    getHuddleLeaderboardEntry(userId, channelIds = null) {
      const id = String(userId || '');
      if (!id) {
        return { points: 0, rank: 0, ranked: 0 };
      }
      const rows = this._leaderboardRows(channelIds, null);
      const index = rows.findIndex((row) => row.user_id === id);
      const points = index === -1 ? 0 : Number(rows[index].points) || 0;
      return {
        points,
        rank: index === -1 ? 0 : index + 1,
        ranked: rows.filter((row) => Number(row.points) > 0).length,
      };
    },

    listUserHuddles(userId, { limit = 50 } = {}) {
      const id = String(userId || '');
      if (!id) {
        return [];
      }
      return bindAndFetchAll(
        database,
        `
        SELECT h.call_id, h.channel_id, COALESCE(NULLIF(c.name, ''), h.channel_name, '') AS channel_name,
               h.started_at, h.ended_at, h.status,
               COALESCE(a.points, 0) AS points, COALESCE(a.reasons, '[]') AS reasons,
               COALESCE((SELECT SUM(
                 CASE
                   WHEN ha.left_at IS NOT NULL THEN MAX(0, ha.left_at - ha.joined_at)
                   WHEN h.ended_at IS NOT NULL THEN MAX(0, h.ended_at - ha.joined_at)
                   ELSE 0
                 END
               ) FROM huddle_attendance ha WHERE ha.call_id = h.call_id AND ha.user_id = $user_id), 0) AS seconds
        FROM huddle_members m
        JOIN huddles h ON h.call_id = m.call_id
        LEFT JOIN huddle_channels c ON c.channel_id = h.channel_id
        LEFT JOIN huddle_awards a ON a.huddle_id = h.call_id AND a.user_id = m.user_id
        WHERE m.user_id = $user_id AND h.status NOT IN ('opted_out', 'unverified')
        ORDER BY h.started_at DESC
        LIMIT $limit
      `,
        { $user_id: id, $limit: Math.max(1, Math.min(500, Number(limit) || 50)) },
      ).map((row) => ({
        callId: row.call_id,
        channelId: row.channel_id || '',
        channelName: row.channel_name || '',
        startedAt: Number(row.started_at) || 0,
        endedAt: row.ended_at ? Number(row.ended_at) : null,
        status: row.status || 'ended',
        points: Number(row.points) || 0,
        reasons: parseJsonList(row.reasons),
        seconds: Number(row.seconds) || 0,
      }));
    },

    /**
     * Lifetime points vs the attributed per-channel copy. The attributed table is
     * what a scoped leaderboard is built from, so a lifetime total with nothing
     * attributed means every scoped query silently degrades to "no data".
     */
    huddlePointTotals() {
      const lifetime = bindAndFetchOne(database, 'SELECT COALESCE(SUM(points), 0) AS points FROM huddle_leaderboard');
      const attributed = bindAndFetchOne(
        database,
        'SELECT COALESCE(SUM(points), 0) AS points, COUNT(1) AS rows FROM huddle_channel_points',
      );
      return {
        lifetime: Number(lifetime.points) || 0,
        attributed: Number(attributed.points) || 0,
        rows: Number(attributed.rows) || 0,
      };
    },

    /**
     * Rebuild huddle_channel_points from the huddles themselves. `computeAwards`
     * is injected (rather than imported) so the store keeps no dependency on the
     * scoring layer, and so a full replace can never double count: this wipes
     * the attributed copy and rewrites it from the source huddles.
     */
    rebuildHuddleChannelPoints(computeAwards) {
      if (typeof computeAwards !== 'function') {
        throw new TypeError('rebuildHuddleChannelPoints requires a computeAwards function');
      }
      const huddles = bindAndFetchAll(
        database,
        "SELECT * FROM huddles WHERE status = 'ended' AND channel_id IS NOT NULL AND channel_id != ''",
      );
      const totals = new Map();
      let failed = 0;
      for (const huddle of huddles) {
        let awards;
        try {
          awards = computeAwards(huddle, this.listHuddleMembers(huddle.call_id));
        } catch {
          // One unreadable huddle must not abandon the whole rebuild.
          failed++;
          continue;
        }
        if (!awards) {
          failed++;
          continue;
        }
        const entries = awards instanceof Map ? awards : new Map(Object.entries(awards));
        for (const [userId, value] of entries) {
          if (!userId || !huddle.channel_id) {
            continue;
          }
          const raw = typeof value === 'object' && value !== null ? value.points : value;
          const points = Math.max(0, Math.floor(Number(raw) || 0));
          if (!points) {
            continue;
          }
          const key = `${huddle.channel_id}\u0000${userId}`;
          totals.set(key, (totals.get(key) || 0) + points);
        }
      }
      // The delete below is destructive, and a scoring bug that made every huddle
      // fail would otherwise replace a working board with an empty one. Refuse
      // instead, so the next run can try again with the same old data intact.
      if (huddles.length && !totals.size) {
        throw new Error(
          `rebuildHuddleChannelPoints computed no points from ${huddles.length} huddle(s); keeping the existing table`,
        );
      }
      bindAndRun(database, 'DELETE FROM huddle_channel_points');
      let points = 0;
      for (const [key, total] of totals) {
        const [channelId, userId] = key.split('\u0000');
        points += total;
        bindAndRun(
          database,
          `
          INSERT INTO huddle_channel_points (channel_id, user_id, points, updated_at)
          VALUES ($channel_id, $user_id, $points, CURRENT_TIMESTAMP)
          ON CONFLICT(channel_id, user_id) DO UPDATE SET
            points = excluded.points,
            updated_at = CURRENT_TIMESTAMP
        `,
          { $channel_id: channelId, $user_id: userId, $points: total },
        );
      }
      return { huddles: huddles.length, rows: totals.size, points, failed };
    },

    /** Remember a channel name we learned from Slack so it survives a restart. */
    setHuddleChannelName(channelId, name) {
      const clean = String(name || '')
        .trim()
        .replace(/^#/, '');
      if (!channelId || !clean) {
        return false;
      }
      bindAndRun(
        database,
        `
        INSERT INTO huddle_channels (channel_id, name) VALUES ($channel_id, $name)
        ON CONFLICT(channel_id) DO UPDATE SET name = excluded.name
      `,
        { $channel_id: channelId, $name: clean },
      );
      return true;
    },

    // createdAt lets the historical rebuild and its tests write trail rows that
    // carry a real timestamp. It is an explicit override rather than a silent
    // default, so live callers keep using the database clock.
    recordTriggerLog({ userId = '', action, detail = '', channelId = '', createdAt = null }) {
      if (!action) {
        return;
      }
      bindAndRun(
        database,
        `
        INSERT INTO trigger_log (user_id, action, detail, channel_id, created_at)
        VALUES ($user_id, $action, $detail, $channel_id, COALESCE($created_at, CURRENT_TIMESTAMP))
      `,
        {
          $created_at: createdAt,
          $user_id: userId,
          $action: action,
          $detail: detail,
          $channel_id: channelId,
        },
      );
      persist();
    },

    /**
     * Every join and leave event ever recorded, grouped by huddle.
     *
     * listTriggerLog is capped at 100 rows for the admin view, which is far too
     * few to rebuild attendance from, so the audit trail gets its own reader.
     */
    listHuddleTrailEvents() {
      return bindAndFetchAll(
        database,
        `
        SELECT detail AS call_id, user_id, action, created_at
        FROM trigger_log
        WHERE action IN ('huddle_join', 'huddle_leave') AND detail != ''
        ORDER BY id ASC
        `,
      );
    },

    /**
     * Who Slack currently believes is inside a given huddle, with the moment
     * each state was last written.
     *
     * A huddle held as an unverified placeholder records joins but no
     * attendance, because the channel is not known yet. When the channel is
     * confirmed those joins are replayed, and `since` is the only record of when
     * they actually happened. Replaying them at "now" credited people from the
     * moment the thread message arrived instead of the moment they joined.
     */
    listUsersInHuddleSince(callId) {
      return bindAndFetchAll(
        database,
        `
        SELECT user_id, CAST(strftime('%s', updated_at) AS INTEGER) AS since
        FROM huddle_user_state
        WHERE call_id = $call_id AND is_in = 1
      `,
        { $call_id: String(callId || '') },
      );
    },

    /**
     * Everything logged about one huddle, oldest first, for the admin timeline.
     * Some rows suffix detail with `:extra` (for example the partial-attendance
     * count), so both exact and prefixed details match.
     */
    listHuddleTriggerLog(callId, limit = 500) {
      const id = String(callId || '');
      if (!id) {
        return [];
      }
      return bindAndFetchAll(
        database,
        `
        SELECT id, user_id, action, detail, channel_id, created_at
        FROM trigger_log
        WHERE detail = $call_id OR detail LIKE $prefix
        ORDER BY id ASC
        LIMIT $limit
      `,
        {
          $call_id: id,
          $prefix: `${id}:%`,
          $limit: Math.max(1, Math.min(1000, Number(limit) || 500)),
        },
      );
    },

    listTriggerLog(limit = 50, channelIds = null) {
      if (Array.isArray(channelIds)) {
        if (channelIds.length === 0) {
          return [];
        }
        const placeholders = channelIds.map((_, index) => `$channel_${index}`).join(', ');
        const params = {
          $limit: Math.max(1, Math.min(100, limit)),
        };
        channelIds.forEach((channelId, index) => {
          params[`$channel_${index}`] = channelId;
        });
        // Rows logged before the channel was known resolve it through the huddle they belong to.
        return bindAndFetchAll(
          database,
          `
          SELECT t.id, t.user_id, t.action, t.detail, t.created_at,
                 COALESCE(NULLIF(t.channel_id, ''), h.channel_id, '') AS channel_id
          FROM trigger_log t
          LEFT JOIN huddles h ON h.call_id = t.detail
          WHERE COALESCE(NULLIF(t.channel_id, ''), h.channel_id, '') IN (${placeholders})
          ORDER BY t.id DESC
          LIMIT $limit
        `,
          params,
        );
      }

      return bindAndFetchAll(
        database,
        `
        SELECT id, user_id, action, detail, channel_id, created_at FROM trigger_log
        ORDER BY id DESC
        LIMIT $limit
      `,
        {
          $limit: Math.max(1, Math.min(100, limit)),
        },
      );
    },

    /**
     * Every channel that has at least one huddle.
     *
     * The dashboard filter used to be built from the current page of results, so
     * a channel whose last huddle was older than that page vanished from the
     * dropdown and could not be filtered to at all.
     */
    listHuddleChannelIds({ channelIds = null } = {}) {
      const scopedIds = Array.isArray(channelIds) && channelIds.length ? channelIds : null;
      const filter = scopedIds ? `AND channel_id IN (${scopedIds.map((_, index) => `$c${index}`).join(',')})` : '';
      const params = scopedIds ? Object.fromEntries(scopedIds.map((id, index) => [`$c${index}`, String(id)])) : {};
      return bindAndFetchAll(
        database,
        `
        SELECT DISTINCT channel_id FROM huddles
        WHERE channel_id != '' ${filter}
        ORDER BY channel_id
      `,
        params,
      ).map((row) => row.channel_id);
    },

    getHuddleChannel(channelId) {
      if (!channelId) {
        return null;
      }
      return bindAndFetchOne(database, 'SELECT * FROM huddle_channels WHERE channel_id = $channel_id', {
        $channel_id: channelId,
      });
    },

    /** Has this person ever been in a huddle in this channel? */
    hasHuddleMemberInChannel(userId, channelId) {
      return Boolean(
        bindAndFetchOne(
          database,
          `
          SELECT 1 AS ok FROM huddle_members m
          JOIN huddles h ON h.call_id = m.call_id
          WHERE m.user_id = $user_id AND h.channel_id = $channel_id
          LIMIT 1
        `,
          { $user_id: String(userId || ''), $channel_id: String(channelId || '') },
        ),
      );
    },

    listHuddleChannels() {
      return bindAndFetchAll(database, 'SELECT * FROM huddle_channels ORDER BY channel_id');
    },

    // ---- Pass-through channels -------------------------------------------------
    //
    // A pass-through channel is one people can ask to be let into. The owner
    // writes the questions once; every request is a form, an announcement in the
    // main channel, and a vote in the thread under it.

    listPassthroughChannels() {
      return bindAndFetchAll(
        database,
        'SELECT * FROM passthrough_channels ORDER BY created_at ASC, channel_id ASC',
      ).map((row) => ({ ...row, questions: parsePassthroughQuestions(row.questions) }));
    },

    getPassthroughChannel(channelId) {
      if (!channelId) {
        return null;
      }
      const row = bindAndFetchOne(database, 'SELECT * FROM passthrough_channels WHERE channel_id = $channel_id', {
        $channel_id: String(channelId),
      });
      return row ? { ...row, questions: parsePassthroughQuestions(row.questions) } : null;
    },

    upsertPassthroughChannel({ channelId, label = '', questions = [], mainChannelId = '', enabled = true }) {
      const id = String(channelId || '').trim();
      if (!id) {
        return false;
      }
      bindAndRun(
        database,
        `
        INSERT INTO passthrough_channels (channel_id, label, questions, main_channel_id, enabled)
        VALUES ($channel_id, $label, $questions, $main_channel_id, $enabled)
        ON CONFLICT(channel_id) DO UPDATE SET
          label = excluded.label,
          questions = excluded.questions,
          main_channel_id = excluded.main_channel_id,
          enabled = excluded.enabled,
          updated_at = CURRENT_TIMESTAMP
      `,
        {
          $channel_id: id,
          $label: String(label || ''),
          $questions: JSON.stringify(normalizePassthroughQuestions(questions)),
          $main_channel_id: String(mainChannelId || ''),
          $enabled: enabled ? 1 : 0,
        },
      );
      persist();
      return true;
    },

    setPassthroughAnchor(channelId, anchorTs) {
      if (!channelId) {
        return false;
      }
      bindAndRun(
        database,
        'UPDATE passthrough_channels SET anchor_ts = $anchor_ts, updated_at = CURRENT_TIMESTAMP WHERE channel_id = $channel_id',
        { $channel_id: String(channelId), $anchor_ts: String(anchorTs || '') },
      );
      persist();
      return true;
    },

    removePassthroughChannel(channelId) {
      if (!channelId) {
        return false;
      }
      bindAndRun(database, 'DELETE FROM passthrough_channels WHERE channel_id = $channel_id', {
        $channel_id: String(channelId),
      });
      persist();
      return true;
    },

    createPassthroughRequest({ channelId, userId, answers = [], mainChannelId = '' }) {
      bindAndRun(
        database,
        `
        INSERT INTO passthrough_requests (channel_id, user_id, answers, main_channel_id)
        VALUES ($channel_id, $user_id, $answers, $main_channel_id)
      `,
        {
          $channel_id: String(channelId || ''),
          $user_id: String(userId || ''),
          $answers: JSON.stringify(Array.isArray(answers) ? answers : []),
          $main_channel_id: String(mainChannelId || ''),
        },
      );
      persist();
      const row = bindAndFetchOne(database, 'SELECT * FROM passthrough_requests ORDER BY id DESC LIMIT 1');
      return row ? { ...row, answers: parsePassthroughAnswers(row.answers) } : null;
    },

    setPassthroughRequestMessages(id, { messageTs, threadTs, voteTs, decisionTs } = {}) {
      const sets = [];
      const params = { $id: Number(id) };
      if (messageTs !== undefined) {
        sets.push('message_ts = $message_ts');
        params.$message_ts = String(messageTs || '');
      }
      if (threadTs !== undefined) {
        sets.push('thread_ts = $thread_ts');
        params.$thread_ts = String(threadTs || '');
      }
      if (voteTs !== undefined) {
        sets.push('vote_ts = $vote_ts');
        params.$vote_ts = String(voteTs || '');
      }
      if (decisionTs !== undefined) {
        sets.push('decision_ts = $decision_ts');
        params.$decision_ts = String(decisionTs || '');
      }
      if (sets.length === 0) {
        return false;
      }
      bindAndRun(database, `UPDATE passthrough_requests SET ${sets.join(', ')} WHERE id = $id`, params);
      persist();
      return true;
    },

    getPassthroughRequest(id) {
      const row = bindAndFetchOne(database, 'SELECT * FROM passthrough_requests WHERE id = $id', { $id: Number(id) });
      return row ? { ...row, answers: parsePassthroughAnswers(row.answers) } : null;
    },

    /**
     * Settle an open request, once. Returns false when it was already settled,
     * so two presses of Approve, or an Approve and a Deny a moment apart,
     * cannot both go through.
     */
    claimPassthroughRequest(id, status) {
      const next = String(status || '');
      if (next !== 'approved' && next !== 'denied') {
        return false;
      }
      const row = bindAndFetchOne(database, 'SELECT status FROM passthrough_requests WHERE id = $id', {
        $id: Number(id),
      });
      if (!row || row.status !== 'open') {
        return false;
      }
      bindAndRun(
        database,
        "UPDATE passthrough_requests SET status = $status, decided_at = CURRENT_TIMESTAMP WHERE id = $id AND status = 'open'",
        { $id: Number(id), $status: next },
      );
      // A decision is acted on in Slack straight away, so it is on disk first.
      persistNow();
      return true;
    },

    listPassthroughRequests({ limit = 25, status = '' } = {}) {
      const capped = Math.max(1, Number(limit) || 25);
      const rows = status
        ? bindAndFetchAll(
            database,
            'SELECT * FROM passthrough_requests WHERE status = $status ORDER BY id DESC LIMIT $limit',
            { $status: String(status), $limit: capped },
          )
        : bindAndFetchAll(database, 'SELECT * FROM passthrough_requests ORDER BY id DESC LIMIT $limit', {
            $limit: capped,
          });
      return rows.map((row) => ({ ...row, answers: parsePassthroughAnswers(row.answers) }));
    },

    setPassthroughRequestStatus(id, status) {
      const next = String(status || 'open');
      // A decision is stamped with its time, because a denial starts a wait.
      const decidedAt = next === 'open' ? "''" : 'CURRENT_TIMESTAMP';
      bindAndRun(
        database,
        `UPDATE passthrough_requests SET status = $status, decided_at = ${decidedAt} WHERE id = $id`,
        { $id: Number(id), $status: next },
      );
      persist();
      return true;
    },

    /**
     * The newest request one person made for one channel, optionally filtered by
     * status. Used to enforce the waiting period after a denial.
     */
    getLatestPassthroughRequest({ channelId = '', userId = '', status = '' } = {}) {
      const params = { $channel_id: String(channelId || ''), $user_id: String(userId || '') };
      const statusClause = status ? 'AND status = $status' : '';
      if (status) {
        params.$status = String(status);
      }
      const row = bindAndFetchOne(
        database,
        `SELECT * FROM passthrough_requests WHERE channel_id = $channel_id AND user_id = $user_id ${statusClause} ORDER BY id DESC LIMIT 1`,
        params,
      );
      return row ? { ...row, answers: parsePassthroughAnswers(row.answers) } : null;
    },

    /**
     * One vote per person per request. Voting the other way replaces the vote
     * rather than adding a second one, and an empty vote withdraws it.
     */
    recordPassthroughVote(requestId, userId, vote) {
      const id = Number(requestId);
      const voter = String(userId || '');
      if (!id || !voter) {
        return false;
      }
      if (!vote) {
        bindAndRun(database, 'DELETE FROM passthrough_votes WHERE request_id = $id AND user_id = $user_id', {
          $id: id,
          $user_id: voter,
        });
        persist();
        return true;
      }
      bindAndRun(
        database,
        `
        INSERT INTO passthrough_votes (request_id, user_id, vote) VALUES ($id, $user_id, $vote)
        ON CONFLICT(request_id, user_id) DO UPDATE SET vote = excluded.vote, created_at = CURRENT_TIMESTAMP
      `,
        { $id: id, $user_id: voter, $vote: String(vote) },
      );
      persist();
      return true;
    },

    countPassthroughVotes(requestId) {
      const counts = { yes: 0, no: 0 };
      for (const row of bindAndFetchAll(
        database,
        'SELECT vote, COUNT(1) AS n FROM passthrough_votes WHERE request_id = $id GROUP BY vote',
        { $id: Number(requestId) },
      )) {
        if (row.vote === 'yes' || row.vote === 'no') {
          counts[row.vote] = Number(row.n) || 0;
        }
      }
      return counts;
    },

    /**
     * Channels we know about: explicitly configured ones plus any channel we have
     * recorded a huddle in. Unconfigured channels report sensible defaults.
     */
    listTrackedHuddleChannels() {
      const configured = new Map(
        bindAndFetchAll(database, 'SELECT * FROM huddle_channels').map((row) => [row.channel_id, row]),
      );
      for (const row of bindAndFetchAll(
        database,
        `
        SELECT channel_id, MAX(channel_name) AS channel_name FROM huddles
        WHERE channel_id != ''
        GROUP BY channel_id
      `,
      )) {
        if (!configured.has(row.channel_id)) {
          configured.set(row.channel_id, {
            channel_id: row.channel_id,
            name: row.channel_name || '',
            enabled: 1,
            auto_replies: 1,
            restrict_triggers: 0,
            owner_ids: '[]',
            paused_until: 0,
            configured: false,
            is_private: -1,
            condensed_review: 0,
            bot_banned: 0,
            triggers_enabled: 1,
          });
        } else if (row.channel_name && !configured.get(row.channel_id).name) {
          configured.get(row.channel_id).name = row.channel_name;
        }
      }
      return [...configured.values()].map((row) => ({
        ...row,
        configured: row.configured !== false,
        owner_ids: parseOwnerIds(row.owner_ids),
        // Anything that is not a confirmed 0 counts as private, so a channel we
        // have never been told about is never treated as publishable.
        isPrivate: Number(row.is_private) === 0 ? 0 : Number(row.is_private) === 1 ? 1 : -1,
        condensedReview: Number(row.condensed_review) === 1,
        botBanned: Number(row.bot_banned) === 1,
      }));
    },

    /**
     * Record just the public/private answer for a channel.
     *
     * Deliberately narrow. `upsertHuddleChannel` writes the whole row, so using
     * it to remember a privacy lookup would reset the name, the owner list and
     * the toggles to whatever the caller happened to have in hand.
     */
    setHuddleChannelPrivacy(channelId, isPrivate) {
      if (!channelId) {
        return false;
      }
      // Preserve the tri-state. `isPrivate ? 1 : 0` would turn -1 (unknown)
      // into 1 (private), which is a different and much stronger claim than the
      // caller made, and a raw 0 for a failed lookup would claim "public".
      const value = Number(isPrivate) === 0 ? 0 : Number(isPrivate) === 1 ? 1 : -1;
      bindAndRun(
        database,
        `
        INSERT INTO huddle_channels (channel_id, is_private) VALUES ($channel_id, $is_private)
        ON CONFLICT(channel_id) DO UPDATE SET
          is_private = excluded.is_private,
          updated_at = CURRENT_TIMESTAMP
      `,
        { $channel_id: channelId, $is_private: value },
      );
      persist();
      return true;
    },

    /**
     * Create a settings row with the defaults if the channel has none.
     *
     * `upsertHuddleChannel` writes every column, so using it to "make sure a row
     * exists" reset the name, owner list and toggles of a channel that was
     * already configured. This only ever inserts.
     */
    ensureHuddleChannel(channelId) {
      const id = String(channelId || '').trim();
      if (!id) {
        return false;
      }
      bindAndRun(
        database,
        'INSERT INTO huddle_channels (channel_id) VALUES ($channel_id) ON CONFLICT(channel_id) DO NOTHING',
        { $channel_id: id },
      );
      persist();
      return true;
    },

    upsertHuddleChannel({
      channelId,
      name = '',
      enabled = true,
      autoReplies = true,
      restrictTriggers = false,
      ownerIds = [],
      pausedUntil = 0,
      condensedReview,
      isPrivate,
      triggersEnabled,
    }) {
      // Only write the privacy, condensed and trigger columns when the caller
      // actually knows them, so a partial update cannot reset a setting someone
      // set in App Home by way of a stale copy of the row.
      const sets = [
        'name = excluded.name',
        'enabled = excluded.enabled',
        'auto_replies = excluded.auto_replies',
        'restrict_triggers = excluded.restrict_triggers',
        'owner_ids = excluded.owner_ids',
        'owners_seeded = MAX(huddle_channels.owners_seeded, excluded.owners_seeded)',
        'paused_until = excluded.paused_until',
      ];
      // Managers named here, or managers being taken away here, both mean a
      // person has decided who runs the channel. A save that never had any
      // (a tracking toggle, say) leaves the one automatic seed still to come.
      const nextOwners = Array.isArray(ownerIds) ? ownerIds : [];
      const hadOwners = parseOwnerIds(this.getHuddleChannel(channelId)?.owner_ids).length > 0;
      if (condensedReview !== undefined) {
        sets.push('condensed_review = excluded.condensed_review');
      }
      if (isPrivate !== undefined) {
        sets.push('is_private = excluded.is_private');
      }
      if (triggersEnabled !== undefined) {
        sets.push('triggers_enabled = excluded.triggers_enabled');
      }
      bindAndRun(
        database,
        `
        INSERT INTO huddle_channels (
          channel_id, name, enabled, auto_replies, restrict_triggers, owner_ids, owners_seeded, paused_until,
          condensed_review, is_private, triggers_enabled, updated_at
        )
        VALUES (
          $channel_id, $name, $enabled, $auto_replies, $restrict_triggers, $owner_ids, $owners_seeded, $paused_until,
          $condensed_review, $is_private, $triggers_enabled, CURRENT_TIMESTAMP
        )
        ON CONFLICT(channel_id) DO UPDATE SET
          ${sets.join(',\n          ')},
          updated_at = CURRENT_TIMESTAMP
      `,
        {
          $channel_id: channelId,
          $name: name,
          $enabled: enabled ? 1 : 0,
          $auto_replies: autoReplies ? 1 : 0,
          $restrict_triggers: restrictTriggers ? 1 : 0,
          $owner_ids: JSON.stringify(nextOwners),
          $owners_seeded: nextOwners.length > 0 || hadOwners ? 1 : 0,
          $paused_until: Math.max(0, Math.floor(pausedUntil || 0)),
          $condensed_review: condensedReview ? 1 : 0,
          // -1 is "unknown" and is preserved on insert; see the schema comment.
          $is_private: isPrivate === undefined ? -1 : isPrivate ? 1 : 0,
          // An insert with no opinion stays at the column default: triggers on.
          $triggers_enabled: triggersEnabled === undefined ? 1 : triggersEnabled ? 1 : 0,
        },
      );
      persist();
    },

    /**
     * Replace the stored breakdown for one huddle.
     *
     * Called with the full set of awards rather than merged in, because a huddle
     * can be re-tracked with the track-again button and the second pass may award
     * a different total. Passing the whole Map makes the write idempotent.
     */
    /**
     * Move one person's totals by delta, including negative. `awardHuddlePoints`
     * clamps at zero by design because it only ever adds, so correcting an
     * already-awarded huddle needs this.
     */
    adjustHuddlePoints(userId, delta, channelId = '') {
      const change = Math.floor(Number(delta) || 0);
      if (!userId || change === 0 || this.isDashboardUserBlocked(userId)) {
        return false;
      }
      bindAndRun(
        database,
        `
        INSERT INTO huddle_leaderboard (user_id, points, updated_at)
        VALUES ($user_id, MAX(0, $delta), CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          points = MAX(0, huddle_leaderboard.points + $delta),
          updated_at = CURRENT_TIMESTAMP
      `,
        { $user_id: userId, $delta: change },
      );
      if (channelId) {
        bindAndRun(
          database,
          `
          INSERT INTO huddle_channel_points (channel_id, user_id, points, updated_at)
          VALUES ($channel_id, $user_id, MAX(0, $delta), CURRENT_TIMESTAMP)
          ON CONFLICT(channel_id, user_id) DO UPDATE SET
            points = MAX(0, huddle_channel_points.points + $delta),
            updated_at = CURRENT_TIMESTAMP
        `,
          { $channel_id: channelId, $user_id: userId, $delta: change },
        );
      }
      persist();
      return true;
    },

    /**
     * Replace a huddle's award rows and move the leaderboard by the difference.
     * Used when a huddle was scored from bad data and has to be rescored.
     */
    replaceHuddleAwards(callId, channelId, awards) {
      const next = awards instanceof Map ? awards : new Map(Object.entries(awards || {}));
      const previous = new Map(
        this.listHuddleAwards(callId).map((row) => [row.userId ?? row.user_id, Number(row.points) || 0]),
      );
      const users = new Set([...previous.keys(), ...next.keys()]);
      for (const userId of users) {
        const delta = (next.get(userId)?.points || 0) - (previous.get(userId) || 0);
        if (delta) {
          this.adjustHuddlePoints(userId, delta, channelId);
        }
      }
      this.saveHuddleAwards(callId, channelId, next);
      return {
        users: next.size,
        total: [...next.values()].reduce((sum, entry) => sum + (Number(entry.points) || 0), 0),
      };
    },

    saveHuddleAwards(callId, channelId, awards) {
      const huddleId = String(callId || '');
      if (!huddleId) {
        return 0;
      }
      const rows = [...(awards instanceof Map ? awards : new Map(Object.entries(awards || {})))].filter(
        ([userId]) => userId,
      );
      bindAndRun(database, 'DELETE FROM huddle_awards WHERE huddle_id = $huddle_id', { $huddle_id: huddleId });
      for (const [userId, entry] of rows) {
        bindAndRun(
          database,
          `
          INSERT INTO huddle_awards (huddle_id, user_id, channel_id, points, reasons, awarded_at)
          VALUES ($huddle_id, $user_id, $channel_id, $points, $reasons, CURRENT_TIMESTAMP)
        `,
          {
            $huddle_id: huddleId,
            $user_id: userId,
            $channel_id: String(channelId || ''),
            $points: Math.max(0, Math.floor(entry?.points || 0)),
            $reasons: JSON.stringify(Array.isArray(entry?.reasons) ? entry.reasons : []),
          },
        );
      }
      if (rows.length > 0) {
        persist();
      }
      return rows.length;
    },

    /**
     * Every award a person has, for the "where your points come from" view.
     *
     * Only the reasons are selected: the totals are already on the leaderboard,
     * and this answers a different question, which is what the total is made of.
     */
    listUserAwardReasons(userId) {
      return bindAndFetchAll(database, 'SELECT reasons FROM huddle_awards WHERE user_id = $id', {
        $id: String(userId || ''),
      }).map((row) => {
        try {
          const parsed = JSON.parse(row.reasons || '[]');
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      });
    },

    /**
     * Everything the Wrapped story needs for one person, in six reads.
     *
     * One method rather than six calls at the page: the pieces are only useful
     * together, and a caller that could fetch half of them would be able to
     * render a story with buddies but no attendance, which is exactly the kind
     * of number that looks true and is not.
     *
     * Huddles are limited to ended ones that have a channel: an unverified
     * huddle has no channel and no review, and including it would put a call
     * nobody could open into somebody's year.
     */
    /**
     * `from` and `to` bound the huddles by when they started, in unix
     * seconds, so one year can be asked for and not everything ever recorded.
     */
    getWrappedData(userId, { from = 0, to = Number.MAX_SAFE_INTEGER } = {}) {
      const id = String(userId || '');
      const scope = { $user_id: id, $from: Math.floor(Number(from) || 0), $to: Math.floor(Number(to) || 0) };
      // One definition of "this person's huddles", used by all three queries.
      // The members and attendance rows used to be fetched with one bound
      // parameter per huddle, which stops working past the parameter limit
      // for exactly the people with the most to show.
      const mine = `
        h.status = 'ended'
        AND h.channel_id <> ''
        AND h.started_at >= $from
        AND h.started_at < $to
        AND (
          h.created_by = $user_id
          OR EXISTS (SELECT 1 FROM huddle_members m WHERE m.call_id = h.call_id AND m.user_id = $user_id)
          OR EXISTS (SELECT 1 FROM huddle_attendance a WHERE a.call_id = h.call_id AND a.user_id = $user_id)
        )
      `;
      const huddles = bindAndFetchAll(
        database,
        `
        SELECT h.*,
          CASE WHEN h.channel_name <> '' THEN h.channel_name
            ELSE COALESCE(NULLIF(c.name, ''), h.channel_id) END AS channel_name
        FROM huddles h
        LEFT JOIN huddle_channels c ON c.channel_id = h.channel_id
        WHERE ${mine}
        ORDER BY h.started_at ASC
      `,
        scope,
      );

      const members = bindAndFetchAll(
        database,
        `SELECT * FROM huddle_members WHERE call_id IN (SELECT h.call_id FROM huddles h WHERE ${mine})`,
        scope,
      );
      const attendance = bindAndFetchAll(
        database,
        `SELECT * FROM huddle_attendance WHERE call_id IN (SELECT h.call_id FROM huddles h WHERE ${mine})`,
        scope,
      );
      const awards = bindAndFetchAll(database, 'SELECT * FROM huddle_awards WHERE user_id = $user_id', {
        $user_id: id,
      });

      // Rank and the opt-out flag come from the same place the leaderboard does,
      // so a person who hid themselves does not get a rank out of Wrapped that
      // the board itself refuses to show.
      const optRow = bindAndFetchOne(
        database,
        'SELECT leaderboard_opt_in FROM dashboard_users WHERE slack_user_id = $user_id',
        { $user_id: id },
      );
      // Ranked on the same stretch of time as the points beside it. The
      // all-time board was used here, which put this year's points next to a
      // place earned in another year.
      const rankRow = bindAndFetchOne(
        database,
        `
        WITH period_points AS (
          SELECT a.user_id AS user_id, SUM(a.points) AS points
          FROM huddle_awards a
          JOIN huddles h ON h.call_id = a.huddle_id
          WHERE h.started_at >= $from AND h.started_at < $to
          GROUP BY a.user_id
        )
        SELECT
          (SELECT COUNT(1) FROM period_points
            WHERE points > COALESCE((SELECT points FROM period_points WHERE user_id = $user_id), 0)
              AND user_id NOT IN (SELECT slack_user_id FROM dashboard_users WHERE leaderboard_opt_in = 0 OR banned = 1 OR is_bot = 1)
          ) + 1 AS rank,
          (SELECT COUNT(1) FROM period_points
            WHERE points > 0
              AND user_id NOT IN (SELECT slack_user_id FROM dashboard_users WHERE leaderboard_opt_in = 0 OR banned = 1 OR is_bot = 1)
          ) AS ranked,
          COALESCE((SELECT points FROM period_points WHERE user_id = $user_id), 0) AS points
      `,
        scope,
      );

      return {
        huddles,
        members,
        attendance,
        awards,
        optedIn: !optRow || Number(optRow.leaderboard_opt_in) !== 0,
        rank: {
          rank: Number(rankRow?.rank) || 0,
          ranked: Number(rankRow?.ranked) || 0,
          points: Number(rankRow?.points) || 0,
        },
      };
    },

    /**
     * What each of these people has been up to, for the huddle's target.
     *
     * "Today" and "this week" are counted from the huddle's own start, not from
     * now, so a target resolved after the fact (a rebuild, or a page opened a
     * week later) still answers the same question the huddle asked.
     */
    huddleActivityContext({ callId = '', channelId = '', startedAt = 0, userIds = [] } = {}) {
      const ids = [...new Set((userIds || []).filter(Boolean))];
      const out = {};
      const at = Number(startedAt) || Math.floor(Date.now() / 1000);
      const day = at - 24 * 60 * 60;
      const week = at - 7 * 24 * 60 * 60;
      for (const userId of ids) {
        // Somebody with no huddles at all still has a context: their first one
        // is this one, and that is exactly what the "new face" target wants.
        out[userId] = {
          huddles24h: 1,
          channels24h: channelId ? 1 : 0,
          huddles7d: 1,
          daysSinceLast: 0,
          firstEver: true,
        };
      }
      if (!ids.length) {
        return out;
      }
      const placeholders = ids.map((_, index) => `$u${index}`).join(',');
      const params = Object.fromEntries(ids.map((id, index) => [`$u${index}`, id]));
      const rows = bindAndFetchAll(
        database,
        `
        SELECT hm.user_id AS user_id,
          COUNT(DISTINCT CASE WHEN h.started_at >= $day THEN h.call_id END) AS huddles24h,
          COUNT(DISTINCT CASE WHEN h.started_at >= $day THEN h.channel_id END) AS channels24h,
          COUNT(DISTINCT CASE WHEN h.started_at >= $week THEN h.call_id END) AS huddles7d,
          MAX(CASE WHEN h.started_at < $at THEN h.started_at END) AS last_before
        FROM huddle_members hm
        JOIN huddles h ON h.call_id = hm.call_id
        WHERE hm.user_id IN (${placeholders}) AND h.call_id <> $call
        GROUP BY hm.user_id
      `,
        { ...params, $day: day, $week: week, $at: at, $call: String(callId || '') },
      );
      for (const row of rows) {
        const lastBefore = Number(row.last_before) || 0;
        out[row.user_id] = {
          huddles24h: (Number(row.huddles24h) || 0) + 1,
          channels24h: (Number(row.channels24h) || 0) + (channelId ? 1 : 0),
          huddles7d: (Number(row.huddles7d) || 0) + 1,
          daysSinceLast: lastBefore ? Math.max(0, Math.floor((at - lastBefore) / (24 * 60 * 60))) : 0,
          firstEver: lastBefore === 0,
        };
      }
      return out;
    },

    /** The per-person points breakdown for one huddle, biggest first. */
    listHuddleAwards(callId) {
      return bindAndFetchAll(
        database,
        `
        SELECT user_id, channel_id, points, reasons
        FROM huddle_awards
        WHERE huddle_id = $huddle_id
        ORDER BY points DESC, user_id ASC
      `,
        { $huddle_id: String(callId || '') },
      ).map((row) => ({
        userId: row.user_id,
        channelId: row.channel_id || '',
        points: Number(row.points) || 0,
        reasons: (() => {
          try {
            const parsed = JSON.parse(row.reasons || '[]');
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        })(),
      }));
    },

    /** The target a huddle played and who hit it, or null if none was recorded. */
    getHuddleTarget(callId) {
      const row = bindAndFetchOne(
        database,
        'SELECT target_id, label, blurb, winners, value, fell_back, resolved_at FROM huddle_targets WHERE huddle_id = $huddle_id',
        { $huddle_id: String(callId || '') },
      );
      if (!row) {
        return null;
      }
      let winners = [];
      try {
        const parsed = JSON.parse(row.winners || '[]');
        winners = Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
      } catch {
        winners = [];
      }
      return {
        targetId: row.target_id || '',
        label: row.label || '',
        blurb: row.blurb || '',
        winners,
        value: row.value === null || row.value === undefined ? null : Number(row.value),
        fellBack: Number(row.fell_back) === 1,
        resolvedAt: row.resolved_at || '',
      };
    },

    /** Store (or replace) the target a huddle resolved to when it ended. */
    saveHuddleTarget(callId, target = {}) {
      const id = String(callId || '');
      if (!id) {
        return;
      }
      bindAndRun(
        database,
        `
        INSERT INTO huddle_targets (huddle_id, target_id, label, blurb, winners, value, fell_back, resolved_at)
        VALUES ($huddle_id, $target_id, $label, $blurb, $winners, $value, $fell_back, CURRENT_TIMESTAMP)
        ON CONFLICT(huddle_id) DO UPDATE SET
          target_id = excluded.target_id,
          label = excluded.label,
          blurb = excluded.blurb,
          winners = excluded.winners,
          value = excluded.value,
          fell_back = excluded.fell_back,
          resolved_at = CURRENT_TIMESTAMP
      `,
        {
          $huddle_id: id,
          $target_id: String(target.targetId || target.id || ''),
          $label: String(target.label || ''),
          $blurb: String(target.blurb || ''),
          $winners: JSON.stringify(Array.isArray(target.winners) ? target.winners : []),
          $value: target.value === null || target.value === undefined ? null : Number(target.value),
          $fell_back: target.fellBack ? 1 : 0,
        },
      );
      persist();
    },

    /**
     * Was this person actually in this huddle?
     *
     * Gates the per person breakdown on a huddle's own page. Slack drops the
     * occasional join event, so this also checks the participant trail the
     * huddle thread carries, not just the member rows.
     */
    isHuddleParticipant(callId, userId) {
      const id = String(userId || '');
      if (!id) {
        return false;
      }
      // A presence interval is proof of attendance, and is the record that now
      // exists for every huddle tracked since intervals were introduced.
      if (
        bindAndFetchOne(
          database,
          'SELECT 1 AS ok FROM huddle_attendance WHERE call_id = $call_id AND user_id = $user_id LIMIT 1',
          {
            $call_id: String(callId || ''),
            $user_id: id,
          },
        )
      ) {
        return true;
      }
      if (
        bindAndFetchOne(
          database,
          'SELECT 1 AS ok FROM huddle_members WHERE call_id = $call_id AND user_id = $user_id',
          {
            $call_id: String(callId || ''),
            $user_id: id,
          },
        )
      ) {
        return true;
      }
      return parseParticipantHistory(this.getHuddle(callId)).includes(id);
    },

    /** Total points and total huddle time for a channel, from stored awards and huddles. */
    listChannelAwardTotals(channelId) {
      const points =
        Number(
          bindAndFetchOne(
            database,
            'SELECT COALESCE(SUM(points), 0) AS total FROM huddle_awards WHERE channel_id = $channel_id',
            { $channel_id: String(channelId || '') },
          )?.total,
        ) || 0;
      const seconds =
        Number(
          bindAndFetchOne(
            database,
            `
            SELECT COALESCE(SUM(MAX(0, ended_at - started_at)), 0) AS total FROM huddles
            WHERE channel_id = $channel_id AND ended_at IS NOT NULL AND ended_at > started_at
          `,
            { $channel_id: String(channelId || '') },
          )?.total,
        ) || 0;
      return { points, seconds };
    },

    /**
     * Add an owner to a channel that has none yet, and do nothing otherwise.
     *
     * This is how the Flaron channel creator becomes the first owner without
     * letting an automatic write fight the owner list the humans edit in App
     * Home. Once a channel has any owner, this is a no-op, so adding or
     * removing owners by hand can never be undone by a later sync.
     */
    seedHuddleChannelOwner(channelId, userId) {
      const id = String(userId || '').trim();
      if (!channelId || !id) {
        return false;
      }
      const existing = this.getHuddleChannel(channelId);
      const owners = parseOwnerIds(existing?.owner_ids);
      // Seeded once, ever. Without the flag, a channel whose last manager was
      // removed on purpose got the creator written straight back in the next
      // time anybody loaded the dashboard.
      if (owners.length > 0 || Number(existing?.owners_seeded) === 1) {
        return false;
      }
      bindAndRun(
        database,
        `
        INSERT INTO huddle_channels (channel_id, owner_ids, owners_seeded, updated_at)
        VALUES ($channel_id, $owner_ids, 1, CURRENT_TIMESTAMP)
        ON CONFLICT(channel_id) DO UPDATE SET
          owner_ids = excluded.owner_ids,
          owners_seeded = 1,
          updated_at = CURRENT_TIMESTAMP
        WHERE huddle_channels.owner_ids = '[]' AND huddle_channels.owners_seeded = 0
      `,
        {
          $channel_id: channelId,
          $owner_ids: JSON.stringify([id]),
        },
      );
      persist();
      return true;
    },

    wasAskedBackstage(userId) {
      return bindAndFetchAll(database, 'SELECT 1 FROM backstage_asks WHERE user_id = $id', { $id: userId }).length > 0;
    },

    /** Mark somebody as asked. False when they already were. */
    claimBackstageAsk(userId) {
      if (this.wasAskedBackstage(userId)) {
        return false;
      }
      bindAndRun(database, 'INSERT INTO backstage_asks (user_id) VALUES ($id)', { $id: userId });
      persist();
      return true;
    },

    releaseBackstageAsk(userId) {
      bindAndRun(database, 'DELETE FROM backstage_asks WHERE user_id = $id', { $id: userId });
      persist();
    },

    /** Replace a channel's manager list without touching any other column. */
    setHuddleChannelOwners(channelId, ownerIds) {
      if (!channelId) {
        return false;
      }
      const ids = [...new Set((ownerIds || []).filter(isSlackUserId))];
      bindAndRun(
        database,
        `
        INSERT INTO huddle_channels (channel_id, owner_ids, owners_seeded) VALUES ($channel_id, $owner_ids, 1)
        ON CONFLICT(channel_id) DO UPDATE SET
          owner_ids = excluded.owner_ids, owners_seeded = 1, updated_at = CURRENT_TIMESTAMP
      `,
        { $channel_id: channelId, $owner_ids: JSON.stringify(ids) },
      );
      persist();
      return true;
    },

    setHuddleChannelFlag(channelId, field, value) {
      const allowed = new Set([
        'enabled',
        'auto_replies',
        'restrict_triggers',
        'condensed_review',
        'paused_until',
        'bot_banned',
        'triggers_enabled',
      ]);
      if (!allowed.has(field)) {
        return false;
      }
      bindAndRun(
        database,
        `
        INSERT INTO huddle_channels (channel_id, ${field}) VALUES ($channel_id, $value)
        ON CONFLICT(channel_id) DO UPDATE SET ${field} = excluded.${field}, updated_at = CURRENT_TIMESTAMP
      `,
        {
          $channel_id: channelId,
          $value: field === 'paused_until' ? Math.max(0, Math.floor(value || 0)) : value ? 1 : 0,
        },
      );
      persist();
      return true;
    },

    getUserHuddleState(userId) {
      return (
        bindAndFetchOne(database, 'SELECT * FROM huddle_user_state WHERE user_id = $user_id', {
          $user_id: userId,
        }) ?? { user_id: userId, call_id: '', is_in: 0 }
      );
    },

    setUserHuddleState({ userId, callId, isIn }) {
      // Slack re-sends "in a huddle" on every mute, camera and screen share,
      // for everyone in the workspace. An unchanged state is not a write: it
      // used to cost a save, and it moved updated_at forward, which is the only
      // record of when the person actually joined.
      const current = bindAndFetchOne(
        database,
        'SELECT call_id, is_in FROM huddle_user_state WHERE user_id = $user_id',
        { $user_id: userId },
      );
      if (
        current &&
        String(current.call_id ?? '') === String(callId ?? '') &&
        Number(current.is_in) === toBooleanInteger(isIn)
      ) {
        return;
      }
      bindAndRun(
        database,
        `
        INSERT INTO huddle_user_state (user_id, call_id, is_in, updated_at)
        VALUES ($user_id, $call_id, $is_in, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          call_id = excluded.call_id,
          is_in = excluded.is_in,
          updated_at = CURRENT_TIMESTAMP
      `,
        {
          $user_id: userId,
          $call_id: callId,
          $is_in: toBooleanInteger(isIn),
        },
      );
      persist();
    },

    /**
     * Record that somebody joined a huddle, opening a presence interval.
     *
     * A second join without an intervening leave (Slack sometimes re-sends one)
     * extends the open interval instead of creating an overlapping second one,
     * so attendance can never be counted twice for the same moment.
     */
    openHuddleAttendance(callId, userId, at) {
      const joinedAt = Math.floor(Number(at) || Date.now() / 1000);
      const open = bindAndFetchOne(
        database,
        `
        SELECT joined_at FROM huddle_attendance
        WHERE call_id = $call_id AND user_id = $user_id AND left_at IS NULL
        ORDER BY joined_at LIMIT 1
        `,
        { $call_id: String(callId || ''), $user_id: String(userId || '') },
      );
      if (open) {
        return;
      }
      bindAndRun(
        database,
        'INSERT OR IGNORE INTO huddle_attendance (call_id, user_id, joined_at, left_at) VALUES ($call_id, $user_id, $joined_at, NULL)',
        { $call_id: String(callId || ''), $user_id: String(userId || ''), $joined_at: joinedAt },
      );
      persist();
    },

    /**
     * Close somebody's open presence interval.
     *
     * `inferred` says whether the end time was observed or worked out. A leave
     * event gives the real moment; a roster poll only knows the last time the
     * person was seen inside, which is a ceiling and must not score.
     */
    closeHuddleAttendance(callId, userId, at, { inferred = false } = {}) {
      const leftAt = Math.floor(Number(at) || Date.now() / 1000);
      bindAndRun(
        database,
        `
        UPDATE huddle_attendance SET left_at = $left_at, inferred = $inferred
        WHERE call_id = $call_id AND user_id = $user_id AND left_at IS NULL
        `,
        {
          $call_id: String(callId || ''),
          $user_id: String(userId || ''),
          $left_at: leftAt,
          $inferred: inferred ? 1 : 0,
        },
      );
      persist();
    },

    /**
     * Close every still-open interval for a huddle, marking the end as inferred.
     *
     * Slack drops leave events, so a join can outlive the call with no matching
     * leave. The end time is filled in to bound the row, but `inferred` keeps it
     * out of anybody's score: it is a ceiling we cannot prove.
     */
    closeAllOpenHuddleAttendance(callId, at) {
      const leftAt = Math.floor(Number(at) || Date.now() / 1000);
      const result = bindAndRun(
        database,
        'UPDATE huddle_attendance SET left_at = $left_at, inferred = 1 WHERE call_id = $call_id AND left_at IS NULL',
        { $call_id: String(callId || ''), $left_at: leftAt },
      );
      persist();
      return result?.changes ?? 0;
    },

    /** Insert an interval directly, used when rebuilding attendance from the audit trail. */
    insertHuddleAttendance({ callId, userId, joinedAt, leftAt = null, inferred = false }) {
      bindAndRun(
        database,
        `
        INSERT OR REPLACE INTO huddle_attendance (call_id, user_id, joined_at, left_at, inferred)
        VALUES ($call_id, $user_id, $joined_at, $left_at, $inferred)
        `,
        {
          $call_id: String(callId || ''),
          $user_id: String(userId || ''),
          $joined_at: Math.floor(Number(joinedAt) || 0),
          $left_at: leftAt == null ? null : Math.floor(Number(leftAt)),
          $inferred: toBooleanInteger(inferred),
        },
      );
    },

    /** Wipe rebuilt attendance, so the rebuild can be re-run from scratch. */
    clearHuddleAttendance() {
      bindAndRun(database, 'DELETE FROM huddle_attendance');
    },

    /** How many rows are in the pre-recompute snapshot. Used to prove a dry run took none. */
    countLeaderboardSnapshots() {
      return Number(bindAndFetchOne(database, 'SELECT COUNT(*) AS n FROM huddle_leaderboard_v1')?.n ?? 0);
    },

    /** Freeze the current leaderboard before it is recomputed, for auditing. */
    snapshotLeaderboard() {
      bindAndRun(
        database,
        `
        INSERT OR REPLACE INTO huddle_leaderboard_v1 (user_id, points, updated_at)
        SELECT user_id, points, updated_at FROM huddle_leaderboard
        `,
      );
      persist();
      return bindAndFetchOne(database, 'SELECT COUNT(*) AS n FROM huddle_leaderboard_v1')?.n ?? 0;
    },

    /** Set somebody's leaderboard and per channel totals to an exact recomputed value. */
    setLeaderboardTotals(userId, points, channelId = '') {
      bindAndRun(
        database,
        `
        INSERT INTO huddle_leaderboard (user_id, points, updated_at) VALUES ($user_id, $points, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET points = excluded.points, updated_at = CURRENT_TIMESTAMP
        `,
        { $user_id: String(userId || ''), $points: Math.max(0, Math.floor(Number(points) || 0)) },
      );
      if (channelId) {
        bindAndRun(
          database,
          `
          INSERT INTO huddle_channel_points (channel_id, user_id, points, updated_at)
          VALUES ($channel_id, $user_id, $points, CURRENT_TIMESTAMP)
          ON CONFLICT(channel_id, user_id) DO UPDATE SET points = excluded.points, updated_at = CURRENT_TIMESTAMP
          `,
          {
            $channel_id: String(channelId || ''),
            $user_id: String(userId || ''),
            $points: Math.max(0, Math.floor(Number(points) || 0)),
          },
        );
      }
    },

    /** Every leaderboard row, for the recompute. */
    listLeaderboardTotals() {
      return bindAndFetchAll(database, 'SELECT user_id, points FROM huddle_leaderboard');
    },

    /** Overwrite one channel's running total for a person, used by the recompute. */
    setChannelPointTotals(channelId, userId, points) {
      bindAndRun(
        database,
        `
        INSERT INTO huddle_channel_points (channel_id, user_id, points, updated_at)
        VALUES ($channel_id, $user_id, $points, CURRENT_TIMESTAMP)
        ON CONFLICT(channel_id, user_id) DO UPDATE SET points = excluded.points, updated_at = CURRENT_TIMESTAMP
        `,
        {
          $channel_id: String(channelId || ''),
          $user_id: String(userId || ''),
          $points: Math.max(0, Math.floor(Number(points) || 0)),
        },
      );
      persist();
    },

    listChannelPointTotals() {
      return bindAndFetchAll(database, 'SELECT channel_id, user_id, points FROM huddle_channel_points');
    },

    /** Raw presence intervals for a huddle, oldest first. */
    listHuddleAttendance(callId) {
      return bindAndFetchAll(
        database,
        'SELECT user_id, joined_at, left_at, inferred FROM huddle_attendance WHERE call_id = $call_id ORDER BY user_id, joined_at',
        { $call_id: String(callId || '') },
      );
    },

    /** Just the people still inside a huddle, read from the intervals themselves. */
    listOpenHuddleAttendance(callId) {
      return bindAndFetchAll(
        database,
        'SELECT user_id, joined_at FROM huddle_attendance WHERE call_id = $call_id AND left_at IS NULL ORDER BY joined_at',
        { $call_id: String(callId || '') },
      );
    },

    /**
     * Move `last_seen_at` forward for everyone Slack still shows in a huddle.
     *
     * This runs on every roster read, so it is one statement and one write for
     * the whole huddle rather than a row each: `persist` serialises the entire
     * database to disk, and a poll loop that wrote per person would spend most
     * of its time doing that.
     *
     * `last_seen_at` has to keep moving because it is the last moment somebody
     * was actually *observed* inside. When a leave event goes missing, that
     * timestamp is the only provable end for their interval, so a stale one
     * would throw away attendance we did witness.
     */
    touchHuddleMembers(callId, userIds, at) {
      const ids = (Array.isArray(userIds) ? userIds : []).filter(Boolean);
      if (ids.length === 0) {
        return 0;
      }
      const placeholders = ids.map((_, index) => `$user_${index}`).join(', ');
      const params = {
        $call_id: String(callId || ''),
        $at: Math.floor(Number(at) || 0),
      };
      ids.forEach((userId, index) => {
        params[`$user_${index}`] = userId;
      });
      const result = bindAndRun(
        database,
        `
        UPDATE huddle_members SET
          last_seen_at = CASE
            WHEN huddle_members.last_seen_at IS NULL OR huddle_members.last_seen_at < $at THEN $at
            ELSE huddle_members.last_seen_at
          END,
          is_in = 1
        WHERE call_id = $call_id AND user_id IN (${placeholders})
      `,
        params,
      );
      persist();
      return result?.changes ?? 0;
    },

    /** Did anybody leave a join open? If so, some attendance is unprovable. */
    countOpenHuddleAttendance(callId) {
      const row = bindAndFetchOne(
        database,
        'SELECT COUNT(*) AS n FROM huddle_attendance WHERE call_id = $call_id AND left_at IS NULL',
        { $call_id: String(callId || '') },
      );
      return Number(row?.n) || 0;
    },

    /**
     * Per person attendance for a huddle, as the sum of closed intervals.
     *
     * Intervals are clipped to the call's own window and to each other, so
     * overlapping or out of range events can never inflate the total past the
     * length of the huddle itself. When a join was never closed the person's
     * time is reported as what can actually be proven and `partial` is set, so
     * points are never awarded on a guess.
     */
    computeHuddleAttendance(callId, { startedAt = null, endedAt = null } = {}) {
      // The maths lives in one pure function so the historical rebuild can
      // reproduce these exact totals without touching the database.
      return summariseAttendance(this.listHuddleAttendance(callId), { startedAt, endedAt });
    },

    upsertHuddleMember({ callId, userId, firstSeenAt, lastSeenAt, isIn }) {
      bindAndRun(
        database,
        `
        INSERT INTO huddle_members (call_id, user_id, first_seen_at, last_seen_at, is_in)
        VALUES ($call_id, $user_id, $first_seen_at, $last_seen_at, $is_in)
        ON CONFLICT(call_id, user_id) DO UPDATE SET
          first_seen_at = CASE
            WHEN huddle_members.first_seen_at IS NULL
              OR (excluded.first_seen_at IS NOT NULL AND excluded.first_seen_at < huddle_members.first_seen_at)
            THEN excluded.first_seen_at
            ELSE huddle_members.first_seen_at
          END,
          last_seen_at = CASE
            WHEN huddle_members.last_seen_at IS NULL
              OR (excluded.last_seen_at IS NOT NULL AND excluded.last_seen_at > huddle_members.last_seen_at)
            THEN excluded.last_seen_at
            ELSE huddle_members.last_seen_at
          END,
          is_in = excluded.is_in
      `,
        {
          $call_id: callId,
          $user_id: userId,
          $first_seen_at: firstSeenAt ?? null,
          $last_seen_at: lastSeenAt ?? null,
          $is_in: toBooleanInteger(isIn),
        },
      );
      persist();
    },

    /** Is this person's attendance interval still open? */
    hasOpenHuddleAttendance(callId, userId) {
      return Boolean(
        bindAndFetchOne(
          database,
          'SELECT 1 AS open FROM huddle_attendance WHERE call_id = $call_id AND user_id = $user_id AND left_at IS NULL LIMIT 1',
          { $call_id: String(callId || ''), $user_id: String(userId || '') },
        ),
      );
    },

    /** Flip one member's in-call flag without touching their times. */
    setHuddleMemberPresence(callId, userId, isIn) {
      bindAndRun(database, 'UPDATE huddle_members SET is_in = $is_in WHERE call_id = $call_id AND user_id = $user_id', {
        $call_id: String(callId || ''),
        $user_id: String(userId || ''),
        $is_in: isIn ? 1 : 0,
      });
      persist();
      return true;
    },

    getHuddleMember(callId, userId) {
      return bindAndFetchOne(database, 'SELECT * FROM huddle_members WHERE call_id = $call_id AND user_id = $user_id', {
        $call_id: String(callId || ''),
        $user_id: String(userId || ''),
      });
    },

    listHuddleMembers(callId) {
      return bindAndFetchAll(database, 'SELECT * FROM huddle_members WHERE call_id = $call_id', {
        $call_id: callId,
      });
    },

    countActiveHuddleMembers(callId) {
      const row = bindAndFetchOne(
        database,
        'SELECT COUNT(1) AS count FROM huddle_members WHERE call_id = $call_id AND is_in = 1',
        {
          $call_id: callId,
        },
      );
      return row.count;
    },

    createDashboardSession({ token, slackUserId, role }) {
      bindAndRun(
        database,
        `
        INSERT INTO dashboard_sessions (token, slack_user_id, role, created_at, last_seen_at)
        VALUES ($token, $slack_user_id, $role, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT(token) DO UPDATE SET
          slack_user_id = excluded.slack_user_id,
          role = excluded.role,
          last_seen_at = CURRENT_TIMESTAMP
      `,
        {
          $token: token,
          $slack_user_id: slackUserId,
          $role: role,
        },
      );
      persist();
    },

    getDashboardSession(token) {
      if (!token) {
        return null;
      }
      return bindAndFetchOne(
        database,
        'SELECT token, slack_user_id, role, created_at, last_seen_at FROM dashboard_sessions WHERE token = $token',
        { $token: token },
      );
    },

    touchDashboardSession(token) {
      bindAndRun(database, 'UPDATE dashboard_sessions SET last_seen_at = CURRENT_TIMESTAMP WHERE token = $token', {
        $token: token,
      });
    },

    deleteDashboardSession(token) {
      if (!token) {
        return false;
      }
      bindAndRun(database, 'DELETE FROM dashboard_sessions WHERE token = $token', { $token: token });
      // Anyone can post a made-up cookie to /logout. That must not cost a save.
      if (getRowsChanged(database) === 0) {
        return false;
      }
      persist();
      return true;
    },

    upsertDashboardUser({ slackUserId, displayName = '', hackclubId = '', email = '', slackUsername = '' }) {
      bindAndRun(
        database,
        `
        INSERT INTO dashboard_users (slack_user_id, display_name, hackclub_id, email, slack_username, last_login_at, created_at)
        VALUES ($slack_user_id, $display_name, $hackclub_id, $email, $slack_username, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT(slack_user_id) DO UPDATE SET
          display_name = CASE WHEN excluded.display_name != '' THEN excluded.display_name ELSE dashboard_users.display_name END,
          hackclub_id = CASE WHEN excluded.hackclub_id != '' THEN excluded.hackclub_id ELSE dashboard_users.hackclub_id END,
          email = CASE WHEN excluded.email != '' THEN excluded.email ELSE dashboard_users.email END,
          slack_username = CASE WHEN excluded.slack_username != '' THEN excluded.slack_username ELSE dashboard_users.slack_username END,
          last_login_at = CURRENT_TIMESTAMP
      `,
        {
          $slack_user_id: slackUserId,
          $display_name: displayName,
          $hackclub_id: hackclubId,
          $email: email,
          $slack_username: slackUsername,
        },
      );
      persist();
    },

    getDashboardUser(slackUserId) {
      return bindAndFetchOne(
        database,
        `SELECT slack_user_id, display_name, leaderboard_opt_in, theme, join_prompt_done,
                hackclub_id, email, slack_username, username, profile_public, banned, is_bot,
                last_login_at, created_at
         FROM dashboard_users WHERE slack_user_id = $id`,
        { $id: slackUserId },
      );
    },

    getDashboardUserByUsername(username) {
      const value = String(username || '')
        .trim()
        .toLowerCase()
        .replace(/^@/, '');
      if (!value) {
        return null;
      }
      return bindAndFetchOne(
        database,
        `SELECT slack_user_id, display_name, theme, username, profile_public, banned, is_bot,
                leaderboard_opt_in, last_login_at, created_at
         FROM dashboard_users WHERE username = $username`,
        { $username: value },
      );
    },

    getDashboardUserByHackclubId(hackclubId) {
      const value = String(hackclubId || '').trim();
      if (!value) {
        return null;
      }
      return bindAndFetchOne(database, 'SELECT * FROM dashboard_users WHERE hackclub_id = $id', { $id: value });
    },

    setDashboardIdentity(slackUserId, { hackclubId = '', email = '', slackUsername = '' } = {}) {
      bindAndRun(
        database,
        `
        INSERT INTO dashboard_users (slack_user_id, hackclub_id, email, slack_username, last_login_at)
        VALUES ($id, $hackclub_id, $email, $slack_username, CURRENT_TIMESTAMP)
        ON CONFLICT(slack_user_id) DO UPDATE SET
          hackclub_id = CASE WHEN excluded.hackclub_id != '' THEN excluded.hackclub_id ELSE dashboard_users.hackclub_id END,
          email = CASE WHEN excluded.email != '' THEN excluded.email ELSE dashboard_users.email END,
          slack_username = CASE WHEN excluded.slack_username != '' THEN excluded.slack_username ELSE dashboard_users.slack_username END
      `,
        { $id: slackUserId, $hackclub_id: hackclubId, $email: email, $slack_username: slackUsername },
      );
      persist();
      return this.getDashboardUser(slackUserId);
    },

    setDashboardUsername(slackUserId, username) {
      const value = String(username || '')
        .trim()
        .toLowerCase();
      bindAndRun(
        database,
        `
        INSERT INTO dashboard_users (slack_user_id, username, last_login_at)
        VALUES ($id, $username, CURRENT_TIMESTAMP)
        ON CONFLICT(slack_user_id) DO UPDATE SET username = excluded.username
      `,
        { $id: slackUserId, $username: value },
      );
      persist();
      return this.getDashboardUser(slackUserId);
    },

    setDashboardProfilePublic(slackUserId, isPublic) {
      bindAndRun(
        database,
        `
        INSERT INTO dashboard_users (slack_user_id, profile_public, last_login_at)
        VALUES ($id, $public, CURRENT_TIMESTAMP)
        ON CONFLICT(slack_user_id) DO UPDATE SET profile_public = excluded.profile_public
      `,
        { $id: slackUserId, $public: isPublic ? 1 : 0 },
      );
      persist();
      return this.getDashboardUser(slackUserId);
    },

    setDashboardAccountFlags(slackUserId, { banned, isBot } = {}) {
      const current = this.getDashboardUser(slackUserId) || {};
      const nextBanned = banned === undefined ? Number(current.banned) || 0 : banned ? 1 : 0;
      const nextBot = isBot === undefined ? Number(current.is_bot) || 0 : isBot ? 1 : 0;
      bindAndRun(
        database,
        `
        INSERT INTO dashboard_users (slack_user_id, banned, is_bot, last_login_at)
        VALUES ($id, $banned, $is_bot, CURRENT_TIMESTAMP)
        ON CONFLICT(slack_user_id) DO UPDATE SET banned = excluded.banned, is_bot = excluded.is_bot
      `,
        { $id: slackUserId, $banned: nextBanned, $is_bot: nextBot },
      );
      if (nextBanned) {
        bindAndRun(database, 'DELETE FROM dashboard_sessions WHERE slack_user_id = $id', { $id: slackUserId });
      }
      persist();
      return this.getDashboardUser(slackUserId);
    },

    isDashboardUserBlocked(slackUserId) {
      const row = bindAndFetchOne(database, 'SELECT banned, is_bot FROM dashboard_users WHERE slack_user_id = $id', {
        $id: String(slackUserId || ''),
      });
      return Boolean(row && (Number(row.banned) === 1 || Number(row.is_bot) === 1));
    },

    isDashboardUserBanned(slackUserId) {
      const row = bindAndFetchOne(database, 'SELECT banned FROM dashboard_users WHERE slack_user_id = $id', {
        $id: String(slackUserId || ''),
      });
      return Number(row?.banned) === 1;
    },

    deleteDashboardSessionsForUser(slackUserId) {
      bindAndRun(database, 'DELETE FROM dashboard_sessions WHERE slack_user_id = $id', {
        $id: String(slackUserId || ''),
      });
      persist();
    },

    createMagicLink({ token, slackUserId, purpose = 'dashboard', expiresAt = 0 }) {
      bindAndRun(
        database,
        `
        INSERT INTO magic_links (token, slack_user_id, purpose, expires_at)
        VALUES ($token, $slack_user_id, $purpose, $expires_at)
        ON CONFLICT(token) DO UPDATE SET
          slack_user_id = excluded.slack_user_id,
          purpose = excluded.purpose,
          expires_at = excluded.expires_at,
          used_at = 0
      `,
        {
          $token: String(token || ''),
          $slack_user_id: String(slackUserId || ''),
          $purpose: purpose,
          $expires_at: Number(expiresAt) || 0,
        },
      );
      persist();
    },

    consumeMagicLink(token) {
      const wanted = String(token || '');
      if (!wanted) {
        return null;
      }
      const now = Math.floor(Date.now() / 1000);
      const row = bindAndFetchOne(
        database,
        'SELECT slack_user_id, purpose, expires_at, used_at FROM magic_links WHERE token = $token',
        { $token: wanted },
      );
      if (!row || Number(row.used_at) !== 0 || Number(row.expires_at) < now) {
        return null;
      }
      bindAndRun(database, 'UPDATE magic_links SET used_at = $now WHERE token = $token AND used_at = 0', {
        $token: wanted,
        $now: now,
      });
      persist();
      return { slackUserId: row.slack_user_id, purpose: row.purpose || 'dashboard' };
    },

    pruneMagicLinks() {
      const now = Math.floor(Date.now() / 1000);
      bindAndRun(database, 'DELETE FROM magic_links WHERE expires_at < $cutoff', { $cutoff: now - 24 * 60 * 60 });
      persist();
    },

    addManualPoints({ userId = '', points = 0, reason = '', huddleId = '', channelId = '', awardedBy = '' } = {}) {
      const id = String(userId || '').trim();
      const delta = Math.trunc(Number(points) || 0);
      const why = String(reason || '').trim();
      if (!id || !delta) {
        throw new TypeError('addManualPoints needs a user and a non-zero points value');
      }
      bindAndRun(
        database,
        `
        INSERT INTO manual_points (user_id, points, reason, huddle_id, channel_id, awarded_by)
        VALUES ($user_id, $points, $reason, $huddle_id, $channel_id, $awarded_by)
      `,
        {
          $user_id: id,
          $points: delta,
          $reason: why,
          $huddle_id: String(huddleId || ''),
          $channel_id: String(channelId || ''),
          $awarded_by: String(awardedBy || ''),
        },
      );
      bindAndRun(
        database,
        `
        INSERT INTO huddle_leaderboard (user_id, points, updated_at)
        VALUES ($user_id, MAX(0, $points), CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          points = MAX(0, huddle_leaderboard.points + $points),
          updated_at = CURRENT_TIMESTAMP
      `,
        { $user_id: id, $points: delta },
      );
      persist();
      const row = bindAndFetchOne(database, 'SELECT * FROM manual_points ORDER BY id DESC LIMIT 1');
      return row
        ? { ...row, points: Number(row.points) || 0, reason: row.reason || '', huddleId: row.huddle_id || '' }
        : null;
    },

    listManualPoints(userId = '', { limit = 50 } = {}) {
      const id = String(userId || '').trim();
      const sql = id
        ? 'SELECT * FROM manual_points WHERE user_id = $user_id ORDER BY id DESC LIMIT $limit'
        : 'SELECT * FROM manual_points ORDER BY id DESC LIMIT $limit';
      const params = { $limit: Math.max(1, Math.min(500, Number(limit) || 50)) };
      if (id) params.$user_id = id;
      return bindAndFetchAll(database, sql, params).map((row) => ({
        ...row,
        points: Number(row.points) || 0,
        reason: row.reason || '',
        huddleId: row.huddle_id || '',
      }));
    },

    createFeedback({ userId = '', body = '', page = '' }) {
      bindAndRun(database, 'INSERT INTO feedback (user_id, body, page) VALUES ($user_id, $body, $page)', {
        $user_id: String(userId || ''),
        $body: String(body || ''),
        $page: String(page || ''),
      });
      const row = bindAndFetchOne(database, 'SELECT * FROM feedback ORDER BY id DESC LIMIT 1');
      persist();
      return row;
    },

    listFeedback({ userId = '', limit = 200 } = {}) {
      if (userId) {
        return bindAndFetchAll(
          database,
          'SELECT * FROM feedback WHERE user_id = $user_id ORDER BY id DESC LIMIT $limit',
          { $user_id: String(userId || ''), $limit: Math.max(1, Math.min(500, Number(limit) || 200)) },
        );
      }
      return bindAndFetchAll(database, 'SELECT * FROM feedback ORDER BY id DESC LIMIT $limit', {
        $limit: Math.max(1, Math.min(500, Number(limit) || 200)),
      });
    },

    updateFeedback(id, { status, adminReply } = {}) {
      const row = bindAndFetchOne(database, 'SELECT * FROM feedback WHERE id = $id', { $id: Number(id) });
      if (!row) {
        return null;
      }
      const nextStatus = status !== undefined ? String(status || 'open') : row.status;
      const nextReply = adminReply !== undefined ? String(adminReply || '') : row.admin_reply;
      bindAndRun(
        database,
        'UPDATE feedback SET status = $status, admin_reply = $reply, updated_at = CURRENT_TIMESTAMP WHERE id = $id',
        { $id: Number(id), $status: nextStatus, $reply: nextReply },
      );
      persist();
      return bindAndFetchOne(database, 'SELECT * FROM feedback WHERE id = $id', { $id: Number(id) });
    },

    deleteFeedback(id) {
      bindAndRun(database, 'DELETE FROM feedback WHERE id = $id', { $id: Number(id) });
      persist();
    },

    listBotTriggers() {
      return bindAndFetchAll(database, 'SELECT * FROM bot_triggers ORDER BY id ASC').map((row) => ({
        ...row,
        enabled: Number(row.enabled) === 1,
        uses: Number(row.uses) || 0,
        trigger_words: parseStringList(row.trigger_words),
        response_choices: parseStringList(row.response_choices),
      }));
    },

    saveBotTrigger({
      id = null,
      name = '',
      triggerWords = [],
      scope = 'anywhere',
      matchMode = 'contains',
      responseChoices = [],
      enabled = true,
    } = {}) {
      const cleanWords = [
        ...new Set(
          (Array.isArray(triggerWords) ? triggerWords : []).map((word) => String(word || '').trim()).filter(Boolean),
        ),
      ];
      const cleanChoices = (Array.isArray(responseChoices) ? responseChoices : [])
        .map((choice) => String(choice ?? '').trim())
        .filter(Boolean);
      const values = {
        $name: String(name || '').trim() || cleanWords[0] || 'trigger',
        $trigger_words: JSON.stringify(cleanWords),
        $scope: ['anywhere', 'threads', 'huddle_threads', 'dm'].includes(scope) ? scope : 'anywhere',
        $match_mode: ['contains', 'exact', 'starts_with'].includes(matchMode) ? matchMode : 'contains',
        $response_choices: JSON.stringify(cleanChoices),
        $enabled: enabled ? 1 : 0,
      };
      if (id) {
        bindAndRun(
          database,
          `UPDATE bot_triggers SET name = $name, trigger_words = $trigger_words, scope = $scope,
             match_mode = $match_mode, response_choices = $response_choices, enabled = $enabled,
             updated_at = CURRENT_TIMESTAMP WHERE id = $id`,
          { ...values, $id: Number(id) },
        );
      } else {
        bindAndRun(
          database,
          `INSERT INTO bot_triggers (name, trigger_words, scope, match_mode, response_choices, enabled)
           VALUES ($name, $trigger_words, $scope, $match_mode, $response_choices, $enabled)`,
          values,
        );
      }
      persist();
      const row = id
        ? bindAndFetchOne(database, 'SELECT * FROM bot_triggers WHERE id = $id', { $id: Number(id) })
        : bindAndFetchOne(database, 'SELECT * FROM bot_triggers ORDER BY id DESC LIMIT 1');
      return row
        ? {
            ...row,
            enabled: Number(row.enabled) === 1,
            uses: Number(row.uses) || 0,
            trigger_words: parseStringList(row.trigger_words),
            response_choices: parseStringList(row.response_choices),
          }
        : null;
    },

    deleteBotTrigger(id) {
      bindAndRun(database, 'DELETE FROM bot_triggers WHERE id = $id', { $id: Number(id) });
      persist();
    },

    recordBotTriggerUse(id) {
      bindAndRun(database, 'UPDATE bot_triggers SET uses = uses + 1, updated_at = CURRENT_TIMESTAMP WHERE id = $id', {
        $id: Number(id),
      });
      persist();
    },

    /**
     * The per-trigger on/off rows one channel has stored.
     *
     * A trigger with no row here follows its own `enabled`, so a channel that
     * has never opened the advanced menu behaves exactly as it did before.
     */
    listChannelTriggerOverrides(channelId) {
      const id = String(channelId || '');
      if (!id) {
        return [];
      }
      return bindAndFetchAll(
        database,
        'SELECT trigger_id, enabled FROM channel_trigger_overrides WHERE channel_id = $channel_id ORDER BY trigger_id',
        { $channel_id: id },
      ).map((row) => ({
        triggerId: Number(row.trigger_id),
        enabled: Number(row.enabled) === 1,
      }));
    },

    /**
     * Replace a channel's overrides in one write.
     *
     * The advanced menu always saves the whole list (every trigger, on or off),
     * so this clears the old rows first rather than merging: a trigger deleted
     * from the admin panel must not leave an override behind forever.
     */
    setChannelTriggerOverrides(channelId, overrides) {
      const id = String(channelId || '');
      if (!id) {
        return false;
      }
      bindAndRun(database, 'DELETE FROM channel_trigger_overrides WHERE channel_id = $channel_id', {
        $channel_id: id,
      });
      const written = new Set();
      for (const entry of Array.isArray(overrides) ? overrides : []) {
        const triggerId = Number(entry?.triggerId ?? entry?.trigger_id);
        if (!Number.isInteger(triggerId) || triggerId <= 0 || written.has(triggerId)) {
          continue;
        }
        written.add(triggerId);
        bindAndRun(
          database,
          `INSERT INTO channel_trigger_overrides (channel_id, trigger_id, enabled)
           VALUES ($channel_id, $trigger_id, $enabled)
           ON CONFLICT(channel_id, trigger_id) DO UPDATE SET enabled = excluded.enabled`,
          { $channel_id: id, $trigger_id: triggerId, $enabled: entry?.enabled ? 1 : 0 },
        );
      }
      persist();
      return true;
    },

    setDashboardTheme(slackUserId, theme) {
      const value = String(theme || 'gruvbox')
        .trim()
        .toLowerCase();
      bindAndRun(
        database,
        `
        INSERT INTO dashboard_users (slack_user_id, theme, last_login_at)
        VALUES ($id, $theme, CURRENT_TIMESTAMP)
        ON CONFLICT(slack_user_id) DO UPDATE SET theme = excluded.theme
      `,
        { $id: slackUserId, $theme: value },
      );
      persist();
      return this.getDashboardUser(slackUserId);
    },

    setDashboardJoinPromptDone(slackUserId, done = true) {
      bindAndRun(
        database,
        `
        INSERT INTO dashboard_users (slack_user_id, join_prompt_done, last_login_at)
        VALUES ($id, $done, CURRENT_TIMESTAMP)
        ON CONFLICT(slack_user_id) DO UPDATE SET join_prompt_done = excluded.join_prompt_done
      `,
        { $id: slackUserId, $done: done ? 1 : 0 },
      );
      persist();
      return this.getDashboardUser(slackUserId);
    },

    setDashboardLeaderboardOptIn(slackUserId, optedIn) {
      bindAndRun(
        database,
        `
        INSERT INTO dashboard_users (slack_user_id, leaderboard_opt_in, last_login_at)
        VALUES ($id, $opt_in, CURRENT_TIMESTAMP)
        ON CONFLICT(slack_user_id) DO UPDATE SET leaderboard_opt_in = excluded.leaderboard_opt_in
      `,
        { $id: slackUserId, $opt_in: optedIn ? 1 : 0 },
      );
      persist();
      return this.getDashboardUser(slackUserId);
    },

    listDashboardUsers() {
      return bindAndFetchAll(
        database,
        `SELECT slack_user_id, display_name, leaderboard_opt_in, theme, join_prompt_done,
                hackclub_id, email, slack_username, username, profile_public, banned, is_bot,
                last_login_at, created_at
         FROM dashboard_users ORDER BY last_login_at DESC LIMIT 500`,
      );
    },

    /**
     * Write the local file now and wait for the remote Postgres snapshot to
     * finish. Used by the admin maintenance button so the owner can force a
     * durable checkpoint before a deploy or restart.
     */
    async flushSnapshot() {
      persistNow();
      if (!remoteDatabaseConfigured()) {
        return { remote: false };
      }
      await drainRemote();
      return { remote: true };
    },

    isLeaderboardOptedIn(slackUserId) {
      const row = bindAndFetchOne(
        database,
        'SELECT leaderboard_opt_in FROM dashboard_users WHERE slack_user_id = $id',
        { $id: slackUserId },
      );
      // Anyone who has never touched the switch is on the leaderboard.
      return !row || Number(row.leaderboard_opt_in) !== 0;
    },

    /** Write any pending changes to disk now. Safe to call at any time, including after close. */
    flush() {
      return flush();
    },

    async close() {
      if (closed) {
        return;
      }
      dirty = true;
      flush();
      closed = true;
      database.close();
      if (remoteDatabaseConfigured()) {
        await drainRemote();
        await closeRemoteDatabase();
      }
    },
  };

  const { ownerId = '', channelId = '' } = options;
  const currentSettings = store.getSettings();
  const seedPatch = {};
  // The environment decides who the owner is, on every start and not just the first.
  if (ownerId && currentSettings.personal_channel_owner_id !== ownerId) {
    seedPatch.personal_channel_owner_id = ownerId;
  }
  if (!currentSettings.personal_channel_id && channelId) {
    seedPatch.personal_channel_id = channelId;
  }
  if (Object.keys(seedPatch).length > 0) {
    store.updateSettings(seedPatch);
  }

  moveDailyMessagesToTheirChannel();

  const currentSyncSettings = store.getSyncSettings();
  const seedSyncPatch = {};
  if (!currentSyncSettings.todoist_api_token && options.todoistApiToken) {
    seedSyncPatch.todoist_api_token = options.todoistApiToken;
  }
  if (!currentSyncSettings.slack_list_id && options.slackListId) {
    seedSyncPatch.slack_list_id = options.slackListId;
  }
  if (!currentSyncSettings.notification_channel_id && options.notificationChannelId) {
    seedSyncPatch.notification_channel_id = options.notificationChannelId;
  }
  if (!currentSyncSettings.todoist_project_name && options.todoistProjectName) {
    seedSyncPatch.todoist_project_name = options.todoistProjectName;
  }
  if (!currentSyncSettings.webhook_secret && options.todoistWebhookSecret) {
    seedSyncPatch.webhook_secret = options.todoistWebhookSecret;
  }
  if (syncSettingsSeedAppliedThisBoot && options.syncEnabled !== undefined && options.syncEnabled !== null) {
    seedSyncPatch.enabled = options.syncEnabled;
  }
  if (
    syncSettingsSeedAppliedThisBoot &&
    options.syncPollIntervalSeconds !== undefined &&
    options.syncPollIntervalSeconds !== null
  ) {
    seedSyncPatch.poll_interval_seconds = options.syncPollIntervalSeconds;
  }
  if (Object.keys(seedSyncPatch).length > 0) {
    store.updateSyncSettings(seedSyncPatch);
  }

  return store;
}
