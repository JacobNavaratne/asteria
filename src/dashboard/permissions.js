import { createPermissions, ROLES } from '../permissions.js';

export { ROLES };

const permissions = new WeakMap();

function forStore(store) {
  if (!permissions.has(store)) {
    permissions.set(store, createPermissions({ store }));
  }
  return permissions.get(store);
}

/** The dashboard's view of the shared permission rules. */
export function resolvePermissions({ store, slackUserId }) {
  return forStore(store).resolve(slackUserId);
}
