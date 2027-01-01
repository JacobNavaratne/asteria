/**
 * Public read-only data for the Slick (Slack client mod) plugin.
 *
 * Everything here is aggregate or public-channel data:
 * - user profiles expose the same public leaderboard position as the site,
 *   respect opt-outs, bans and bots, and never include private channel names
 *   or individual huddle details.
 * - channel stats are only for public, tracked channels the bot is in.
 *   Private or unknown channels answer `hidden: true`.
 */

async function trackedScope({ store, botChannels }) {
  const channelIds = await Promise.resolve(botChannels?.list ? botChannels.list() : []).catch(() => []);
  const botSet = new Set(Array.isArray(channelIds) ? channelIds : []);
  const tracked = store.listTrackedHuddleChannels().filter((channel) => botSet.has(channel.channel_id));
  const scopeIds = tracked.map((channel) => channel.channel_id);
  return { botSet, tracked, scopeIds, scopeSet: new Set(scopeIds) };
}

function profileName(profiles, userId) {
  const profile = profiles?.[userId] || {};
  return profile.displayName || profile.realName || 'Asteria member';
}

export async function buildPluginUser({ store, botChannels, cachet, userId }) {
  const id = String(userId || '');
  const generatedAt = new Date().toISOString();
  const dashboard = store.getDashboardUser?.(id);
  if (
    dashboard &&
    (Number(dashboard.banned) === 1 || Number(dashboard.is_bot) === 1 || Number(dashboard.leaderboard_opt_in) === 0)
  ) {
    return { ok: true, hidden: true, generatedAt };
  }

  const { scopeIds, scopeSet } = await trackedScope({ store, botChannels });
  const entry = store.getHuddleLeaderboardEntry(id, scopeIds);
  const userHuddles = (store.listUserHuddles?.(id, { limit: 500 }) || []).filter(
    (huddle) => scopeSet.has(huddle.channelId) && huddle.status === 'ended',
  );
  const seconds = userHuddles.reduce((total, huddle) => total + (Number(huddle.seconds) || 0), 0);
  const lastHuddle = userHuddles.reduce((latest, huddle) => Math.max(latest, Number(huddle.startedAt) || 0), 0);

  const fmSongs = (store.getHuddleFmSongsForUser?.(id) || []).filter((song) => scopeSet.has(song.channelId));
  const artistCounts = new Map();
  const songCounts = new Map();
  for (const song of fmSongs) {
    const artist = String(song.artist || '').trim();
    const title = String(song.title || '').trim();
    if (artist) {
      const key = artist.toLowerCase();
      const current = artistCounts.get(key) || { name: artist, count: 0 };
      current.count += 1;
      artistCounts.set(key, current);
    }
    if (title) {
      const key = `${title.toLowerCase()}\u0000${artist.toLowerCase()}`;
      const current = songCounts.get(key) || { title, artist, count: 0 };
      current.count += 1;
      songCounts.set(key, current);
    }
  }
  const topArtist =
    [...artistCounts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))[0] || null;
  const topSong =
    [...songCounts.values()].sort(
      (a, b) => b.count - a.count || a.title.localeCompare(b.title) || a.artist.localeCompare(b.artist),
    )[0] || null;

  const username = dashboard && Number(dashboard.profile_public) === 1 && dashboard.username ? dashboard.username : '';
  return {
    ok: true,
    hidden: false,
    generatedAt,
    user: {
      points: Number(entry.points) || 0,
      rank: Number(entry.rank) || 0,
      ranked: Number(entry.ranked) || 0,
      huddles: userHuddles.length,
      seconds,
      lastHuddleAt: lastHuddle,
      profilePath: username ? `/@${username}` : '',
      huddlefm: {
        songsAdded: fmSongs.length,
        uniqueArtists: artistCounts.size,
        topArtist: topArtist ? { name: topArtist.name, count: topArtist.count } : null,
        topSong: topSong ? { title: topSong.title, artist: topSong.artist, count: topSong.count } : null,
      },
    },
  };
}

export async function buildPluginChannel({ store, botChannels, cachet, channelId }) {
  const id = String(channelId || '');
  const generatedAt = new Date().toISOString();
  const { botSet } = await trackedScope({ store, botChannels });
  if (!id || !botSet.has(id)) {
    return { ok: true, hidden: true, generatedAt };
  }
  const channelRow = store.getHuddleChannel(id);
  if (!channelRow || Number(channelRow.is_private) !== 0) {
    return { ok: true, hidden: true, generatedAt };
  }

  const huddles = store
    .listHuddles()
    .filter((huddle) => huddle.channel_id === id && !['opted_out', 'unverified'].includes(huddle.status));
  const ended = huddles.filter((huddle) => huddle.status === 'ended');
  const durations = ended
    .map((huddle) => (Number(huddle.ended_at) || 0) - (Number(huddle.started_at) || 0))
    .filter((seconds) => Number.isFinite(seconds) && seconds > 0 && Math.round(seconds) !== 43_200);
  const seconds = durations.reduce((total, value) => total + value, 0);
  const longestSeconds = durations.length ? Math.max(...durations) : 0;
  const averageSeconds = durations.length ? Math.round(seconds / durations.length) : 0;

  const people = new Set();
  for (const huddle of huddles) {
    for (const member of store.listHuddleMembers(huddle.call_id)) {
      if (member.user_id) people.add(member.user_id);
    }
  }

  const fm = store.listHuddleFmLeaderboards({ channelIds: [id], limit: 5 });
  const channelPoints = store.listHuddleLeaderboard(3, [id]);
  const boardIds = channelPoints.map((row) => row.user_id);
  const profiles = cachet && boardIds.length ? await cachet.list(boardIds).catch(() => ({})) : {};
  const leaderboard = channelPoints.map((row) => ({
    name: profileName(profiles, row.user_id),
    points: Number(row.points) || 0,
  }));

  const activeHuddles = store.listActiveHuddles().filter((huddle) => huddle.channel_id === id);
  const active = activeHuddles[0] || null;
  const live = active
    ? {
        callId: active.call_id,
        startedAt: Number(active.started_at) || 0,
        people: new Set(
          store
            .listHuddleMembers(active.call_id)
            .map((row) => row.user_id)
            .filter(Boolean),
        ).size,
        target: store.getHuddleTarget?.(active.call_id)?.label || '',
      }
    : null;

  let storedName = channelRow.name || '';
  if (!storedName && typeof botChannels?.names === 'function') {
    const names = await botChannels.names([id]).catch(() => ({}));
    storedName = names[id] || '';
  }
  if (!storedName) {
    storedName = store.listHuddles().find((huddle) => huddle.channel_id === id)?.channel_name || '';
  }

  return {
    ok: true,
    hidden: false,
    generatedAt,
    channel: {
      id,
      name: storedName || 'Unknown channel',
      huddles: huddles.length,
      ended: ended.length,
      active: huddles.filter((huddle) => huddle.status === 'active').length,
      people: people.size,
      seconds,
      longestSeconds,
      averageSeconds,
      huddlefm: {
        sessions: Number(fm.totals.sessions) || 0,
        songsPlayed: Number(fm.totals.songsPlayed) || 0,
        requestedSongs: Number(fm.totals.requestedSongs) || 0,
        listeningSeconds: Number(fm.totals.listeningSeconds) || 0,
        uniqueArtists: Number(fm.totals.uniqueArtists) || 0,
        topArtist: fm.artists?.[0]?.artist || '',
        topSong: fm.songs?.[0]
          ? { title: fm.songs[0].title, artist: fm.songs[0].artist, plays: fm.songs[0].plays }
          : null,
      },
      leaderboard,
      live,
    },
  };
}
