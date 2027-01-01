import assert from 'node:assert';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));

describe('Slack app manifest', () => {
  it('has the app identity and Socket Mode config', () => {
    assert.equal(manifest.display_information?.name, 'Asteria');
    assert.match(manifest.display_information?.description || '', /Asteria/);
    assert.equal(manifest.features?.app_home?.home_tab_enabled, true);
    assert.equal(manifest.features?.app_home?.messages_tab_enabled, true);
    assert.equal(manifest.features?.bot_user?.always_online, true);
    assert.equal(manifest.settings?.socket_mode_enabled, true);
    assert.equal(manifest.settings?.interactivity?.is_enabled, true);
  });

  it('declares unique required bot scopes', () => {
    const scopes = manifest.oauth_config?.scopes?.bot;
    assert(Array.isArray(scopes) && scopes.length > 0);
    assert.equal(new Set(scopes).size, scopes.length, 'no duplicate scopes');
    for (const scope of [
      'channels:history',
      'channels:read',
      'chat:write',
      'groups:history',
      'im:history',
      'im:write',
      'mpim:history',
      'users:read',
      'users.profile:read',
      'usergroups:read',
      'usergroups:write',
    ]) {
      assert(scopes.includes(scope), `missing bot scope ${scope}`);
    }
    assert(!scopes.some((scope) => scope.startsWith('reactions:')), 'removed reaction voting scopes stay gone');
  });

  it('subscribes to the bot events Asteria handles', () => {
    const events = manifest.settings?.event_subscriptions?.bot_events;
    assert(Array.isArray(events) && events.length > 0);
    assert.equal(new Set(events).size, events.length, 'no duplicate events');
    for (const event of [
      'app_home_opened',
      'member_joined_channel',
      'user_huddle_changed',
      'message.channels',
      'message.groups',
      'message.im',
      'message.mpim',
    ]) {
      assert(events.includes(event), `missing bot event ${event}`);
    }
    assert(!events.includes('reaction_added') && !events.includes('reaction_removed'));
  });

  it('has unique https Slack OAuth redirect URLs', () => {
    const urls = manifest.oauth_config?.redirect_urls;
    assert(Array.isArray(urls) && urls.length > 0);
    assert.equal(new Set(urls).size, urls.length, 'no duplicate callback URLs');
    for (const url of urls) {
      assert.match(url, /^https:\/\//);
      assert(url.endsWith('/auth/slack/callback'));
    }
    assert(urls.includes('https://asteria.navaratne.uk/auth/slack/callback'));
  });
});
