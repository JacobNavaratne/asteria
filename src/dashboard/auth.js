import crypto from 'node:crypto';

// How long a sign in link the bot DMs stays usable.
const LINK_TTL_MS = 10 * 60 * 1000;
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const MEMBER_ID = /^[UW][A-Z0-9]{7,}$/;

// Anything the visitor can act on. The status code travels with the error so
// the route can answer 400 with the sentence instead of 500 with a shrug.
class UserFacingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'UserFacingError';
    this.status = status;
  }
}

/**
 * Two ways in: Sign in with Hack Club (or Sign in with Slack when configured),
 * and a one-time link the bot DMs to whoever asked it for one.
 *
 * The old member-id / DM code sign-in is gone. No page ever offered it, the
 * endpoint let anybody make the bot message any member, and a request with no
 * code could sign in as someone who had just asked for a link.
 */
export function createDashboardAuth({
  client,
  store,
  logger = console,
  hackclubClientId = process.env.HACKCLUB_AUTH_CLIENT_ID || '',
  hackclubClientSecret = process.env.HACKCLUB_AUTH_CLIENT_SECRET || '',
  hackclubBaseUrl = process.env.HACKCLUB_AUTH_BASE_URL || 'https://auth.hackclub.com',
  slackClientId = process.env.SLACK_CLIENT_ID || '',
  slackClientSecret = process.env.SLACK_CLIENT_SECRET || '',
  fetchImpl = null,
}) {
  const baseUrl = String(hackclubBaseUrl || 'https://auth.hackclub.com').replace(/\/+$/, '');
  const doFetch = (url, init) => (fetchImpl || globalThis.fetch)(url, init);
  const hackclubAuthConfigured = Boolean(hackclubClientId && hackclubClientSecret);
  const slackAuthConfigured = Boolean(slackClientId && slackClientSecret);
  const oauthConfigured = hackclubAuthConfigured || slackAuthConfigured;
  const fallbackLinks = new Map();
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

  /**
   * Slack "Sign in with Slack" (OIDC user token). Needs the app's client id and
   * secret plus the redirect url registered on the app.
   */
  function slackAuthorizeUrl(req, state, nonce) {
    const redirectUri = `${publicUrl(req)}/auth/slack/callback`;
    const params = new URLSearchParams({
      client_id: slackClientId,
      scope: 'openid profile',
      // Slack rejects the authorize request outright without this ("response_type
      // must be \"code\""), and the openid scope additionally forces a nonce that
      // has to come back in the id_token.
      response_type: 'code',
      redirect_uri: redirectUri,
      state,
    });
    if (nonce) {
      params.set('nonce', nonce);
    }
    return `https://slack.com/openid/connect/authorize?${params}`;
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
    if (expectedNonce && !claims.nonce) {
      throw new Error('Hack Club Auth id_token nonce did not match the authorize request');
    }
    if (expectedNonce && claims.nonce !== expectedNonce) {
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
    const claims = await verifyIdToken(body.id_token, { expectedNonce });
    const slackUserId = String(claims.slack_id || '').trim();
    if (!MEMBER_ID.test(slackUserId)) {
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

  function idTokenClaims(idToken) {
    const segment = String(idToken || '').split('.')[1];
    if (!segment) {
      return null;
    }
    try {
      return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
  }

  async function exchangeSlackCode(req, code, expectedNonce, expectedTeamId = '') {
    // Uses the same base as the authorize request, byte for byte. PUBLIC_URL is
    // canonical and always https, which is what Slack has registered.
    const redirectUri = `${publicUrl(req)}/auth/slack/callback`;
    // Slack's token endpoint wants a form encoded body with an explicit grant type.
    // Sending JSON without it came back as `invalid_code` on a code that was fine.
    const response = await doFetch('https://slack.com/api/openid.connect.token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: slackClientId,
        client_secret: slackClientSecret,
        code,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.json().catch(() => ({}));
    if (!body.access_token) {
      throw new Error(body.error || 'openid.connect.token failed');
    }
    const claims = idTokenClaims(body.id_token);
    // All three are required, not "checked when present". A token that is
    // missing one of them is not a token this sign in asked for.
    if (!claims || !expectedNonce || claims.nonce !== expectedNonce) {
      throw new Error('id_token nonce did not match the authorize request');
    }
    if (claims.aud !== slackClientId) {
      throw new Error('id_token audience did not match this app');
    }
    // "Sign in with Slack" works for any workspace the app can be reached from.
    // Member ids are only meaningful in ours, so an id from another workspace
    // must not become a session here.
    const teamId = String(claims['https://slack.com/team_id'] || '');
    if (!expectedTeamId || !teamId || teamId !== expectedTeamId) {
      throw new Error('id_token came from a different Slack workspace');
    }
    const sub = claims.sub || '';
    if (!MEMBER_ID.test(String(sub))) {
      throw new Error('id_token did not carry a Slack member id');
    }
    // The name rides along in the id_token under the `profile` scope. This used
    // to ask users.info for it, which the token has no scope for: one wasted
    // round trip to Slack on every sign in, for an answer that was always no.
    return { id: sub, profile: { display_name: String(claims.name || claims.given_name || '') } };
  }

  /**
   * A one-time sign-in link the bot DMs.
   *
   * Opening the link proves that the person clicking it could read the bot's
   * DM, and it lands straight on a signed in session, so there is nothing to
   * copy and no form to fill in.
   */
  function issueMagicLink(slackUserId, siteBaseUrl = '') {
    if (!MEMBER_ID.test(String(slackUserId || ''))) {
      throw new UserFacingError('That does not look like a Slack member ID.');
    }
    if (typeof store.isDashboardUserBlocked === 'function' && store.isDashboardUserBlocked(slackUserId)) {
      throw new UserFacingError('That account cannot sign in to Asteria right now.', 403);
    }
    const token = randomToken(24);
    const expiresAt = Math.floor(Date.now() / 1000) + Math.floor(LINK_TTL_MS / 1000);
    if (typeof store.createMagicLink === 'function') {
      store.createMagicLink({ token, slackUserId, purpose: 'dashboard', expiresAt });
    } else {
      for (const [existing, pending] of fallbackLinks) {
        if (pending.slackUserId === slackUserId) fallbackLinks.delete(existing);
      }
      fallbackLinks.set(token, { slackUserId, createdAt: Date.now() });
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
    const pending = fallbackLinks.get(wanted);
    if (!pending) {
      return { ok: false, error: 'That link is not valid or has already been used.' };
    }
    fallbackLinks.delete(wanted);
    if (Date.now() - pending.createdAt > LINK_TTL_MS) {
      return { ok: false, error: 'That link has expired. Ask the bot for a new one.' };
    }
    return { ok: true, slackUserId: pending.slackUserId };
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
    const created = Date.parse(`${String(session.created_at || '').replace(' ', 'T')}Z`);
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
    slackAuthConfigured,
    publicUrl,
    hackclubAuthorizeUrl,
    exchangeHackclubCode,
    verifyIdToken,
    slackAuthorizeUrl,
    exchangeSlackCode,
    issueMagicLink,
    consumeMagicLink,
    completeLogin,
    sessionFromToken,
    randomState: () => randomToken(16),
    randomToken,
    logger,
  };
}
