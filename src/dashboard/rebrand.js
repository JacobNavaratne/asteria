import { ORBIT_FAVICON, ORBIT_MARK_SVG } from './theme.js';
import { BASE, CREDIT_LINE, FONT_FACES, THEME_BOOT, TOKENS } from './ui.js';

const SITE = (process.env.ORBIT_SITE_URL || 'https://orbit.navaratne.uk').replace(/\/+$/, '');

/**
 * Hosts that used to be the product and now only carry the move notice.
 * Kept in env-shaped form so a future move does not need a code change, and
 * defaulted to the name this bot actually answered on.
 */
function legacyHosts() {
  return (process.env.ORBIT_LEGACY_HOSTS || 'asteria.navaratne.uk')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

export function isLegacyHost(hostHeader) {
  const host = String(hostHeader || '')
    .split(':')[0]
    .trim()
    .toLowerCase();
  return Boolean(host) && legacyHosts().includes(host);
}

/**
 * The one page served on the old host.
 *
 * It keeps the path, so a saved huddle link or an App Home link still lands on
 * the same page after the move. Nothing needs JavaScript to get there, and the
 * redirect is slow enough to read the sentence but happens even if the button is
 * ignored.
 */
export function renderRebrandPage({ path = '/', search = '' } = {}) {
  const safePath = String(path || '/').startsWith('/') && !String(path).startsWith('//') ? String(path) : '/';
  const safeSearch = String(search || '').startsWith('?') ? String(search) : '';
  const target = `${SITE}${safePath === '/' ? '/' : safePath}${safeSearch}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>This site isn't here anymore · Jacob's Orbit</title>
<meta name="robots" content="noindex,follow">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}
body{min-height:100vh;display:grid;place-items:center;padding:24px}
main{width:100%;max-width:540px;background:var(--panel);border:1px solid var(--line);border-radius:16px;
  box-shadow:0 1px 2px rgba(0,0,0,.04);padding:30px 30px 24px}
.mark{display:grid;place-items:center;width:46px;height:46px;border-radius:12px;
  color:var(--accent);background:var(--sunken);border:1px solid var(--line);margin-bottom:18px}
.kicker{margin:0 0 8px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--accent);font-weight:600}
h1{margin:0 0 10px;font-family:var(--font-heading);font-size:34px;line-height:1.1;letter-spacing:-.03em;font-weight:600}
h1 span{color:var(--accent)}
main p{margin:0 0 10px;color:var(--ink-2);font-size:17px}
main p.small{margin:18px 0 0;font-size:13.5px;color:var(--muted)}
.btn{display:inline-flex;align-items:center;gap:8px;margin-top:14px;font-family:var(--font-body);font-size:16px;
  font-weight:600;color:var(--on-accent);background:var(--accent);border:0;border-radius:8px;
  padding:10px 16px;text-decoration:none}
.btn:hover{background:var(--accent-hover)}
.btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.host{font-family:var(--font-mono);font-size:13px;color:var(--muted)}
.credit{display:block;margin-top:22px;padding-top:14px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
.credit a{color:inherit}
</style>
</head>
<body>
<main>
  <div class="mark">${ORBIT_MARK_SVG}</div>
  <p class="kicker">jacob's orbit</p>
  <h1>This site isn't here anymore.</h1>
  <p>Jacob's Orbit has moved to <span class="host">${escapeAttr(SITE.replace(/^https?:\/\//, ''))}</span>. Same bot, same points, same sign in, new home.</p>
  <p>The button below takes you to the same page on the new site.</p>
  <a class="btn" href="${escapeAttr(target)}">Take me to Orbit</a>
  <p class="small">Taking you to <span class="host">${escapeAttr(SITE.replace(/^https?:\/\//, ''))}</span> in <span id="count">10</span> seconds.</p>
  <span class="credit">${CREDIT_LINE}</span>
</main>
<script>
(function () {
  var target = ${jsonScript(target)};
  var el = document.getElementById('count');
  var left = 10;
  setInterval(function () {
    left -= 1;
    if (el) el.textContent = String(Math.max(0, left));
    if (left <= 0) window.location.replace(target);
  }, 1000);
})();
</script>
</body>
</html>`;
}

function jsonScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
