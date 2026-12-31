/**
 * Optional HTTP server exposing POST /webhooks/todoist for Todoist webhooks.
 * @typedef {import('./types.js').SyncServiceDeps} SyncServiceDeps
 * @typedef {import('./types.js').SyncSettings} SyncSettings
 */
import crypto from 'node:crypto';
import http from 'node:http';

// A Todoist event is a few kilobytes. Anything past this is not one, and the
// body is buffered before the signature can be checked, so it has to be capped.
const MAX_BODY_BYTES = 1024 * 1024;

/**
 * Constant-time HMAC comparison for the Todoist signature header.
 * @param {string} rawBody
 * @param {string} secret
 * @param {string} expectedSignature base64 signature from the X-Todoist-Hmac-SHA256 header
 * @returns {boolean}
 */
function verifySignature(rawBody, secret, expectedSignature) {
  if (!expectedSignature || !secret) {
    return false;
  }
  const hmac = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('base64');
  const expected = Buffer.from(expectedSignature, 'base64');
  const actual = Buffer.from(hmac, 'base64');
  if (expected.length !== actual.length) {
    return false;
  }
  return crypto.timingSafeEqual(expected, actual);
}

export { verifySignature };

/**
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<string>}
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
    // A client that hangs up mid-body fires 'aborted' / 'close' without 'end'.
    req.on('close', () => {
      if (!req.complete) {
        reject(new Error('Request closed before the body arrived'));
      }
    });
  });
}

/**
 * @param {SyncServiceDeps & { sync: { handleTodoistEvent: (event: object, settings: SyncSettings) => Promise<void> }, getSettings: () => SyncSettings, port?: number }} deps
 */
export function createWebhookServer({ sync, getSettings, logger, port = 8792 }) {
  let server = null;

  function send(res, status, contentType, body) {
    if (res.headersSent || res.writableEnded) {
      return;
    }
    res.writeHead(status, { 'Content-Type': contentType });
    res.end(body);
  }

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   */
  async function handleRequest(req, res) {
    if (req.method === 'GET' && (req.url === '/health' || req.url === '/')) {
      send(res, 200, 'application/json', JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/webhooks/todoist') {
      await handleTodoistWebhook(req, res);
      return;
    }

    send(res, 404, 'text/plain', 'Not found');
  }

  /**
   * Answers one Todoist delivery. Exposed so the dashboard can serve the same
   * route on the public port, which is the URL the Sync tab tells people to
   * give Todoist.
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   */
  async function handleTodoistWebhook(req, res) {
    const settings = getSettings();
    const secret = settings.webhook_secret;
    if (!secret) {
      send(res, 401, 'text/plain', 'Webhook secret not configured');
      return;
    }

    let rawBody;
    try {
      rawBody = await readBody(req);
    } catch (error) {
      // A dropped or oversized upload is the sender's problem. It used to
      // surface as an unhandled rejection, which ends the whole process.
      send(res, error?.status === 413 ? 413 : 400, 'text/plain', 'Bad request');
      return;
    }
    const expectedSignature = req.headers['x-todoist-hmac-sha256'];
    if (!verifySignature(rawBody, secret, String(expectedSignature ?? ''))) {
      logger?.warn('Todoist webhook signature verification failed');
      send(res, 401, 'text/plain', 'Invalid signature');
      return;
    }

    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      send(res, 400, 'text/plain', 'Invalid JSON body');
      return;
    }

    send(res, 200, 'application/json', JSON.stringify({ ok: true }));

    logger?.info?.(`Todoist webhook received: ${event?.event_name ?? 'unknown'} (${event?.event_data?.id ?? 'no id'})`);
    if (!settings.enabled || !event || typeof event !== 'object') {
      return;
    }
    try {
      await sync.handleTodoistEvent(event, settings);
    } catch (error) {
      logger?.error?.('Todoist webhook handler failed', error);
    }
  }

  return {
    handleTodoistWebhook,

    start() {
      if (server) {
        return server;
      }
      server = http.createServer((req, res) => {
        handleRequest(req, res).catch((error) => {
          logger?.error?.('Todoist webhook request failed', error);
          send(res, 500, 'text/plain', 'Internal error');
        });
      });
      // The same route is served on the dashboard port, so a taken port here is
      // a warning rather than a reason to take the bot down.
      server.on('error', (error) => {
        logger?.warn?.(
          `Todoist webhook server could not listen on port ${port} (${error?.code || error?.message || error}). The dashboard port still answers /webhooks/todoist.`,
        );
        server = null;
      });
      server.listen(port, '0.0.0.0', () => {
        logger?.info?.(`Todoist webhook server listening on 0.0.0.0:${port}`);
      });
      return server;
    },

    stop() {
      if (server) {
        server.close();
        server.closeAllConnections?.();
        server = null;
      }
    },
  };
}
