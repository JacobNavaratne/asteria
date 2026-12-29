/**
 * The public side of Asteria.
 *
 * The leaderboard and aggregate totals cover every tracked channel the bot is
 * in (the same board signed-in people see), subject to each person's opt-out,
 * ban or user-bot flag. Private channel names are shown because they are part
 * of the workspace's channel list, but their stats and people stay hidden.
 * Public channels show all of their stats. No raw Slack user ids are returned.
 */
export async function buildPublicData({ store, botChannels, cachet, page = 1, pageSize = 10 }) {
  const channelIds = await Promise.resolve(botChannels?.list ? botChannels.list() : []).catch(() => []);
  const botSet = new Set(Array.isArray(channelIds) ? channelIds : []);
  const trackedAll = store.listTrackedHuddleChannels().filter((channel) => botSet.has(channel.channel_id));
  const tracked = trackedAll.filter((channel) => Number(channel.is_private) === 0);
  const publicIds = tracked.map((channel) => channel.channel_id);
  const scopeIds = trackedAll.map((channel) => channel.channel_id);
  const scopeSet = new Set(scopeIds);

  const huddles = store
    .listHuddles()
    .filter((huddle) => scopeSet.has(huddle.channel_id) && huddle.status !== 'opted_out');
  const ended = huddles.filter((huddle) => huddle.status === 'ended');
  const durations = ended
    .map((huddle) => (Number(huddle.ended_at) || 0) - (Number(huddle.started_at) || 0))
    .filter((seconds) => Number.isFinite(seconds) && seconds > 0 && Math.round(seconds) !== 43_200);
  const seconds = durations.reduce((total, value) => total + value, 0);

  const people = new Set();
  const perChannel = new Map(publicIds.map((id) => [id, { huddles: 0, seconds: 0, people: new Set() }]));
  for (const huddle of huddles) {
    const bucket = perChannel.get(huddle.channel_id);
    if (bucket) {
      bucket.huddles += 1;
    }
    for (const member of store.listHuddleMembers(huddle.call_id)) {
      if (member.user_id) {
        people.add(member.user_id);
        bucket?.people.add(member.user_id);
      }
    }
  }
  for (const huddle of ended) {
    const bucket = perChannel.get(huddle.channel_id);
    const duration = (Number(huddle.ended_at) || 0) - (Number(huddle.started_at) || 0);
    if (bucket && duration > 0 && Math.round(duration) !== 43_200) {
      bucket.seconds += duration;
    }
  }

  const dashboardRows = typeof store.listDashboardUsers === 'function' ? store.listDashboardUsers() : [];
  const userById = new Map(dashboardRows.map((row) => [row.slack_user_id, row]));
  const blocked = new Set(
    dashboardRows.filter((row) => Number(row.banned) === 1 || Number(row.is_bot) === 1).map((row) => row.slack_user_id),
  );
  const rows = scopeIds.length > 0 ? store.listHuddleLeaderboardAll(scopeIds) : [];
  const lookupIds = [...new Set([...rows.map((row) => row.user_id), ...people])];
  const profiles = cachet && lookupIds.length > 0 ? await cachet.list(lookupIds).catch(() => ({})) : {};
  const displayName = (userId) => {
    const profile = profiles[userId] || {};
    return profile.displayName || profile.realName || userById.get(userId)?.display_name || 'Asteria member';
  };
  const isBot = (userId, name) =>
    blocked.has(userId) || Boolean(userById.get(userId)?.is_bot) || /\[bot\]$/i.test(String(name || ''));
  const allLeaderboard = [];
  for (const row of rows) {
    if (blocked.has(row.user_id)) {
      continue;
    }
    const name = displayName(row.user_id);
    if (isBot(row.user_id, name)) {
      continue;
    }
    const profile = profiles[row.user_id] || {};
    const userRow = userById.get(row.user_id);
    const publicUsername = userRow && Number(userRow.profile_public) === 1 && userRow.username ? userRow.username : '';
    allLeaderboard.push({
      rank: allLeaderboard.length + 1,
      name,
      points: Number(row.points) || 0,
      avatarUrl: profile.imageUrl || (cachet ? cachet.avatarUrl(row.user_id) : ''),
      profilePath: publicUsername ? `/@${publicUsername}` : '',
    });
  }
  const safePageSize = Math.max(1, Math.min(50, Number(pageSize) || 10));
  const totalPages = Math.max(1, Math.ceil(allLeaderboard.length / safePageSize));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const leaderboard = allLeaderboard.slice((safePage - 1) * safePageSize, safePage * safePageSize);
  const humanPeople = [...people].filter((userId) => !isBot(userId, displayName(userId))).length;

  const names =
    typeof botChannels?.names === 'function' && scopeIds.length > 0
      ? await botChannels.names(scopeIds).catch(() => ({}))
      : {};
  const byId = new Map(trackedAll.map((channel) => [channel.channel_id, channel]));
  const channels = trackedAll
    .map((channel) => {
      const id = channel.channel_id;
      const row = byId.get(id) || channel;
      const name = row?.name || names[id] || channel.name || 'Unknown channel';
      if (Number(row.is_private) !== 0) {
        // Name is public. Stats and people are not.
        return { name, private: true, huddles: null, seconds: null, people: null };
      }
      const bucket = perChannel.get(id) || { huddles: 0, seconds: 0, people: new Set() };
      return {
        name,
        private: false,
        huddles: bucket.huddles,
        seconds: bucket.seconds,
        people: bucket.people.size,
      };
    })
    .sort((a, b) => (b.huddles || 0) - (a.huddles || 0) || a.name.localeCompare(b.name));

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      huddles: huddles.length,
      ended: ended.length,
      active: huddles.filter((huddle) => huddle.status === 'active').length,
      seconds,
      people: humanPeople,
      channels: publicIds.length,
    },
    leaderboard,
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      totalPages,
      totalPeople: allLeaderboard.length,
    },
    channels,
  };
}
