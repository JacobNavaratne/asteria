const CACHE_MS = 5 * 60 * 1000;
// After a failed lookup, how long before Slack is asked again. Short, because
// the answer in the meantime is either a stale list or nothing at all.
const RETRY_MS = 30 * 1000;
const MEMBERSHIP_PAGE_SIZE = 999;
// A channel Slack would not name is not asked about again for this long.
const NAME_RETRY_MS = 10 * 60 * 1000;
const NAME_LOOKUPS_AT_ONCE = 5;
const CHANNEL_TYPES = 'public_channel,private_channel';
const ALL_TYPES = 'public_channel,private_channel,mpim,im';

function isMissingScope(error) {
  return error?.data?.error === 'missing_scope' || /missing_scope/.test(String(error?.message || ''));
}

/**
 * The channels the bot itself is a member of.
 *
 * Huddle and trigger events are workspace-wide, so anything user-facing has to be
 * filtered down to these. The membership list is read through `users.conversations`
 * for the bot's own user id: `conversations.list` would walk every channel in the
 * workspace (1700+ here, ~3.7s and rate limited) and its `is_member` field is not
 * populated for bot tokens, which made the filter silently match nothing.
 */
export function createBotChannelDirectory({ client, logger }) {
  let authPromise = null;
  // id -> name and id -> 0/1, both learned for free from the membership listing.
  const nameCache = new Map();
  const privacyCache = new Map();
  // Goes up each time the bot is known to have joined or left something.
  let generation = 0;
  const nameMisses = new Map();
  // Channel and DM memberships are cached separately: the logs only want real
  // channels, while point awards also need to recognise huddles held in a DM.
  const caches = {
    channels: { entries: null, fetchedAt: 0, retryAt: 0, pending: null },
    withDms: { entries: null, fetchedAt: 0, retryAt: 0, pending: null },
  };
  // Set the first time Slack refuses to list DMs. Asking again on every refresh
  // cost a failed call and a warning each time, for an answer that cannot change
  // while the process is running.
  let dmScopeMissing = false;

  /** One auth.test for the whole process, shared by everything that needs it. */
  function whoAmI() {
    authPromise ??= client.auth.test().catch((error) => {
      // Not remembered, so the next caller asks again.
      authPromise = null;
      throw error;
    });
    return authPromise;
  }

  async function resolveBotUserId() {
    const startedAt = Date.now();
    const known = Boolean(authPromise);
    const auth = await whoAmI();
    const botUserId = auth?.user_id || '';
    if (!known) {
      logger?.info?.(`Resolved bot user id ${botUserId || '(none)'} in ${Date.now() - startedAt}ms`);
    }
    if (!botUserId) {
      authPromise = null;
      throw new Error('auth.test did not return a user_id');
    }
    return botUserId;
  }

  async function fetchEntries(types) {
    const user = await resolveBotUserId();
    const entries = [];
    let cursor = '';
    do {
      const page = await client.users.conversations({
        user,
        types,
        exclude_archived: true,
        limit: MEMBERSHIP_PAGE_SIZE,
        ...(cursor ? { cursor } : {}),
      });
      for (const conversation of page?.channels || []) {
        if (!conversation?.id) {
          continue;
        }
        const isDm = Boolean(conversation.is_im || conversation.is_mpim);
        entries.push({ id: conversation.id, isDm });
        // The listing already says what each channel is called and whether it
        // is private. Remembering it here saves a conversations.info call per
        // channel later on.
        if (!isDm && conversation.name) {
          nameCache.set(conversation.id, String(conversation.name).replace(/^#/, ''));
        }
        if (!isDm && typeof conversation.is_private === 'boolean') {
          privacyCache.set(conversation.id, conversation.is_private ? 1 : 0);
        }
      }
      cursor = page?.response_metadata?.next_cursor || '';
    } while (cursor);
    return entries;
  }

  async function refresh(key) {
    const includeDms = key === 'withDms';
    const startedAt = Date.now();
    let entries;
    if (includeDms && !dmScopeMissing) {
      try {
        entries = await fetchEntries(ALL_TYPES);
      } catch (error) {
        // Reading DM membership needs im:read and mpim:read, which this app does
        // not have, so Slack rejects the whole request. Letting that empty the
        // cache made every huddle look unverifiable and silently scored it zero,
        // including the channel huddles that have nothing to do with DMs. Channels
        // are the common case and readable, so fall back to those and say why.
        if (!isMissingScope(error)) {
          throw error;
        }
        dmScopeMissing = true;
        logger?.warn?.(
          'App cannot read DM or group-DM membership (needs im:read and mpim:read), so huddles held in a DM cannot be verified for points; continuing with channels only',
        );
      }
    }
    entries ??= await fetchEntries(CHANNEL_TYPES);
    logger?.info?.(
      `Bot is in ${entries.length} ${includeDms ? 'channel(s) or DMs' : 'channel(s)'}; membership lookup took ${Date.now() - startedAt}ms`,
    );
    return entries;
  }

  const idsOf = (entries, includeDms) =>
    (entries || []).filter((entry) => includeDms || !entry.isDm).map((entry) => entry.id);

  /**
   * Channel ids the bot is in, or an empty list when membership could not be
   * verified. Callers must treat the empty list as "show nothing" rather than
   * falling back to every channel we have ever seen a huddle in — that fallback
   * is what put unrelated channels and people in the logs.
   */
  async function list({ maxAgeMs = CACHE_MS, includeDms = false } = {}) {
    const key = includeDms ? 'withDms' : 'channels';
    const cache = caches[key];
    const now = Date.now();
    if (cache.entries && now - cache.fetchedAt < maxAgeMs) {
      return idsOf(cache.entries, includeDms);
    }
    // The wider list answers the narrower question too, so a fresh copy of it
    // saves walking the bot's memberships a second time.
    if (!includeDms && caches.withDms.entries && now - caches.withDms.fetchedAt < maxAgeMs) {
      return idsOf(caches.withDms.entries, false);
    }
    // A lookup that just failed is not repeated by every caller in turn. Until
    // the retry is due they get the last list that worked, or nothing.
    if (now < cache.retryAt) {
      return idsOf(cache.entries, includeDms);
    }
    // Everyone who asks while a lookup is running shares it. A burst of huddle
    // events used to start one walk of the membership list each.
    if (!cache.pending) {
      const askedAt = generation;
      const lookup = refresh(key)
        .then(
          (entries) => {
            if (askedAt !== generation) {
              // Asked before the bot joined or left something, answered
              // after. Stamped fresh, this hid the channel just joined for
              // five minutes. It is only good for having something to fall
              // back on, and only when there is nothing newer.
              if (!cache.entries) {
                cache.entries = entries;
              }
              return;
            }
            cache.entries = entries;
            cache.fetchedAt = Date.now();
            cache.retryAt = 0;
          },
          (error) => {
            if (askedAt !== generation) {
              return;
            }
            // Slack being briefly unreachable is not the bot leaving every
            // channel. This used to be remembered as "in no channels" for five
            // minutes, during which every huddle event was dropped for good.
            cache.retryAt = Date.now() + RETRY_MS;
            logger?.error?.('Failed to resolve the channels the bot is in', error);
          },
        )
        .finally(() => {
          if (cache.pending === lookup) {
            cache.pending = null;
          }
        });
      cache.pending = lookup;
    }
    await cache.pending;
    return idsOf(cache.entries, includeDms);
  }

  /**
   * Display names for channel ids, resolved from Slack and cached for the
   * process lifetime. Configured channels can be saved with a blank name (they
   * were seeded from ids), and the huddle rows only carry a name if something
   * happened to record one, so without this the dashboard prints raw `C…` ids.
   *
   * This goes through the SDK's own `conversations.info`. Reaching for
   * `client.apiCall('conversations.info', …)` instead, with a form encoded body
   * or a JSON one, answers `unknown_method` on this app even though the token is
   * fine, and that failure is silent because it looks like "no name".
   */
  async function names(channelIds) {
    const now = Date.now();
    const wanted = [...new Set((channelIds || []).filter(Boolean))].filter(
      (id) => !nameCache.has(id) && now - (nameMisses.get(id) || 0) > NAME_RETRY_MS,
    );
    const lookUp = async (id) => {
      try {
        const response = await client.conversations.info({ channel: id });
        if (response?.channel?.name) {
          nameCache.set(id, response.channel.name.replace(/^#/, ''));
          if (typeof response.channel.is_private === 'boolean') {
            privacyCache.set(id, response.channel.is_private ? 1 : 0);
          }
          return;
        }
        if (response?.error) {
          logger?.info?.(`Could not resolve a name for ${id}: ${response.error}`);
        }
      } catch (error) {
        logger?.info?.(`Could not resolve a name for ${id}: ${error?.data?.error || error?.message || error}`);
      }
      // A DM, an archived channel or one the bot was removed from never gets a
      // name. Without this it was asked about again on every page load.
      nameMisses.set(id, Date.now());
    };
    // A few at a time: one by one made a page wait on the slowest channel, and
    // all at once is a burst Slack answers with a rate limit.
    for (let index = 0; index < wanted.length; index += NAME_LOOKUPS_AT_ONCE) {
      await Promise.all(wanted.slice(index, index + NAME_LOOKUPS_AT_ONCE).map(lookUp));
    }
    const resolved = {};
    for (const id of channelIds || []) {
      if (nameCache.has(id)) {
        resolved[id] = nameCache.get(id);
      }
    }
    return resolved;
  }

  /** Workspace team id, needed to build working slack:// profile links. */
  async function team() {
    try {
      return (await whoAmI())?.team_id || '';
    } catch (error) {
      logger?.warn?.(`Could not resolve the workspace team id: ${error?.data?.error || error?.message || error}`);
      return '';
    }
  }

  return {
    list,
    names,
    team,
    /** 1 private, 0 public, null when the membership listing has not said. */
    privacy: (channelId) => (privacyCache.has(channelId) ? privacyCache.get(channelId) : null),
    /**
     * The bot joined or left something: ask Slack again on the next call. The
     * last list is kept as the fallback if that call fails.
     */
    invalidate: () => {
      generation += 1;
      for (const cache of [caches.channels, caches.withDms]) {
        cache.fetchedAt = 0;
        cache.retryAt = 0;
        // A lookup already on the wire was asked before the change. The next
        // caller starts a new one and does not wait on that.
        cache.pending = null;
      }
      nameMisses.clear();
    },
  };
}
