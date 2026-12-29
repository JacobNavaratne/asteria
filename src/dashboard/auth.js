import crypto from 'node:crypto';
import { ensureDirectMessageChannel } from '../services/slack.js';

const CODE_TTL_MS = 10 * 60 * 1000;
const CODE_LENGTH = 6;
// A six digit code with an unlimited number of guesses is not a code. Five wrong
// attempts burns it; the person just asks for another one.
const MAX_VERIFY_ATTEMPTS = 5;
// Per member, not per IP: the bot only ever DMs one person at a time, and this
// stops the endpoint being used as a DM cannon against a single account.
const CODE_REQUESTS_PER_WINDOW = 5;
const CODE_WINDOW_MS = 10 * 60 * 1000;
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

// Anything the visitor can act on. The status code travels with the error so
// the route can answer 400 with the sentence instead of 500 with a shrug.
class UserFacingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'UserFacingError';
    this.status = status;
  }
}

export function createDashboardAuth({
  client,
  store,
  logger = console,
  hackclubClientId = process.env.HACKCLUB_AUTH_CLIENT_ID || '',
  hackclubClientSecret = process.env.HACKCLUB_AUTH_CLIENT_SECRET || '',
  hackclubBaseUrl = process.env.HACKCLUB_AUTH_BASE_URL || 'https://auth.hackclub.com',
  fetchImpl = null,
}) {
  const baseUrl = String(hackclubBaseUrl || 'https://auth.hackclub.com').replace(/\/+$/, '');
  const doFetch = (url, init) => (fetchImpl || globalThis.fetch)(url, init);
  const hackclubAuthConfigured = Boolean(hackclubClientId && hackclubClientSecret);
  const oauthConfigured = hackclubAuthConfigured;
  const codes = new Map();
  const codeRequests = new Map();
  let jwksCache = { at: 0, keys: [] };

  function randomToken(bytes = 32) {
    return crypto.randomBytes(bytes).toString('base64url');
  }

  const LOOPBACK_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$/i;

  function publicUrl(req) {
    const configured = process.env.PUBLIC_URL || process.env.ASTERIA_PUBLIC_URL || '';
    if (configured) {
      return configured.replace(/\/+$/, '');
    }
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost')
      .split(',')[0]
      .trim();
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    // Behind a proxy the app sees plain http even when the visitor is on https.
    // Slack only accepts the exact redirect URI, so anything that is not
    // loopback is assumed https unless the proxy explicitly says otherwise.
    // Getting this wrong sends `http://` to Slack and the sign in dies with
    // "invalid redirect_uri" even though the registered URL is right.
    const proto = forwardedProto || (req.socket.encrypted ? 'https' : LOOPBACK_HOST.test(host) ? 'http' : 'https');
    return `${proto}://${host}`;
  }

  /**
   * Sign in with Hack Club (OIDC). The OAuth app is registered at
   * https://auth.hackclub.com with the redirect URI
   * `${publicUrl}/auth/hackclub/callback` and the scopes openid, profile and
   * slack_id. Hack Club Auth returns a Slack member id claim, which is the key
   * Asteria uses to match somebody to their huddles.
   */
  function hackclubRedirectUri(req) {
    const configured = String(process.env.HACKCLUB_AUTH_REDIRECT_URI || '').trim();
    if (configured) return configured;
    return `${publicUrl(req)}/auth/hackclub/callback`;
  }

  function hackclubAuthorizeUrl(req, state, nonce) {
    const redirectUri = hackclubRedirectUri(req);
    const params = new URLSearchParams({
      client_id: hackclubClientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid profile slack_id',
      state,
    });
    if (nonce) {
      params.set('nonce', nonce);
    }
    return `${baseUrl}/oauth/authorize?${params}`;
  }

  function idTokenParts(idToken) {
    const parts = String(idToken || '').split('.');
    if (parts.length !== 3) {
      return null;
    }
    try {
      return {
        header: JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')),
        claims: JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')),
        signingInput: `${parts[0]}.${parts[1]}`,
        signature: Buffer.from(parts[2], 'base64url'),
      };
    } catch {
      return null;
    }
  }

  async function discoverJwks({ forceRefresh = false } = {}) {
    if (!forceRefresh && jwksCache.keys.length && Date.now() - jwksCache.at < 60 * 60 * 1000) {
      return jwksCache.keys;
    }
    const discoveryResponse = await doFetch(`${baseUrl}/.well-known/openid-configuration`);
    const discovery = await discoveryResponse.json().catch(() => ({}));
    const jwksUrl = discovery.jwks_uri || `${baseUrl}/oauth/discovery/keys`;
    const response = await doFetch(jwksUrl);
    const body = await response.json().catch(() => ({}));
    const keys = Array.isArray(body.keys) ? body.keys : [];
    jwksCache = { at: Date.now(), keys };
    return keys;
  }

  async function verifyIdToken(idToken, { expectedNonce = '', clientId = hackclubClientId } = {}) {
    const parts = idTokenParts(idToken);
    if (!parts || parts.header.alg !== 'RS256') {
      throw new Error('Hack Club Auth id_token was not a valid RS256 token');
    }
    let keys = await discoverJwks();
    let jwk = parts.header.kid ? keys.find((key) => key.kid === parts.header.kid) : keys[0];
    let key = jwk ? crypto.createPublicKey({ key: jwk, format: 'jwk' }) : null;
    let valid = key ? crypto.verify('RSA-SHA256', Buffer.from(parts.signingInput), key, parts.signature) : false;
    if (!valid) {
      keys = await discoverJwks({ forceRefresh: true });
      jwk = parts.header.kid ? keys.find((entry) => entry.kid === parts.header.kid) : keys[0];
      key = jwk ? crypto.createPublicKey({ key: jwk, format: 'jwk' }) : null;
      valid = key ? crypto.verify('RSA-SHA256', Buffer.from(parts.signingInput), key, parts.signature) : false;
    }
    if (!valid) {
      throw new Error('Hack Club Auth id_token signature did not verify');
    }
    const claims = parts.claims || {};
    if (claims.iss && String(claims.iss).replace(/\/+$/, '') !== baseUrl) {
      throw new Error('Hack Club Auth id_token issuer did not match');
    }
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (clientId && !audience.includes(clientId)) {
      throw new Error('Hack Club Auth id_token audience did not match this app');
    }
    if (claims.exp && Number(claims.exp) * 1000 < Date.now()) {
      throw new Error('Hack Club Auth id_token has expired');
    }
    if (expectedNonce && claims.nonce && claims.nonce !== expectedNonce) {
      throw new Error('Hack Club Auth id_token nonce did not match the authorize request');
    }
    return claims;
  }

  async function postToken(body) {
    const tries = [
      { 'content-type': 'application/json', body: JSON.stringify(body) },
      { 'content-type': 'application/x-www-form-urlencoded', body: new URLSearchParams(body).toString() },
    ];
    let lastBody = {};
    for (const attempt of tries) {
      const response = await doFetch(`${baseUrl}/oauth/token`, {
        method: 'POST',
        headers: { accept: 'application/json', ...attempt },
        body: attempt.body,
      });
      lastBody = await response.json().catch(() => ({}));
      if (response.ok && lastBody.access_token) {
        return lastBody;
      }
      if (response.status !== 400 && response.status !== 415) {
        break;
      }
    }
    return lastBody;
  }

  async function resolveSlackUsername(slackUserId) {
    try {
      if (typeof client?.users?.info !== 'function') {
        return '';
      }
      const response = await client.users.info({ user: slackUserId });
      return String(response?.user?.name || '').trim();
    } catch {
      return '';
    }
  }

  async function exchangeHackclubCode(req, code, expectedNonce) {
    const redirectUri = hackclubRedirectUri(req);
    const body = await postToken({
      client_id: hackclubClientId,
      client_secret: hackclubClientSecret,
      redirect_uri: redirectUri,
      code,
      grant_type: 'authorization_code',
    });
    if (!body.access_token) {
      throw new Error(body.error || 'Hack Club Auth token exchange failed');
    }
    const claims = await verifyIdToken(body.id_token);
    const slackUserId = String(claims.slack_id || '').trim();
    if (!/^[UW][A-Z0-9]{7,}$/.test(slackUserId)) {
      throw new UserFacingError(
        'Your Hack Club account is not linked to a Hack Club Slack account yet. Sign in to Slack once, then try again.',
        400,
      );
    }
    const slackUsername = await resolveSlackUsername(slackUserId);
    const displayName = String(claims.name || claims.nickname || claims.given_name || '').trim();
    return {
      id: slackUserId,
      slackUserId,
      hackclubId: String(claims.sub || ''),
      email: String(claims.email || ''),
      name: displayName,
      displayName,
      slackUsername,
      profile: { display_name: displayName },
      claims,
    };
  }

  /**
   * Fallback that needs no new app configuration: the visitor gives their Slack
   * member id, the bot DMs them a one-time code, and only whoever can read that DM
   * can finish signing in. Proves control of the account without any OAuth app edit.
   */
  async function startDmVerification(slackUserId) {
    if (!/^[UW][A-Z0-9]{7,}$/.test(String(slackUserId || ''))) {
      throw new UserFacingError('That does not look like a Slack member ID. It starts with U or W, like U0123456789.');
    }
    const now = Date.now();
    // Drop expired codes on the way past, so the map cannot grow forever.
    for (const [id, pending] of codes) {
      if (now - pending.createdAt > CODE_TTL_MS) {
        codes.delete(id);
      }
    }
    const recent = (codeRequests.get(slackUserId) || []).filter((at) => now - at < CODE_WINDOW_MS);
    if (recent.length >= CODE_REQUESTS_PER_WINDOW) {
      throw new UserFacingError('Too many sign-in codes for that account. Try again in a few minutes.', 429);
    }
    recent.push(now);
    codeRequests.set(slackUserId, recent);
    const code = String(crypto.randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');
    codes.set(slackUserId, { code, createdAt: now, attempts: 0 });
    let channelId;
    try {
      // conversations.open wants `users`, not `user`. Passing `user` came back
      // channel_not_found for everybody, which is why sign-in could never deliver
      // a code even with im:write granted.
      channelId = await ensureDirectMessageChannel(client, slackUserId);
    } catch (error) {
      codes.delete(slackUserId);
      // Slack refuses to start a DM the bot has no permission to start.
      if (
        /^(channel_not_found|missing_scope|not_in_channel|user_not_visible|account_inactive)$/.test(
          error?.data?.error || '',
        )
      ) {
        throw new UserFacingError(
          'I could not open a DM with you on Slack. Open Slack, start a chat with the Asteria bot and send anything, then try this again.',
        );
      }
      throw error;
    }
    try {
      await client.chat.postMessage({
        channel: channelId,
        text: `Your Asteria sign-in code is *${code}*. It expires in 10 minutes. If this wasn't you, ignore this message.`,
      });
    } catch (error) {
      codes.delete(slackUserId);
      if (/^(channel_not_found|not_in_channel|channel_not_found)$/.test(error?.data?.error || '')) {
        throw new UserFacingError(
          'Your DM went through but I could not post to it. Check that the Asteria bot is not blocked.',
        );
      }
      throw error;
    }
    return { slackUserId, channelId };
  }

  function verifyDmCode(slackUserId, code) {
    const pending = codes.get(slackUserId);
    if (!pending) {
      return { ok: false, error: 'Request a new code first.' };
    }
    if (Date.now() - pending.createdAt > CODE_TTL_MS) {
      codes.delete(slackUserId);
      return { ok: false, error: 'That code expired. Request a new one.' };
    }
    if (Number(pending.attempts) >= MAX_VERIFY_ATTEMPTS) {
      codes.delete(slackUserId);
      return { ok: false, error: 'Too many attempts. Ask for a new code.' };
    }
    if (pending.code !== String(code || '').trim()) {
      pending.attempts = (Number(pending.attempts) || 0) + 1;
      if (pending.attempts >= MAX_VERIFY_ATTEMPTS) {
        codes.delete(slackUserId);
        return { ok: false, error: 'Too many attempts. Ask for a new code.' };
      }
      return { ok: false, error: 'That code is not right.' };
    }
    codes.delete(slackUserId);
    return { ok: true };
  }

  /**
   * A one-time sign-in link the bot can DM, as an alternative to reading a code
   * off a phone screen and typing it back in.
   *
   * Opening the link proves the same thing the code does, that the person
   * clicking it could read the bot's DM, and it lands straight on a signed in
   * session, so there is nothing to copy and no form to fill in.
   */
  function issueMagicLink(slackUserId, siteBaseUrl = '') {
    if (!/^[UW][A-Z0-9]{7,}$/.test(String(slackUserId || ''))) {
      throw new UserFacingError('That does not look like a Slack member ID.');
    }
    if (typeof store.isDashboardUserBlocked === 'function' && store.isDashboardUserBlocked(slackUserId)) {
      throw new UserFacingError('That account cannot sign in to Asteria right now.', 403);
    }
    const token = randomToken(24);
    const expiresAt = Math.floor(Date.now() / 1000) + Math.floor(CODE_TTL_MS / 1000);
    if (typeof store.createMagicLink === 'function') {
      store.createMagicLink({ token, slackUserId, purpose: 'dashboard', expiresAt });
    } else {
      codes.set(slackUserId, { code: '', magicToken: token, createdAt: Date.now() });
    }
    // Always absolute. An empty configured URL used to produce a relative link
    // in a Slack DM, which Slack will not turn into a clickable URL that works.
    const origin =
      String(siteBaseUrl || '').replace(/\/+$/, '') ||
      String(process.env.ASTERIA_PUBLIC_URL || process.env.PUBLIC_URL || 'https://asteria.navaratne.uk').replace(
        /\/+$/,
        '',
      );
    return `${origin}/auth/magic?token=${encodeURIComponent(token)}`;
  }

  /**
   * Redeem a magic link. Single use and time limited, and it answers with the
   * member id it was issued for rather than a boolean, because that is what the
   * caller needs to build the session.
   */
  function consumeMagicLink(token) {
    const wanted = String(token || '');
    if (!wanted) {
      return { ok: false, error: 'That link is not valid.' };
    }
    if (typeof store.consumeMagicLink === 'function') {
      const row = store.consumeMagicLink(wanted);
      if (!row) {
        return { ok: false, error: 'That link is not valid, expired, or has already been used.' };
      }
      return { ok: true, slackUserId: row.slackUserId };
    }
    for (const [slackUserId, pending] of codes) {
      if (pending.magicToken !== wanted) {
        continue;
      }
      codes.delete(slackUserId);
      if (Date.now() - pending.createdAt > CODE_TTL_MS) {
        return { ok: false, error: 'That link has expired. Ask the bot for a new one.' };
      }
      return { ok: true, slackUserId };
    }
    return { ok: false, error: 'That link is not valid or has already been used.' };
  }

  /** Creates the session row and returns the cookie value to hand back. */
  function completeLogin({
    slackUserId,
    displayName = '',
    permissions,
    hackclubId = '',
    email = '',
    slackUsername = '',
  }) {
    if (typeof store.isDashboardUserBlocked === 'function' && store.isDashboardUserBlocked(slackUserId)) {
      throw new UserFacingError('That account cannot sign in to Asteria right now.', 403);
    }
    const token = randomToken();
    store.createDashboardSession({ token, slackUserId, role: permissions?.role || 'user' });
    store.upsertDashboardUser({ slackUserId, displayName, hackclubId, email, slackUsername });
    return token;
  }

  function sessionFromToken(token) {
    const session = store.getDashboardSession(token);
    if (!session) {
      return null;
    }
    const created = Date.parse(String(session.created_at || '').replace(' ', 'T') + 'Z');
    if (Number.isFinite(created) && Date.now() - created > SESSION_MAX_AGE_MS) {
      store.deleteDashboardSession(token);
      return null;
    }
    if (typeof store.isDashboardUserBlocked === 'function' && store.isDashboardUserBlocked(session.slack_user_id)) {
      store.deleteDashboardSession(token);
      return null;
    }
    store.touchDashboardSession(token);
    return session;
  }

  return {
    oauthConfigured,
    hackclubAuthConfigured,
    publicUrl,
    hackclubAuthorizeUrl,
    exchangeHackclubCode,
    verifyIdToken,
    startDmVerification,
    verifyDmCode,
    issueMagicLink,
    consumeMagicLink,
    completeLogin,
    sessionFromToken,
    randomState: () => randomToken(16),
    randomToken,
    pendingCodeCount: () => codes.size,
    logger,
  };
}
