/**
 * Huddle targets.
 *
 * Every huddle draws a shortlist of targets, and exactly one of them is live at
 * a time. A new one unlocks every two hours of huddle, so a short huddle plays
 * the first one and a marathon works through the list. Whoever finishes the live
 * target when the huddle ends gets the target points.
 *
 * Everything here is measured from metadata Asteria already has: presence
 * intervals, message counts, message lengths, reaction counts and how recently
 * somebody huddled. No message text is read for scoring and none is stored.
 *
 * The draw is seeded from the huddle id, so the same huddle always has the same
 * shortlist: the page, the summary and the award cannot disagree.
 */

export const TARGET_POINTS = 15;
export const TARGET_ROTATION_SECONDS = 2 * 60 * 60;
export const TARGET_SHORTLIST_MIN = 10;
export const TARGET_SHORTLIST_MAX = 20;
export const TARGET_LABELS = {
  'longest-message': 'Longest message',
  'shortest-message': 'Shortest message',
  'longest-time': 'Longest time in a huddle',
  'longest-stretch': 'Longest time in one go',
  'no-messages': 'No messages sent',
  'most-reactions': 'Most reactions',
  'most-reacted-message': 'Most reacted message',
  'fastest-typer': 'Fastest typer',
  'huddlefm-dj': 'HuddleFM DJ',
  'huddlefm-variety': 'HuddleFM variety',
  'huddlefm-host': 'HuddleFM host',
};

/**
 * The pool. `metric` is a key on the per person metrics built below, `direction`
 * says whether the biggest or the smallest value wins, and `minValue` drops
 * people who technically have a value but did not really do the thing (one
 * message is not "quietest voice", zero comebacks is not "most comebacks").
 */
export const TARGETS = [
  {
    id: 'first-in',
    label: 'First in',
    blurb: 'Be the first person to join the huddle.',
    metric: 'joinedAt',
    direction: 'min',
  },
  {
    id: 'last-out',
    label: 'Last out',
    blurb: 'Still be there when the huddle ends.',
    metric: 'leftAt',
    direction: 'max',
  },
  {
    id: 'longest-time',
    label: 'Longest time in a huddle',
    blurb: 'Spend the most total time in the huddle.',
    metric: 'staySeconds',
    direction: 'max',
  },
  {
    id: 'longest-stretch',
    label: 'Longest stretch',
    blurb: 'One unbroken stretch, no leaving and coming back.',
    metric: 'longestStretch',
    direction: 'max',
  },
  {
    id: 'no-messages',
    label: 'No messages sent',
    blurb: 'Be in the huddle and send nothing in the thread.',
    metric: 'noMessages',
    direction: 'max',
    minValue: 1,
  },
  {
    id: 'most-combacks',
    label: 'Most comebacks',
    blurb: 'Leave and come back more than anyone else.',
    metric: 'visits',
    direction: 'max',
    minValue: 2,
  },
  {
    id: 'quickest-exit',
    label: 'Quickest exit',
    blurb: 'Drop in and leave again, in the least time.',
    metric: 'staySeconds',
    direction: 'min',
  },
  {
    id: 'chattiest',
    label: 'Chattiest',
    blurb: 'Send the most messages in the huddle thread.',
    metric: 'messages',
    direction: 'max',
    minValue: 1,
  },
  {
    id: 'quietest',
    label: 'Quietest voice',
    blurb: 'Say the least in the huddle thread, but say something.',
    metric: 'messages',
    direction: 'min',
    minValue: 1,
  },
  {
    id: 'longest-message',
    label: 'Longest message',
    blurb: 'Send the longest message of the huddle.',
    metric: 'longestMessage',
    direction: 'max',
    minValue: 1,
  },
  {
    id: 'shortest-message',
    label: 'Shortest message',
    blurb: 'Send the shortest message of the huddle.',
    metric: 'shortestMessage',
    direction: 'min',
    minValue: 1,
  },
  {
    id: 'most-characters',
    label: 'Most words',
    blurb: 'Type the most characters in total.',
    metric: 'characters',
    direction: 'max',
    minValue: 1,
  },
  {
    id: 'most-reactions',
    label: 'Most reactions',
    blurb: 'Collect the most reactions on your messages.',
    metric: 'reactions',
    direction: 'max',
    minValue: 1,
  },
  {
    id: 'most-reacted-message',
    label: 'Most reacted message',
    blurb: 'Send the single most reacted message of the huddle.',
    metric: 'topMessageReactions',
    direction: 'max',
    minValue: 1,
  },
  {
    id: 'first-to-speak',
    label: 'First to speak',
    blurb: 'Send the first message of the huddle.',
    metric: 'firstMessageAt',
    direction: 'min',
  },
  {
    id: 'last-word',
    label: 'Last word',
    blurb: 'Send the last message of the huddle.',
    metric: 'lastMessageAt',
    direction: 'max',
  },
  {
    id: 'fastest-typer',
    label: 'Fastest typer',
    blurb: 'Most messages per minute, with at least three of them.',
    metric: 'messagesPerMinute',
    direction: 'max',
    minValue: 0.0001,
  },
  {
    id: 'huddlefm-dj',
    label: 'HuddleFM DJ',
    blurb: 'Add the most songs to HuddleFM.',
    metric: 'fmSongsAdded',
    direction: 'max',
    minValue: 1,
  },
  {
    id: 'huddlefm-variety',
    label: 'HuddleFM variety',
    blurb: 'Add songs by the most different artists to HuddleFM.',
    metric: 'fmUniqueArtistsAdded',
    direction: 'max',
    minValue: 2,
  },
  {
    id: 'huddlefm-host',
    label: 'HuddleFM host',
    blurb: 'Host the most HuddleFM sessions in this huddle.',
    metric: 'fmSessionsHosted',
    direction: 'max',
    minValue: 1,
  },
  {
    id: 'huddle-hopper',
    label: 'Huddle hopper',
    blurb: 'Be in the most huddles today, this one included.',
    metric: 'huddles24h',
    direction: 'max',
    minValue: 2,
  },
  {
    id: 'channel-tourist',
    label: 'Channel tourist',
    blurb: 'Huddle in the most different channels today.',
    metric: 'channels24h',
    direction: 'max',
    minValue: 2,
  },
  {
    id: 'comeback',
    label: 'The comeback',
    blurb: 'Come back after a week away.',
    metric: 'daysSinceLast',
    direction: 'max',
    minValue: 7,
  },
  {
    id: 'regular',
    label: 'The regular',
    blurb: 'Most huddles in the last week.',
    metric: 'huddles7d',
    direction: 'max',
    minValue: 2,
  },
  {
    id: 'new-face',
    label: 'New face',
    blurb: 'Be in a huddle for the first time.',
    metric: 'firstEver',
    direction: 'max',
    minValue: 1,
  },
];

/** A small, stable string hash, so a huddle id always draws the same list. */
function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** mulberry32: tiny, deterministic, and good enough to shuffle a shortlist. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The 10 to 20 targets this huddle can play, in the order they unlock.
 *
 * Seeded from the huddle id so every surface agrees, and never longer than the
 * pool itself.
 */
export function drawTargetShortlist(seedText, pool = TARGETS) {
  const random = seededRandom(hashString(String(seedText || 'asteria')));
  const shuffled = [...pool];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
  }
  const span = TARGET_SHORTLIST_MAX - TARGET_SHORTLIST_MIN + 1;
  const size = Math.min(shuffled.length, TARGET_SHORTLIST_MIN + Math.floor(random() * span));
  return shuffled.slice(0, size);
}

/**
 * Which target is live, and when the next one unlocks.
 *
 * The clock runs from the huddle's start, so the first target is live from the
 * first minute and the next one arrives two hours later. A huddle that has not
 * started yet gets the first target, which is what the page shows.
 */
export function liveTarget({
  startedAt = 0,
  now = Math.floor(Date.now() / 1000),
  shortlist,
  rotationSeconds = TARGET_ROTATION_SECONDS,
}) {
  const list = Array.isArray(shortlist) && shortlist.length ? shortlist : TARGETS;
  const elapsed = Math.max(0, Number(now) - Number(startedAt || now));
  const index = Math.floor(elapsed / Math.max(1, rotationSeconds)) % list.length;
  const windowStart = Number(startedAt || now) + index * rotationSeconds;
  return {
    target: list[index],
    index,
    unlocksAt: windowStart + rotationSeconds,
    next: list.length > 1 ? list[(index + 1) % list.length] : null,
    rotationSeconds,
  };
}

/**
 * Everything a target can be measured against, per person.
 *
 * Presence comes from the intervals Asteria recorded; messages are aggregates of
 * the thread (counts, lengths, reaction counts, first and last timestamps) and
 * never the text; history comes from the store so "today" and "this week" mean
 * what they say.
 */
export function buildTargetMetrics({
  huddle,
  members = [],
  attendance = null,
  messageStats = null,
  huddlefm = null,
  context = {},
}) {
  const metrics = new Map();
  const ensure = (userId) => {
    if (!metrics.has(userId)) {
      metrics.set(userId, {
        joinedAt: 0,
        leftAt: 0,
        staySeconds: 0,
        longestStretch: 0,
        visits: 0,
        messages: 0,
        characters: 0,
        reactions: 0,
        topMessageReactions: 0,
        noMessages: 0,
        longestMessage: 0,
        shortestMessage: 0,
        firstMessageAt: 0,
        lastMessageAt: 0,
        messagesPerMinute: 0,
        huddles24h: 0,
        channels24h: 0,
        huddles7d: 0,
        daysSinceLast: 0,
        firstEver: 0,
        fmSongsAdded: 0,
        fmUniqueArtistsAdded: 0,
        fmSessionsHosted: 0,
      });
    }
    return metrics.get(userId);
  };

  // Presence intervals are the proof of attendance, so they win over the roster
  // spans, which cannot tell a stay from a rejoin.
  for (const participant of attendance?.participants ?? []) {
    const entry = ensure(participant.userId);
    const intervals = Array.isArray(participant.intervals) ? participant.intervals : [];
    for (const interval of intervals) {
      const from = Number(interval?.from) || 0;
      const to = Number(interval?.to) || 0;
      if (!from) {
        continue;
      }
      entry.visits = (entry.visits || 0) + 1;
      entry.joinedAt = entry.joinedAt ? Math.min(entry.joinedAt, from) : from;
      entry.leftAt = Math.max(entry.leftAt || 0, to || from);
      entry.longestStretch = Math.max(entry.longestStretch || 0, Math.max(0, (to || from) - from));
    }
    entry.staySeconds = Math.max(entry.staySeconds || 0, Number(participant.seconds) || 0);
  }
  for (const member of members) {
    const entry = ensure(member.user_id);
    const first = Number(member.first_seen_at) || 0;
    const last = Number(member.last_seen_at) || 0;
    // The roster row is only a fallback for when somebody joined. A row made
    // from Slack's participant list is stamped with the huddle's start time,
    // so letting it lower a join we actually witnessed put everybody at the
    // start at once and handed "First in" to people who arrived late.
    if (first && !entry.visits) {
      entry.joinedAt = entry.joinedAt ? Math.min(entry.joinedAt, first) : first;
    }
    if (last) {
      entry.leftAt = Math.max(entry.leftAt || 0, last);
    }
    if (!entry.staySeconds && first && last) {
      entry.staySeconds = Math.max(0, last - first);
    }
    if (!entry.visits) {
      entry.visits = 1;
    }
  }

  const startedAt = Number(huddle?.started_at) || 0;
  const endedAt = Number(huddle?.ended_at) || 0;
  const huddleSeconds = startedAt && endedAt ? Math.max(1, endedAt - startedAt) : 0;

  for (const [userId, stats] of Object.entries(messageStats?.byUser ?? {})) {
    const entry = ensure(userId);
    entry.messages = Number(stats.messages) || 0;
    entry.characters = Number(stats.characters) || 0;
    entry.reactions = Number(stats.reactions) || 0;
    entry.topMessageReactions = Number(stats.bestReactionCount) || 0;
    entry.longestMessage = Number(stats.longestMessage) || 0;
    entry.shortestMessage = Number(stats.shortestMessage) || 0;
    entry.firstMessageAt = Number(stats.firstAt) || 0;
    entry.lastMessageAt = Number(stats.lastAt) || 0;
    if (huddleSeconds > 0 && entry.messages >= 3) {
      entry.messagesPerMinute = entry.messages / (huddleSeconds / 60);
    }
  }

  for (const row of huddlefm?.requesters ?? []) {
    if (!row?.userId) {
      continue;
    }
    const entry = ensure(row.userId);
    entry.fmSongsAdded = Number(row.songs) || 0;
    entry.fmUniqueArtistsAdded = Number(row.artists) || 0;
  }
  for (const host of huddlefm?.hosts ?? []) {
    if (!host?.hostUserId) {
      continue;
    }
    const entry = ensure(host.hostUserId);
    entry.fmSessionsHosted = Math.max(entry.fmSessionsHosted || 0, Number(host.sessions) || 0);
  }

  for (const [userId, extra] of Object.entries(context ?? {})) {
    const entry = ensure(userId);
    entry.huddles24h = Number(extra.huddles24h) || 0;
    entry.channels24h = Number(extra.channels24h) || 0;
    entry.huddles7d = Number(extra.huddles7d) || 0;
    entry.daysSinceLast = Number(extra.daysSinceLast) || 0;
    entry.firstEver = extra.firstEver ? 1 : 0;
  }

  // Anyone who was in the huddle but sent no thread messages gets the
  // no-messages credit. Participants with messages stay at zero.
  for (const entry of metrics.values()) {
    entry.noMessages = entry.messages === 0 ? 1 : 0;
  }

  return metrics;
}

/**
 * Who completed a target, and with what value.
 *
 * Ties are awarded to everybody who tied, because a target decided by a coin
 * toss is worse than one shared.
 */
export function evaluateTarget(target, metrics) {
  if (!target || !metrics) {
    return { winners: [], value: null };
  }
  const rows = [];
  for (const [userId, values] of metrics) {
    const value = Number(values?.[target.metric]);
    if (!Number.isFinite(value)) {
      continue;
    }
    if (target.minValue != null && value < target.minValue) {
      continue;
    }
    if (target.direction === 'min' && value <= 0) {
      continue;
    }
    rows.push({ userId, value });
  }
  if (!rows.length) {
    return { winners: [], value: null };
  }
  const values = rows.map((row) => row.value);
  const best = target.direction === 'min' ? Math.min(...values) : Math.max(...values);
  return { winners: rows.filter((row) => row.value === best).map((row) => row.userId), value: best };
}

/**
 * The target this huddle plays, resolved against its metrics.
 *
 * Returns null when the shortlist has nothing measurable for this huddle, which
 * is better than awarding points for a target nobody could have hit.
 */
export function enabledTargets(disabledTargetIds = []) {
  const disabled = new Set(Array.isArray(disabledTargetIds) ? disabledTargetIds : []);
  const pool = TARGETS.filter((target) => !disabled.has(target.id));
  return pool.length ? pool : [...TARGETS];
}

/**
 * Pick the single target a huddle plays. This is called once when the huddle
 * starts and stored on the huddle, so the page, the announcement and the award
 * all agree about what was drawn even if the pool changes later.
 */
export function pickRandomTarget({ disabledTargetIds = [], random = Math.random } = {}) {
  const pool = enabledTargets(disabledTargetIds);
  const index = Math.min(pool.length - 1, Math.floor(Math.max(0, Number(random()) || 0) * pool.length));
  return pool[index] || pool[0];
}

export function resolveTarget({
  huddle,
  metrics,
  now = Math.floor(Date.now() / 1000),
  shortlist = null,
  storedTargetId = '',
  disabledTargetIds = [],
}) {
  if (storedTargetId) {
    const stored = TARGETS.find((target) => target.id === storedTargetId);
    if (stored) {
      const result = evaluateTarget(stored, metrics);
      return {
        target: stored,
        winners: result.winners,
        value: result.value,
        fellBack: false,
        index: 0,
        rotationSeconds: TARGET_ROTATION_SECONDS,
      };
    }
  }
  const list = shortlist ?? drawTargetShortlist(huddle?.call_id || '');
  const live = liveTarget({ startedAt: huddle?.started_at, now, shortlist: list });

  // The live target wins if anybody hit it. When nobody could (no messages were
  // sent, nobody left and came back), the next target in the list that somebody
  // did hit pays instead, so a quiet huddle is not a huddle with no target at
  // all. The order is the same for everybody, so the page and the award agree.
  const ordered = [...list.slice(live.index), ...list.slice(0, live.index)];
  for (const target of ordered) {
    const result = evaluateTarget(target, metrics);
    if (result.winners.length) {
      return { ...live, target, winners: result.winners, value: result.value, fellBack: target !== live.target };
    }
  }
  return { ...live, winners: [], value: null, fellBack: false };
}
