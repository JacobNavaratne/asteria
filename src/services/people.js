/**
 * Finding somebody in Slack by name.
 *
 * Slack has no people search for bots, so the whole member list is read and
 * kept in memory. That is a lot of calls in a big workspace, so it starts the
 * first time somebody opens a page with a people box, happens once a day at
 * most, and goes slowly enough to stay inside Slack's limits. Until it is done,
 * whoever has been read so far and anybody who uses Asteria can be found.
 */

import { isSlackUserId } from '../permissions.js';

const TTL_MS = 24 * 60 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;
// Slack allows about 20 of these calls a minute.
const PAGE_DELAY_MS = 3000;
const PAGE_SIZE = 900;
const MAX_PAGES = 600;

/** Lower case with accents and punctuation removed, so "zoe" finds "Zoë". */
function plain(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** The Slack id inside an id, a mention or a profile link, if that is what was typed. */
export function slackIdFrom(text) {
  const typed = String(text || '').trim();
  const found =
    /^<@([UW][A-Z0-9]+)(?:\|[^>]*)?>$/i.exec(typed) ||
    /^https:\/\/[^/\s]+\/team\/([UW][A-Z0-9]+)/i.exec(typed) ||
    /^([UW](?=[A-Z0-9]*[0-9])[A-Z0-9]{7,})$/i.exec(typed);
  const id = found ? found[1].toUpperCase() : '';
  return isSlackUserId(id) ? id : '';
}

function person(id, { name, realName = '', handle = '' }) {
  return { id, name: name || realName || handle || id, realName, handle, key: plain(`${name} ${realName} ${handle}`) };
}

/** Lower is better. Every word has to match somewhere. */
function rank(entry, words, query) {
  if (!words.every((word) => entry.key.includes(word))) {
    return -1;
  }
  const names = [entry.name, entry.handle, entry.realName].map(plain);
  if (names.includes(query)) return 0;
  if (names.some((name) => name.startsWith(query))) return 1;
  return words.every((word) => ` ${entry.key}`.includes(` ${word}`)) ? 2 : 3;
}

/**
 * @param {object} options
 * @param {any} options.client   Slack Web API client
 * @param {any} options.store
 * @param {any} [options.cachet] names for people who are not in the list yet
 * @param {any} [options.logger]
 * @param {number} [options.pageDelayMs]
 */
export function createPeopleDirectory({ client, store, cachet = null, logger = console, pageDelayMs = PAGE_DELAY_MS }) {
  let everyone = new Map();
  let nextReadAt = 0;
  let reading = null;
  let complete = false;

  async function readEveryone() {
    const found = new Map();
    let cursor = '';
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const response = await client.users.list({ limit: PAGE_SIZE, ...(cursor ? { cursor } : {}) });
      for (const member of response?.members || []) {
        if (member.deleted || member.is_bot || member.id === 'USLACKBOT') {
          continue;
        }
        const entry = person(member.id, {
          name: member.profile?.display_name || '',
          realName: member.profile?.real_name || member.real_name || '',
          handle: member.name || '',
        });
        found.set(member.id, entry);
        // The first read is searchable while it is still going.
        if (!complete) {
          everyone.set(member.id, entry);
        }
      }
      cursor = response?.response_metadata?.next_cursor || '';
      if (!cursor) {
        everyone = found;
        complete = true;
        return;
      }
      await new Promise((resolve) => {
        setTimeout(resolve, pageDelayMs).unref();
      });
    }
    logger.warn?.('[people] the member list is longer than expected, so the end of it was left out');
    everyone = found;
    complete = true;
  }

  /** Start reading the list if it is missing or old. Never waits for it. */
  function warm() {
    if (reading || Date.now() < nextReadAt || typeof client?.users?.list !== 'function') {
      return;
    }
    reading = readEveryone()
      .then(() => {
        nextReadAt = Date.now() + TTL_MS;
      })
      .catch((error) => {
        nextReadAt = Date.now() + RETRY_MS;
        logger.warn?.(`[people] could not read the member list: ${error?.data?.error || error?.message || error}`);
      })
      .finally(() => {
        reading = null;
      });
  }

  /** People who have signed in, findable from the first moment. */
  function known() {
    return (store.listDashboardUsers?.() || [])
      .filter((row) => Number(row.is_bot) !== 1 && (row.display_name || row.slack_username))
      .map((row) => person(row.slack_user_id, { name: row.display_name || '', handle: row.slack_username || '' }));
  }

  async function search(text, { limit = 8 } = {}) {
    warm();
    const loading = Boolean(reading) && !complete;
    const show = ({ id, name, handle }) => ({ id, name, handle });

    const id = slackIdFrom(text);
    if (id) {
      const listed = everyone.get(id);
      const profile = listed || !cachet ? null : await cachet.fetchProfile(id).catch(() => null);
      const entry =
        listed || person(id, { name: profile?.displayName || '', realName: profile?.realName || '', handle: '' });
      return { people: [show(entry)], loading };
    }

    const query = plain(text);
    if (!query) {
      return { people: [], loading };
    }
    const words = query.split(' ');
    const regulars = known();
    const regularIds = new Set(regulars.map((entry) => entry.id));
    const matches = [];
    for (const entry of [...regulars.filter((row) => !everyone.has(row.id)), ...everyone.values()]) {
      const score = rank(entry, words, query);
      if (score >= 0) {
        matches.push({ entry, score, regular: regularIds.has(entry.id) ? 0 : 1 });
      }
    }
    matches.sort(
      (a, b) => a.score - b.score || a.regular - b.regular || a.entry.name.localeCompare(b.entry.name, 'en'),
    );
    return { people: matches.slice(0, limit).map((match) => show(match.entry)), loading };
  }

  return { search, warm };
}
