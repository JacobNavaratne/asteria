/**
 * Asteria Wrapped, the numbers half.
 *
 * This module is deliberately a pure function of rows: no database, no network,
 * no clock of its own. That makes the story testable from a fixture, and it
 * means the page can be rendered for a year other than "now" without the maths
 * quietly reaching for today.
 *
 * The one thing it does need from outside is time. Wall clock statistics are
 * binned in a named zone, because "you huddle at 10pm" is only true somewhere,
 * and a server has no idea where a person is sitting. The zone the bot schedules
 * its own jobs in is the only honest answer Asteria has, and the page says so.
 */

import { DateTime } from 'luxon';
import { awardItems } from '../huddles/points.js';

/**
 * Which year Wrapped is about. Through January it is the year that just
 * ended, so the story does not turn into an empty one for the new year at
 * midnight on the 31st, the week people are most likely to open it.
 */
export function wrappedYear(now = DateTime.now(), timezone = 'UTC') {
  const local = now.setZone(timezone || 'UTC');
  const here = local.isValid ? local : now.toUTC();
  return here.month === 1 ? here.year - 1 : here.year;
}

/** The first and last second of a Wrapped year, as [from, to) in unix seconds. */
export function wrappedYearBounds(year, timezone = 'UTC') {
  const zone = DateTime.local().setZone(timezone || 'UTC').isValid ? timezone || 'UTC' : 'UTC';
  return {
    from: Math.floor(DateTime.fromObject({ year, month: 1, day: 1 }, { zone }).toSeconds()),
    to: Math.floor(DateTime.fromObject({ year: year + 1, month: 1, day: 1 }, { zone }).toSeconds()),
  };
}

/** Old huddles were given a flat 12 hour duration when the end was never seen. */
const PLACEHOLDER_DURATION_SECONDS = 43200;

/** Five minute buckets: fine enough to place a span in the right local hour. */
const BUCKET_SECONDS = 300;

/**
 * Merge overlapping and touching spans.
 *
 * Same rule as the attendance module, reimplemented here so this file stays
 * independent of the tracking layer. Slack delivers duplicate and overlapping
 * stretches, and adding them together double counts the shared part.
 */
export function mergeSpans(spans) {
  const sorted = (spans || [])
    .map((span) => ({ from: Number(span.from) || 0, to: Number(span.to) || 0 }))
    .filter((span) => span.to > span.from)
    .sort((a, b) => a.from - b.from || a.to - b.to);
  if (sorted.length === 0) {
    return [];
  }
  const merged = [{ ...sorted[0] }];
  for (const span of sorted.slice(1)) {
    const last = merged[merged.length - 1];
    if (span.from <= last.to) {
      last.to = Math.max(last.to, span.to);
    } else {
      merged.push({ ...span });
    }
  }
  return merged;
}

export function totalSpanSeconds(spans) {
  return (spans || []).reduce((sum, span) => sum + Math.max(0, span.to - span.from), 0);
}

/** Seconds where two sets of spans are both present. */
export function overlapSeconds(a, b) {
  let total = 0;
  for (const left of a || []) {
    for (const right of b || []) {
      const from = Math.max(left.from, right.from);
      const to = Math.min(left.to, right.to);
      if (to > from) {
        total += to - from;
      }
    }
  }
  return total;
}

/**
 * The stretches of a huddle this person can be proven to have been inside.
 *
 * Attendance intervals are the source of truth. `inferred` rows are a ceiling,
 * not a measurement, so they are dropped. A member row with first/last seen is
 * the fallback for huddles that predate attendance, and only when there is no
 * attendance row at all: using it alongside real intervals would count time the
 * intervals already account for.
 */
export function provenSpansFor({ huddle, attendanceRows = [], member = null, userId = '' }) {
  const huddleStart = Number(huddle?.started_at) || 0;
  const huddleEnd = Number(huddle?.ended_at) || huddleStart;
  const mine = attendanceRows.filter(
    (row) => row.user_id === userId && Number(row.inferred) !== 1 && row.left_at != null,
  );
  const spans = mine
    .map((row) => ({
      from: Math.max(Number(row.joined_at) || 0, huddleStart),
      to: Math.min(Number(row.left_at) || 0, huddleEnd || Number(row.left_at) || 0),
    }))
    .filter((span) => span.to > span.from);
  if (spans.length > 0) {
    return mergeSpans(spans);
  }
  const first = Number(member?.first_seen_at) || 0;
  const last = Number(member?.last_seen_at) || 0;
  if (first && last) {
    const from = Math.max(first, huddleStart);
    const to = Math.min(last, huddleEnd || last);
    if (to > from) {
      return [{ from, to }];
    }
  }
  return [];
}

/** "27h 40m", "8m", "45s". Deliberately never prints a bare 0. */
export function formatWrappedLength(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total <= 0) {
    return '0m';
  }
  if (total < 60) {
    return `${total}s`;
  }
  let hours = Math.floor(total / 3600);
  let minutes = Math.round((total % 3600) / 60);
  if (minutes === 60) {
    hours += 1;
    minutes = 0;
  }
  if (hours === 0) {
    return `${Math.max(1, minutes)}m`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${minutes}m`;
}

/** "22:00", in the report's zone. */
export function formatHour(hour) {
  const value = Math.max(0, Math.min(23, Number(hour) || 0));
  return `${String(value).padStart(2, '0')}:00`;
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * Bucket a set of spans into local hours, weekdays and dates.
 *
 * Walks in fixed five minute pieces and reads the local clock at the midpoint,
 * which is exact enough for a "when are you around" chart in every zone,
 * including the half hour ones where a UTC hour boundary is not a local one.
 */
export function binSpans(spans, zone) {
  const hours = new Array(24).fill(0);
  const weekdays = new Array(7).fill(0);
  const days = new Map();
  for (const span of spans || []) {
    for (let cursor = span.from; cursor < span.to; cursor += BUCKET_SECONDS) {
      const end = Math.min(span.to, cursor + BUCKET_SECONDS);
      const seconds = end - cursor;
      const at = DateTime.fromSeconds(cursor + seconds / 2, { zone });
      if (!at.isValid) {
        continue;
      }
      hours[at.hour] += seconds;
      weekdays[at.weekday - 1] += seconds;
      const key = at.toISODate();
      days.set(key, (days.get(key) || 0) + seconds);
    }
  }
  return { hours, weekdays, days };
}

/** The longest run of consecutive local dates that appear in the map. */
export function longestDailyStreak(days) {
  const dates = [...(days || new Map()).entries()]
    .filter(([, seconds]) => seconds > 0)
    .map(([date]) => date)
    .sort();
  if (dates.length === 0) {
    return { length: 0, from: '', to: '' };
  }
  let best = { length: 1, from: dates[0], to: dates[0] };
  let run = { length: 1, from: dates[0], to: dates[0] };
  for (let index = 1; index < dates.length; index += 1) {
    const previous = DateTime.fromISO(dates[index - 1], { zone: 'utc' });
    const current = DateTime.fromISO(dates[index], { zone: 'utc' });
    if (previous.plus({ days: 1 }).toISODate() === current.toISODate()) {
      run = { length: run.length + 1, from: run.from, to: dates[index] };
    } else {
      run = { length: 1, from: dates[index], to: dates[index] };
    }
    if (run.length > best.length) {
      best = run;
    }
  }
  return best;
}

/** Full names for the year strip, so a slide can say "March" not "Mar". */
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const POINT_GROUPS = {
  minutes: { label: 'Time in huddles', note: 'a minute per minute' },
  rank: { label: 'Top of the huddle', note: '1st, 2nd or 3rd by time' },
  starter: { label: 'Starting them', note: 'for opening the call' },
  message: { label: 'Best messages', note: 'longest and shortest' },
};

/**
 * Build the whole story from rows.
 *
 * @param {object} input
 * @param {string} input.userId
 * @param {Array}  input.huddles     ended huddles this person touched, with a channel id
 * @param {Array}  input.members     every member row for those huddles
 * @param {Array}  input.attendance  every attendance row for those huddles
 * @param {Array}  input.awards      this person's award rows
 * @param {string} input.timezone    IANA zone the wall clock bins use
 * @param {number} input.year
 * @param {object} input.rank        { rank, ranked, points } or null when unknown
 */
export function buildWrappedReport({
  userId,
  huddles: everyHuddle = [],
  members = [],
  attendance = [],
  awards: everyAward = [],
  huddlefmSongs = [],
  timezone = 'UTC',
  year = new Date().getUTCFullYear(),
  rank = null,
} = {}) {
  const zone = timezone || 'UTC';
  const bounds = wrappedYearBounds(Number(year) || new Date().getUTCFullYear(), zone);
  const inYear = (seconds) => Number(seconds) >= bounds.from && Number(seconds) < bounds.to;
  const huddles = everyHuddle.filter((huddle) => inYear(huddle.started_at));
  const yearCalls = new Set(huddles.map((huddle) => huddle.call_id));
  const awards = everyAward.filter((row) => yearCalls.has(row.huddle_id ?? row.call_id));
  const membersByCall = new Map();
  for (const row of members) {
    const list = membersByCall.get(row.call_id) || [];
    list.push(row);
    membersByCall.set(row.call_id, list);
  }
  const attendanceByCall = new Map();
  for (const row of attendance) {
    const list = attendanceByCall.get(row.call_id) || [];
    list.push(row);
    attendanceByCall.set(row.call_id, list);
  }

  // Channel rows are inconsistent about where the name lives: some huddles
  // stored it, some only the channel table has it, and older ones have neither.
  // Build one map from everything we were given so every slide says the same
  // name for the same channel.
  const channelNames = new Map();
  for (const huddle of huddles) {
    if (huddle.channel_name && huddle.channel_name !== huddle.channel_id) {
      channelNames.set(huddle.channel_id, huddle.channel_name);
    }
  }
  const nameFor = (huddle) =>
    channelNames.get(huddle.channel_id) || huddle.channel_name || huddle.channel_id || 'a channel';

  const attended = [];
  for (const huddle of huddles) {
    const callMembers = membersByCall.get(huddle.call_id) || [];
    const callAttendance = attendanceByCall.get(huddle.call_id) || [];
    const myMemberRow = callMembers.find((row) => row.user_id === userId) || null;
    const spans = provenSpansFor({
      huddle,
      attendanceRows: callAttendance,
      member: myMemberRow,
      userId,
    });
    // "Started" counts even when Slack never recorded a join event for the
    // starter, which happens when they opened the call from outside the channel.
    if (spans.length === 0 && huddle.created_by !== userId && !myMemberRow) {
      continue;
    }
    const duration =
      Number(huddle.ended_at) && Number(huddle.ended_at) > Number(huddle.started_at)
        ? Number(huddle.ended_at) - Number(huddle.started_at)
        : 0;
    attended.push({
      huddle,
      spans,
      seconds: totalSpanSeconds(spans),
      duration,
      placeholder: duration === PLACEHOLDER_DURATION_SECONDS,
      members: callMembers,
      attendance: callAttendance,
    });
  }

  attended.sort((a, b) => a.huddle.started_at - b.huddle.started_at);

  const allSpans = attended.flatMap((entry) => entry.spans);
  const totalSeconds = totalSpanSeconds(mergeSpans(allSpans));
  const { hours, weekdays, days } = binSpans(allSpans, zone);

  const peakHour = hours.reduce((best, value, index) => (value > hours[best] ? index : best), 0);
  const peakWeekday = weekdays.reduce((best, value, index) => (value > weekdays[best] ? index : best), 0);
  const activeHours = hours.filter((value) => value > 0).length;

  const busiestDayEntry = [...days.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const busiestDay = busiestDayEntry
    ? {
        date: busiestDayEntry[0],
        seconds: busiestDayEntry[1],
        label: DateTime.fromISO(busiestDayEntry[0], { zone }).toFormat('d LLL'),
      }
    : null;

  const realHuddles = attended.filter((entry) => !entry.placeholder && entry.seconds > 0);
  const longest = realHuddles.reduce((best, entry) => (entry.seconds > (best?.seconds || 0) ? entry : best), null);

  const channels = new Map();
  for (const entry of attended) {
    const id = entry.huddle.channel_id;
    const name = nameFor(entry.huddle);
    const current = channels.get(id) || { id, name, huddles: 0, seconds: 0 };
    current.huddles += 1;
    current.seconds += entry.seconds;
    channels.set(id, current);
  }

  // People, and how much time we actually shared rather than merely coexisted.
  const buddies = new Map();
  for (const entry of attended) {
    const seenInCall = new Set();
    for (const row of entry.members) {
      if (row.user_id === userId) {
        continue;
      }
      const current = buddies.get(row.user_id) || { userId: row.user_id, huddles: 0, seconds: 0 };
      if (!seenInCall.has(row.user_id)) {
        current.huddles += 1;
        seenInCall.add(row.user_id);
      }
      const theirSpans = provenSpansFor({
        huddle: entry.huddle,
        attendanceRows: entry.attendance,
        member: row,
        userId: row.user_id,
      });
      current.seconds += overlapSeconds(entry.spans, theirSpans);
      buddies.set(row.user_id, current);
    }
  }
  const buddyList = [...buddies.values()].sort(
    (a, b) => b.huddles - a.huddles || b.seconds - a.seconds || a.userId.localeCompare(b.userId),
  );

  const startedEntries = attended.filter((entry) => entry.huddle.created_by === userId);
  const startedSeconds = totalSpanSeconds(mergeSpans(startedEntries.flatMap((entry) => entry.spans)));

  const pointGroups = new Map();
  let pointTotal = 0;
  for (const row of awards) {
    pointTotal += Number(row.points) || 0;
    for (const item of awardItems(row.reasons)) {
      const group = pointGroups.get(item.kind) || { kind: item.kind, points: 0, count: 0 };
      group.points += item.points || 0;
      group.count += 1;
      pointGroups.set(item.kind, group);
    }
  }
  const breakdown = [...pointGroups.values()]
    .filter((group) => POINT_GROUPS[group.kind] && (group.points > 0 || group.count > 0))
    .sort((a, b) => b.points - a.points)
    .map((group) => ({ ...group, ...POINT_GROUPS[group.kind] }));

  const first = attended[0]?.huddle || null;
  const last = attended.at(-1)?.huddle || null;
  const streak = longestDailyStreak(days);

  // The year strip is built from the same day map as the weekday chart, so the
  // two can never disagree about how a second was placed.
  // A huddle that starts late on 31 December runs into the next year. It
  // belongs to this story, so the part after midnight stays with December
  // and does not turn up as January of the year being told.
  const storyYear = Number(year) || new Date().getUTCFullYear();
  const months = new Array(12).fill(0);
  for (const [date, seconds] of days.entries()) {
    const month = Number(date.slice(0, 4)) > storyYear ? 11 : Number(date.slice(5, 7)) - 1;
    if (month >= 0 && month < 12) {
      months[month] += seconds;
    }
  }
  const peakMonth = months.reduce((best, value, index) => (value > months[best] ? index : best), 0);
  const activeMonths = months.filter((seconds) => seconds > 0).length;

  // Averages use measured huddles only: the 12 hour placeholder would drag the
  // mean towards a call that never happened.
  const measured = attended.filter((entry) => entry.seconds > 0);
  const averageSeconds = measured.length
    ? Math.round(measured.reduce((sum, entry) => sum + entry.seconds, 0) / measured.length)
    : 0;
  const averagePeople = attended.length
    ? Math.round(attended.reduce((sum, entry) => sum + entry.members.length, 0) / attended.length)
    : 0;

  // Late nights are counted by when the huddle started in the report zone, not
  // when it ended, because "I was up at 1am" is about the decision to join.
  let lateNight = 0;
  let earlyBird = 0;
  for (const entry of attended) {
    const at = DateTime.fromSeconds(Number(entry.huddle.started_at) || 0, { zone });
    if (!at.isValid) {
      continue;
    }
    if (at.hour >= 22 || at.hour < 5) {
      lateNight += 1;
    } else if (at.hour >= 5 && at.hour < 9) {
      earlyBird += 1;
    }
  }

  // The person who kept turning up to the calls you opened. One start together
  // is a coincidence, so it only becomes a fact from the second one.
  const startBuddies = new Map();
  for (const entry of startedEntries) {
    for (const row of entry.members) {
      if (row.user_id === userId) {
        continue;
      }
      const current = startBuddies.get(row.user_id) || { userId: row.user_id, count: 0 };
      current.count += 1;
      startBuddies.set(row.user_id, current);
    }
  }
  const sameStartsEntry =
    [...startBuddies.values()].sort((a, b) => b.count - a.count || a.userId.localeCompare(b.userId))[0] || null;
  const sameStarts = sameStartsEntry && sameStartsEntry.count >= 2 ? sameStartsEntry : null;

  const messageAwards = pointGroups.get('message')?.count || 0;

  // Songs this person added through HuddleFM, limited to the huddles in this
  // story. A song requested in a huddle that is not part of the year cannot
  // appear on a share card about the year.
  const myFmSongs = (Array.isArray(huddlefmSongs) ? huddlefmSongs : []).filter((song) =>
    yearCalls.has(song.huddleId ?? song.huddle_id),
  );
  const fmArtists = new Map();
  const fmTitles = new Map();
  for (const song of myFmSongs) {
    const artist = String(song.artist || '').trim();
    if (artist) {
      const key = artist.toLowerCase();
      const entry = fmArtists.get(key) || { name: artist, count: 0 };
      entry.count += 1;
      fmArtists.set(key, entry);
    }
    const title = String(song.title || '').trim();
    if (title) {
      const key = `${title.toLowerCase()}\u0000${artist.toLowerCase()}`;
      const entry = fmTitles.get(key) || { title, artist, count: 0 };
      entry.count += 1;
      fmTitles.set(key, entry);
    }
  }
  const topFmArtist =
    [...fmArtists.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))[0] || null;
  const topFmSong =
    [...fmTitles.values()].sort(
      (a, b) => b.count - a.count || a.title.localeCompare(b.title) || a.artist.localeCompare(b.artist),
    )[0] || null;
  const huddlefm = myFmSongs.length
    ? {
        requestedSongs: myFmSongs.length,
        huddles: new Set(myFmSongs.map((song) => song.huddleId ?? song.huddle_id)).size,
        uniqueArtists: fmArtists.size,
        topArtist: topFmArtist,
        topSong: topFmSong,
      }
    : null;

  return {
    userId,
    year: Number(year) || new Date().getUTCFullYear(),
    timezone: zone,
    empty: attended.length === 0,
    totals: {
      huddles: attended.length,
      started: startedEntries.length,
      people: buddies.size,
      channels: channels.size,
      seconds: totalSeconds,
      startedSeconds,
      points: pointTotal,
    },
    rank: rank && Number(rank.ranked) > 0 ? rank : null,
    firstHuddle: first ? { at: Number(first.started_at), channelName: nameFor(first) } : null,
    lastHuddle: last ? { at: Number(last.started_at), channelName: nameFor(last) } : null,
    clock: {
      hours,
      weekdays,
      peakHour,
      peakWeekday,
      activeHours,
      busiestDay,
      streak,
    },
    months: {
      seconds: months,
      peakMonth,
      peakMonthName: MONTH_NAMES[peakMonth] || '',
      names: MONTH_NAMES,
      active: activeMonths,
    },
    average: {
      seconds: averageSeconds,
      people: averagePeople,
    },
    lateNight,
    earlyBird,
    sameStarts,
    longest: longest
      ? {
          seconds: longest.seconds,
          channelName: nameFor(longest.huddle),
          at: Number(longest.huddle.started_at),
          people: longest.members.length,
        }
      : null,
    started: startedEntries
      .slice()
      .reverse()
      .slice(0, 3)
      .map((entry) => ({
        channelName: nameFor(entry.huddle),
        at: Number(entry.huddle.started_at),
        people: entry.members.length,
        seconds: entry.seconds,
      })),
    buddies: buddyList,
    channels: [...channels.values()].sort((a, b) => b.huddles - a.huddles || b.seconds - a.seconds).slice(0, 5),
    points: { total: pointTotal, breakdown, messageAwards },
    huddlefm,
    weekdayNames: WEEKDAYS,
  };
}

export { POINT_GROUPS, WEEKDAYS };
