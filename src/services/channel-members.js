/**
 * Who is in a channel, asked of Slack once per channel and shared.
 *
 * "Is this person in that private channel" decides what the dashboard and the
 * App Home will show somebody. It used to be asked per person: each viewer who
 * was not in a channel cost a full walk of its member list, on the bot's own
 * Slack client and rate limit. One list per channel answers everybody.
 *
 * The answer is up to five minutes old. Somebody who has just joined a channel
 * is covered by `invalidate`, which the join event calls.
 */

const TTL_MS = 5 * 60 * 1000;
// How soon to ask again after Slack failed to answer.
const RETRY_MS = 30 * 1000;
const PAGE_SIZE = 200;
// 10,000 members. A channel bigger than that is cut off, and the people past
// the cut are treated as not being in it.
const MAX_PAGES = 50;
const MAX_CHANNELS = 500;

/**
 * @param {object} options
 * @param {any} options.client   Slack Web API client
 * @param {any} [options.logger]
 * @param {number} [options.ttlMs]
 */
export function createChannelMembers({ client, logger = console, ttlMs = TTL_MS }) {
  /** channel id -> { at, members: Promise<Set<string> | null> } */
  const cache = new Map();

  async function read(channelId) {
    const members = new Set();
    let cursor = '';
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const response = await client.conversations.members({
        channel: channelId,
        limit: PAGE_SIZE,
        ...(cursor ? { cursor } : {}),
      });
      if (response?.error) {
        throw new Error(response.error);
      }
      for (const id of response?.members || []) {
        members.add(id);
      }
      cursor = response?.response_metadata?.next_cursor || '';
      if (!cursor) {
        break;
      }
    }
    return members;
  }

  function load(channelId) {
    const hit = cache.get(channelId);
    if (hit && Date.now() - hit.at < ttlMs) {
      return hit.members;
    }
    const entry = { at: Date.now(), members: null };
    // Everybody who asks while the list is being read waits on the same read.
    entry.members = read(channelId).catch((error) => {
      // Tried again shortly, and not five minutes from now.
      entry.at = Date.now() - ttlMs + RETRY_MS;
      logger?.warn?.(`Could not read the members of ${channelId}: ${error?.message || error}`);
      return null;
    });
    cache.delete(channelId);
    if (cache.size >= MAX_CHANNELS) {
      cache.delete(cache.keys().next().value);
    }
    cache.set(channelId, entry);
    return entry.members;
  }

  /** true or false, or null when Slack could not say. */
  async function check(channelId, userId) {
    if (!channelId || !userId) {
      return false;
    }
    const members = await load(channelId);
    return members ? members.has(userId) : null;
  }

  return {
    check,
    /** For deciding what to show: an unanswered lookup is a no. */
    async has(channelId, userId) {
      return (await check(channelId, userId)) === true;
    },
    /** Forget one channel, or all of them. */
    invalidate(channelId) {
      if (channelId) {
        cache.delete(channelId);
      } else {
        cache.clear();
      }
    },
  };
}
