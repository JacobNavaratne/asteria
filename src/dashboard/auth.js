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
 * Two ways in, and only two: "Sign in with Slack", and a one-time link the bot
 * DMs to whoever asked it for one.
 *
 * There used to be a third, where a visitor typed a member id and the bot DMd
 * them a six digit code. No page ever offered it, the endpoint behind it let
 * anybody make the bot message any member, and a flaw in it let a request with
 * no code at all sign in as someone who had just asked for a link. It is gone.
 */
export function createDashboardAuth({ store, logger = console, slackClientId = '', slackClientSecret = '' }) {
  const oauthConfigured = Boolean(slackClientId && slackClientSecret);
  // Keyed by the token, which is the secret. The member id is only the value.
  const magicLinks = new Map();

  function pruneExpired(now = Date.now()) {
    for (const [token, pending] of magicLinks) {
      if (now - pending.createdAt > LINK_TTL_MS) {
        magicLinks.delete(token);
      }
    }
  }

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
  /** Claims out of a JWT we got straight from Slack over TLS. No signature re-check here. */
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
    const response = await fetch('https://slack.com/api/openid.connect.token', {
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
    // Both sides have to be known. If the bot could not say which workspace it
    // is in, or the token does not say where it came from, there is nothing to
    // compare and the answer is no. The DM sign in link still works.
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
  function issueMagicLink(slackUserId, baseUrl) {
    if (!MEMBER_ID.test(String(slackUserId || ''))) {
      throw new UserFacingError('That does not look like a Slack member ID.');
    }
    const now = Date.now();
    pruneExpired(now);
    // One live link per person: asking again retires the link sent before.
    for (const [existing, pending] of magicLinks) {
      if (pending.slackUserId === slackUserId) {
        magicLinks.delete(existing);
      }
    }
    const token = randomToken(24);
    magicLinks.set(token, { slackUserId, createdAt: now });
    return `${String(baseUrl || '').replace(/\/+$/, '')}/auth/magic?token=${encodeURIComponent(token)}`;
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
    const pending = magicLinks.get(wanted);
    if (!pending) {
      return { ok: false, error: 'That link is not valid or has already been used.' };
    }
    magicLinks.delete(wanted);
    if (Date.now() - pending.createdAt > LINK_TTL_MS) {
      return { ok: false, error: 'That link has expired. Ask the bot for a new one.' };
    }
    return { ok: true, slackUserId: pending.slackUserId };
  }

  /** Creates the session row and returns the cookie value to hand back. */
  function completeLogin({ slackUserId, displayName, permissions }) {
    const token = randomToken();
    store.createDashboardSession({ token, slackUserId, role: permissions.role });
    store.upsertDashboardUser({ slackUserId, displayName });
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
    store.touchDashboardSession(token);
    return session;
  }

  return {
    oauthConfigured,
    publicUrl,
    slackAuthorizeUrl,
    exchangeSlackCode,
    issueMagicLink,
    consumeMagicLink,
    completeLogin,
    sessionFromToken,
    randomState: () => randomToken(16),
    randomToken,
    pendingLinkCount: () => magicLinks.size,
    logger,
  };
}
