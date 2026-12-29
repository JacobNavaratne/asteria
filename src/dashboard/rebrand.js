import { ORBIT_FAVICON, ORBIT_MARK_SVG } from './theme.js';
import { BASE, CREDIT_LINE, FONT_FACES, THEME_BOOT, TOKENS } from './ui.js';

const SITE = (process.env.ASTERIA_SITE_URL || process.env.ORBIT_SITE_URL || 'https://asteria.navaratne.uk').replace(
  /\/+$/,
  '',
);
const MAIN_HOST = (() => {
  try {
    return new URL(SITE).hostname.toLowerCase();
  } catch {
    return 'asteria.navaratne.uk';
  }
})();

/**
 * Hosts that used to be the product and now only carry the move notice.
 * Kept in env-shaped form so a future move does not need a code change, and
 * defaulted to the name this bot actually answered on.
 */
function legacyHosts() {
  return (
    process.env.ASTERIA_LEGACY_HOSTS ||
    process.env.ORBIT_LEGACY_HOSTS ||
    'orbit.navaratne.uk,orbit.jacobn.xyz,asteria.jacobn.xyz'
  )
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter((host) => host && host !== MAIN_HOST);
}

export function mainSiteUrl() {
  return SITE;
}

export function legacyRedirectTarget({ path = '/', search = '' } = {}) {
  const safePath = String(path || '/').startsWith('/') && !String(path).startsWith('//') ? String(path) : '/';
  const safeSearch = String(search || '').startsWith('?') ? String(search) : '';
  return `${SITE}${safePath}${safeSearch}`;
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
  const host = SITE.replace(/^https?:\/\//, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>This site isn't here anymore · Asteria</title>
<meta name="robots" content="noindex,follow">
<meta name="color-scheme" content="dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}
body{min-height:100vh;display:grid;place-items:center;padding:20px;background-image:radial-gradient(circle at 12% 8%,rgba(250,189,47,.12),transparent 42%),radial-gradient(circle at 88% 92%,rgba(254,128,25,.1),transparent 42%);background-attachment:fixed}
main{width:100%;max-width:720px;background:var(--surface);border:1px solid var(--border-default);border-radius:28px;
  box-shadow:var(--shadow-glass);padding:clamp(24px,5vw,46px);position:relative;overflow:hidden}
main::after{content:'';position:absolute;width:220px;height:220px;right:-70px;top:-70px;border-radius:50%;background:rgba(250,189,47,.08);pointer-events:none}
.hero{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px;align-items:center}
.brand{display:inline-flex;align-items:center;gap:8px;font-family:var(--font-heading);font-size:22px;color:var(--text-default);margin-bottom:18px}
.brand img{width:28px;height:28px;object-fit:contain}
.kicker{margin:0 0 8px;font-family:var(--font-mono);font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:var(--accent);font-weight:600}
h1{margin:0 0 14px;font-family:var(--font-heading);font-size:clamp(42px,8vw,72px);line-height:.92;letter-spacing:-.01em;font-weight:400}
h1 span{color:var(--accent)}
main p{margin:0 0 12px;color:var(--ink-2);font-size:17px;line-height:1.5}
main p.small{margin:16px 0 0;font-size:13px;color:var(--muted)}
.art{width:132px;height:132px;object-fit:contain;transform:rotate(6deg);filter:drop-shadow(0 10px 0 rgba(0,0,0,.28))}
@media (max-width:560px){.hero{grid-template-columns:1fr}.art{width:96px;height:96px}}
.actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:20px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;font-family:var(--font-sans);font-size:15px;
  font-weight:600;color:var(--on-accent);background:var(--accent);border:0;border-radius:999px;
  padding:0 22px;text-decoration:none;box-shadow:0 2px 0 rgba(0,0,0,.25)}
.btn:hover{background:var(--accent-hover);color:var(--on-accent)}
.btn:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.host{font-family:var(--font-mono);font-size:14px;color:var(--text-default)}
.credit{display:block;margin-top:26px;padding-top:16px;border-top:1px solid var(--border-default);font-size:13px;color:var(--muted)}
.credit a{color:inherit}
</style>
</head>
<body>
<main>
  <div class="brand"><span class="brand-mark" style="display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--accent-soft);color:var(--accent)">${ORBIT_MARK_SVG}</span>asteria</div>
  <div class="hero">
    <div>
      <p class="kicker">we moved</p>
      <h1>This site isn't <span>here</span> anymore.</h1>
      <p>Asteria has moved to <span class="host">${escapeAttr(host)}</span>. Same bot, same points, same sign in, new home.</p>
      <p>The button below takes you to the same page on the new site.</p>
    </div>
    <img class="art" src="/assets/asteria-avatar.png" alt="">
  </div>
  <div class="actions">
    <a class="btn" href="${escapeAttr(target)}">Take me to Asteria</a>
  </div>
  <p class="small">Taking you to <span class="host">${escapeAttr(host)}</span> in <span id="count">10</span> seconds.</p>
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
