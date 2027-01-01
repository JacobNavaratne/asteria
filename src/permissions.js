/**
 * Who may do what, in one place. Slack and the dashboard both read from here.
 *
 *  - owner    PERSONAL_CHANNEL_OWNER_ID in the environment. Everything, and the
 *             only one who can choose admins or touch stored tokens.
 *  - admin    chosen by the owner. Every channel and every admin page.
 *  - manager  a member listed in huddle_channels.owner_ids for at least one
 *             channel. May run those channels. Nothing global.
 *  - user     any other member.
 */
export const ROLES = { OWNER: 'owner', ADMIN: 'admin', MANAGER: 'manager', USER: 'user' };

/** A plausible Slack user id. Deliberately permissive: real ids are `U…`/`W…`. */
export function isSlackUserId(value) {
  return typeof value === 'string' && /^[UW][A-Z0-9]+$/.test(value);
}

/**
 * Read a stored owner list. Rows hold JSON, but older rows are plain arrays and
 * a hand edit can leave junk behind, so anything unparseable reads as empty
 * rather than throwing somewhere deep in a request.
 */
export function parseOwnerIds(raw) {
  if (Array.isArray(raw)) {
    return raw.filter(isSlackUserId);
  }
  if (typeof raw !== 'string' || raw.trim() === '') {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isSlackUserId) : [];
  } catch {
    return [];
  }
}

/**
 * Turn typed input (`"U123, <@U456>"`, a list, or a single id) into ids.
 * Used by the App Home text fields, never to read something already stored.
 */
export function parseOwnerIdList(value) {
  if (Array.isArray(value)) {
    return [...new Set(value.filter(isSlackUserId))];
  }
  const text = typeof value === 'string' ? value : '';
  return [...new Set(text.match(/[UW][A-Z0-9]+/g) || [])];
}

export function createPermissions({ store }) {
  /** The app owner. No id means no owner, so a blank setting locks everyone out. */
  function isOwner(userId) {
    const ownerId = store.getSettings().personal_channel_owner_id;
    return Boolean(userId) && Boolean(ownerId) && userId === ownerId;
  }

  function channelOwners(channelId) {
    if (!channelId) {
      return [];
    }
    return parseOwnerIds(store.getHuddleChannel(channelId)?.owner_ids);
  }

  /** The owner, or somebody the owner made an admin. */
  function isAdmin(userId) {
    return isOwner(userId) || (Boolean(userId) && store.getAdminIds().includes(userId));
  }

  /** Null means "every channel", which is why an admin is not a list of ids. */
  function managedChannelIds(userId) {
    if (!userId) {
      return [];
    }
    if (isAdmin(userId)) {
      return null;
    }
    return store
      .listHuddleChannels()
      .filter((channel) => parseOwnerIds(channel.owner_ids).includes(userId))
      .map((channel) => channel.channel_id);
  }

  function resolve(slackUserId) {
    if (!slackUserId) {
      return { role: null, isOwner: false, isAdmin: false, isManager: false, managedChannelIds: [] };
    }
    if (isAdmin(slackUserId)) {
      const owner = isOwner(slackUserId);
      return {
        role: owner ? ROLES.OWNER : ROLES.ADMIN,
        isOwner: owner,
        isAdmin: true,
        isManager: true,
        managedChannelIds: null,
      };
    }
    const ids = managedChannelIds(slackUserId);
    return {
      role: ids.length > 0 ? ROLES.MANAGER : ROLES.USER,
      isOwner: false,
      isAdmin: false,
      isManager: ids.length > 0,
      managedChannelIds: ids,
    };
  }

  /** An admin, or a manager of that specific channel. Never a manager of another. */
  function mayConfigureChannel(userId, channelId) {
    if (!userId || !channelId) {
      return false;
    }
    return isAdmin(userId) || channelOwners(channelId).includes(userId);
  }

  function isChannelOwner(userId) {
    if (!userId) {
      return false;
    }
    return store.listHuddleChannels().some((channel) => parseOwnerIds(channel.owner_ids).includes(userId));
  }

  return {
    isOwner,
    isAdmin,
    isChannelOwner,
    channelOwners,
    managedChannelIds,
    resolve,
    mayConfigureChannel,
  };
}
