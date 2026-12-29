/**
 * The public side of Orbit.
 *
 * The leaderboard and aggregate totals cover every tracked channel the bot is
 * in (the same board signed-in people see), subject to each person's opt-out.
 * Private channel names, per-channel stats and huddle pages never leave this
 * module: only public channels are listed in the channels section. No raw
 * Slack user ids are returned; display names and avatars are enough for a board.
 */
export async function buildPublicData({ store, botChannels, cachet }) {
  const channelIds = await Promise.resolve(botChannels?.list ? botChannels.list() : []).catch(() => []);
  const botSet = new Set(Array.isArray(channelIds) ? channelIds : []);
  const trackedAll = store.listTrackedHuddleChannels().filter((channel) => botSet.has(channel.channel_id));
  const tracked = trackedAll.filter((channel) => Number(channel.is_private) === 0);
  const publicIds = tracked.map((channel) => channel.channel_id);
  const publicSet = new Set(publicIds);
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

  const rows = scopeIds.length > 0 ? store.listHuddleLeaderboard(50, scopeIds) : [];
  const lookupIds = [...new Set([...rows.map((row) => row.user_id), ...people])];
  const profiles = cachet && lookupIds.length > 0 ? await cachet.list(lookupIds).catch(() => ({})) : {};
  const displayName = (userId) => {
    const profile = profiles[userId] || {};
    return profile.displayName || profile.realName || 'Orbit member';
  };
  const isBot = (name) => /\[bot\]$/i.test(String(name || ''));
  const leaderboard = [];
  for (const row of rows) {
    const name = displayName(row.user_id);
    if (isBot(name)) {
      continue;
    }
    const profile = profiles[row.user_id] || {};
    leaderboard.push({
      rank: leaderboard.length + 1,
      name,
      points: Number(row.points) || 0,
      avatarUrl: profile.imageUrl || (cachet ? cachet.avatarUrl(row.user_id) : ''),
    });
  }
  const humanPeople = [...people].filter((userId) => !isBot(displayName(userId))).length;

  const names =
    typeof botChannels?.names === 'function' && publicIds.length > 0
      ? await botChannels.names(publicIds).catch(() => ({}))
      : {};
  const byId = new Map(tracked.map((channel) => [channel.channel_id, channel]));
  const channels = publicIds
    .map((id) => {
      const bucket = perChannel.get(id) || { huddles: 0, seconds: 0, people: new Set() };
      const row = byId.get(id);
      return {
        name: row?.name || names[id] || id,
        huddles: bucket.huddles,
        seconds: bucket.seconds,
        people: bucket.people.size,
      };
    })
    .filter((channel) => channel.huddles > 0)
    .sort((a, b) => b.huddles - a.huddles || b.seconds - a.seconds);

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
    channels,
  };
}
