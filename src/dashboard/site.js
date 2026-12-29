import { ORBIT_FAVICON, ORBIT_MARK_SVG } from './theme.js';
import {
  BASE,
  CREDIT_LINE,
  CREDIT_LINKS,
  FONT_FACES,
  ICON_ARROW,
  ICON_CHECK,
  ICON_COPY,
  ORBIT_THEMES,
  SHELL_STYLES,
  THEME_BOOT,
  TOKENS,
} from './ui.js';

/**
 * Orbit's website: the public landing, the public leaderboard and the
 * signed-in app.
 *
 * The visual language lives in ui.js and is modelled on hugs.gideon.zip:
 * Crimson Pro + Platypi, paper noise, neutral greys, one rose accent and the
 * tall right-hand tab rail. The client script and endpoint contracts are the
 * same ones the bot and tracker maintain; this is a re-presentation.
 */

const PUBLIC_STYLES = `
.public-body{font-size:16px;line-height:1.5;font-weight:450;background:var(--bg-app);color:var(--text-default);font-variation-settings:'ROND' 50;overflow-x:hidden}
.public-shell{display:flex;min-height:100vh}
.public-main{flex:1;min-width:0;padding:2rem}
.public-main>*{max-width:46rem;min-width:0}
.public-side{display:none}
.tabs{display:flex;gap:1.5rem}
.tab{text-decoration:none;color:var(--muted);font-weight:500;white-space:nowrap;transition:color 180ms ease}
.tab:hover{color:var(--text-default)}
.tab.active{color:var(--accent);font-weight:650}
.tabs-mobile{margin-bottom:1.75rem;padding-bottom:.65rem;border-bottom:1px solid var(--line);flex-wrap:wrap;font-size:1.4rem;line-height:1.2;letter-spacing:-.02em;gap:.15rem 1.15rem}
.tabs-mobile .tab{display:inline-flex;align-items:center;min-height:2.75rem;padding:.35rem .1rem;position:relative;z-index:1}
.public-foot{display:flex;flex-wrap:wrap;gap:.75rem 1.5rem;margin-top:2rem;font-size:1.1rem;color:var(--muted)}
.public-foot a{color:var(--text-muted);text-decoration:none}
.public-foot a:hover{color:var(--text-default);text-decoration:underline;text-underline-offset:2px}
@media (min-width:1024px){
  .public-main{padding:3rem}
  .tabs-mobile,.foot-mobile{display:none}
  .public-side{display:flex;flex-direction:column;width:17rem;flex:none;margin:3rem 3rem 3rem 0;padding-left:1.5rem;border-left:1px solid var(--line)}
  .tabs-side{flex-direction:column;gap:.75rem;flex:1}
  .tabs-side .tab{font-size:1.875rem;letter-spacing:-.02em;line-height:1.2;position:relative}
  .tabs-side .tab.active::before{content:'';position:absolute;left:-1.56rem;top:.3rem;width:3px;height:1.5rem;border-radius:1px;background:var(--accent)}
  .public-side .public-foot{flex-direction:column;gap:.5rem;margin-top:1.5rem;font-size:1.25rem}
}
.emoji{width:64px;height:64px;object-fit:contain;transform:rotate(6deg);animation:bob 1.4s ease-in-out infinite alternate}
@keyframes bob{to{transform:rotate(6deg) translateY(-4px)}}
@media (prefers-reduced-motion:reduce){.emoji{animation:none}}
.home h1{margin:.5rem 0 0;font-size:clamp(2.5rem,6vw,3rem);line-height:1.05;font-weight:600;letter-spacing:-.025em}
.home .subtitle{margin:1rem 0 0;font-size:1.5rem;color:var(--muted);line-height:1.35}
.home .subtitle em{font-style:normal;color:var(--accent)}
.notice{margin:0 0 1.25rem;padding:.75rem .9rem;border:1px solid var(--line);border-radius:.5rem;background:var(--panel);color:var(--text-default);font-size:.95rem}
.commands{margin-top:2rem;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr;column-gap:1rem}
@media (min-width:1100px){.commands{grid-template-columns:1fr 1fr}}
.command{padding:1rem 0 1.25rem;border-bottom:1px solid var(--line)}
.command-label{margin:0;font-size:1.25rem;font-weight:600}
.codebox{display:inline-flex;align-items:center;gap:.5rem;height:2.5rem;margin-top:.5rem;padding:0 .375rem 0 .75rem;border:1px solid var(--line);border-radius:.375rem;background:var(--panel);box-shadow:0 1px 2px rgb(0 0 0 / .04);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.95rem}
.codebox .accent{color:var(--accent)}
.copy-btn{display:grid;place-items:center;width:1.75rem;height:1.75rem;border:0;border-radius:4px;background:transparent;color:var(--muted);cursor:pointer}
.copy-btn:hover{background:var(--line);color:var(--text-default)}
.copy-btn.copied{color:var(--accent)}
.copy-btn.copy-failed{color:var(--muted);opacity:.6}
.copy-btn svg{width:15px;height:15px}
.link-line{margin:1.5rem 0 0;font-size:1.25rem;color:var(--muted);line-height:1.4}
.link-line a.inline{color:var(--accent);font-weight:600;text-decoration:none}
.link-line a.inline:hover{color:var(--accent-hover);text-decoration:underline;text-underline-offset:2px}
.public-board{margin-top:2.25rem;border-top:1px solid var(--line);padding-top:1.25rem}
.public-board h2{margin:0;font-size:1.3rem;font-weight:600;letter-spacing:-.015em}
.public-board .lede{margin:.35rem 0 0;color:var(--muted);font-size:1rem;line-height:1.5}
.rows{margin-top:1.25rem;border-top:1px solid var(--line)}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:1.5rem;padding:.8rem 0;border-bottom:1px solid var(--line);font-size:1.125rem}
.row .k{color:var(--muted);flex:0 0 auto}
.row .v{font-weight:600;text-align:right;font-variant-numeric:tabular-nums;min-width:0;overflow-wrap:anywhere;word-break:break-word}
.lb{margin-top:1.25rem;border-top:1px solid var(--line)}
.lb-row{display:grid;grid-template-columns:1.5rem 2.3rem minmax(0,1fr) auto;align-items:center;gap:.75rem;padding:.75rem 0;border-bottom:1px solid var(--line)}
.lb-rank{color:var(--muted);font-weight:600;font-variant-numeric:tabular-nums;font-size:.95rem}
.lb-rank.top{color:var(--accent)}
.lb-avatar-wrap{position:relative;width:2.3rem;height:2.3rem;display:grid;place-items:center;overflow:hidden;border-radius:50%;border:1px solid var(--line);background:var(--panel)}
.lb-initial{color:var(--muted);font-size:.85rem;font-weight:650}
.lb-avatar{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.lb-avatar.broken{display:none}
.lb-person{display:flex;flex-direction:column;min-width:0}
.lb-name{font-size:1.05rem;font-weight:600;overflow-wrap:anywhere}
.lb-sub{color:var(--muted);font-size:.9rem}
.lb-total{display:flex;flex-direction:column;align-items:flex-end;font-weight:650;font-variant-numeric:tabular-nums}
.lb-total-label{color:var(--muted);font-size:.78rem;font-weight:450}
.lb-empty{padding:.85rem 0;border-bottom:1px solid var(--line);color:var(--muted);font-size:1rem;font-style:italic}
.public-page h1{margin:.5rem 0 0;font-size:clamp(2.5rem,6vw,3rem);line-height:1.05;font-weight:600;letter-spacing:-.025em}
.public-page .lede{margin:1rem 0 0;color:var(--muted);font-size:1.25rem;line-height:1.4}
.public-channels{margin-top:1.75rem}
.public-channels h2{margin:0;font-size:1.2rem;font-weight:600}
@media (max-width:640px){
  .public-main{padding:1.25rem}
  .tabs-mobile{margin-bottom:1.25rem;padding-bottom:.5rem;font-size:1.25rem;gap:.1rem 1rem}
  .tabs-mobile .tab{min-height:2.6rem}
  .row{font-size:1rem;gap:1rem}
  .lb-row{grid-template-columns:1.25rem 2.1rem minmax(0,1fr) auto;gap:.6rem}
  .lb-avatar-wrap{width:2.1rem;height:2.1rem}
  .lb-name{font-size:1rem}
  .public-foot{font-size:1rem;gap:.5rem 1rem}
  .link-line{font-size:1.15rem}
}
`;

const PUBLIC_NAV = [
  ['home', 'Home', '/'],
  ['leaderboard', 'Leaderboard', '/leaderboard'],
];

function publicTabs(active, cls) {
  return PUBLIC_NAV.map(
    ([id, label, href]) =>
      `<a class="tab${id === active ? ' active' : ''}" href="${href}"${
        id === active ? ' aria-current="page"' : ''
      }>${label}</a>`,
  ).join('');
}

function publicFooter(signedIn) {
  return `
    ${signedIn ? '<a href="/dashboard">open dashboard</a>' : '<a href="/login">sign in with Slack</a>'}
    <a href="/leaderboard">leaderboard</a>
    <a href="/health">status</a>
    <a href="https://github.com/JacobNavaratne/asteria" target="_blank" rel="noopener">source</a>
    <a href="https://hugs.gideon.zip/" target="_blank" rel="noopener">design from hugs.gideon.zip</a>`;
}

const PUBLIC_SCRIPT = `
const $ = (id) => document.getElementById(id);
const num = new Intl.NumberFormat();
function esc(value){
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
}
function hours(seconds){
  const h = (Number(seconds) || 0) / 3600;
  if (h >= 100) return num.format(Math.round(h));
  if (h >= 10) return h.toFixed(0);
  if (h >= 1) return h.toFixed(1);
  return (Math.round(h * 10) / 10).toString();
}
async function loadPublic(){
  const board = $('public-board');
  if (!board) return;
  let data;
  try {
    const res = await fetch('/api/public', { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('request failed');
    data = await res.json();
  } catch (error) {
    const fallback = $('public-leaderboard');
    if (fallback) fallback.innerHTML = '<p class="lb-empty">Live numbers are unavailable right now. Try again in a moment.</p>';
    return;
  }
  const t = data.totals || {};
  const stats = $('public-stats');
  if (stats) {
    stats.innerHTML = [
      ['Huddles tracked', num.format(t.huddles || 0)],
      ['Hours in huddles', esc(hours(t.seconds))],
      ['People', num.format(t.people || 0)],
      ['Public channels', num.format(t.channels || 0)],
    ].map(function (row) {
      return '<div class="row"><span class="k">' + row[0] + '</span><span class="v">' + row[1] + '</span></div>';
    }).join('');
  }
  const rows = data.leaderboard || [];
  const list = $('public-leaderboard');
  if (list) {
    if (!rows.length) {
      list.innerHTML = '<p class="lb-empty">No points scored in public channels yet.</p>';
    } else {
      list.innerHTML = rows.map(function (row) {
        const initial = esc((row.name || '?').slice(0, 1).toUpperCase());
        const img = row.avatarUrl
          ? '<span class="lb-avatar-wrap"><span class="lb-initial">' + initial + '</span><img class="lb-avatar" src="' + esc(row.avatarUrl) + '" alt="" loading="lazy" onerror="this.classList.add(\\'broken\\')"></span>'
          : '<span class="lb-avatar-wrap"><span class="lb-initial">' + initial + '</span></span>';
        return '<div class="lb-row">' +
          '<span class="lb-rank' + (row.rank <= 3 ? ' top' : '') + '">' + num.format(row.rank) + '</span>' +
          img +
          '<span class="lb-person"><span class="lb-name">' + esc(row.name) + '</span></span>' +
          '<span class="lb-total">' + num.format(row.points) + '<span class="lb-total-label">points</span></span>' +
        '</div>';
      }).join('');
    }
  }
  const ch = $('public-channels');
  if (ch) {
    const channels = data.channels || [];
    ch.innerHTML = channels.length
      ? channels.map(function (c) {
          return '<div class="row"><span class="k">#' + esc(c.name) + '</span><span class="v">' +
            num.format(c.huddles || 0) + ' huddles · ' + esc(hours(c.seconds)) + 'h · ' + num.format(c.people || 0) + ' people</span></div>';
        }).join('')
      : '<div class="row"><span class="k">No public channels have huddles yet.</span><span class="v"></span></div>';
  }
}
document.addEventListener('click', function (event) {
  const btn = event.target.closest && event.target.closest('[data-copy]');
  if (!btn) return;
  const text = btn.getAttribute('data-copy') || '';
  const done = function(){ btn.classList.add('copied'); btn.innerHTML = ${JSON.stringify(ICON_CHECK)}; setTimeout(function(){ btn.classList.remove('copied'); btn.innerHTML = ${JSON.stringify(ICON_COPY)}; }, 1400); };
  const fallback = function(){
    const area = document.createElement('textarea');
    area.value = text; area.style.position = 'fixed'; area.style.opacity = '0'; document.body.appendChild(area); area.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    area.remove();
    if (ok) { done(); return; }
    btn.classList.add('copy-failed'); setTimeout(function(){ btn.classList.remove('copy-failed'); }, 1400);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
  else fallback();
});
loadPublic();
`;

/**
 * Sign in failures used to redirect here with ?error=slack and nothing read the
 * parameter, so a broken sign in looked like the button did nothing.
 */
export const LANDING_NOTICES = {
  slack: 'Slack did not finish the sign in. Try again, or DM Orbit for a sign in link.',
  'dm-link': 'Slack sign in is not set up on this copy of Orbit. DM the bot and it will send you a link.',
  expired: 'That sign in link has expired. Ask Orbit for a new one in Slack.',
};

export function renderLanding({ signedIn = false, notice = '' } = {}) {
  const noticeHtml = notice ? `<p class="notice" role="status">${escapeHtml(notice)}</p>` : '';
  const foot = publicFooter(signedIn);
  return `<!doctype html>
<html lang="en" data-view="landing">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>orbit, huddles scored and remembered</title>
<meta name="description" content="Orbit tracks huddles in Hack Club Slack, keeps the public leaderboard, and collects opt-in recaps. No audio and no scraping.">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}${PUBLIC_STYLES}</style>
</head>
<body class="public-body">
<div class="public-shell">
  <main class="public-main">
    <nav class="tabs tabs-mobile" aria-label="Site">${publicTabs('home', 'mobile')}</nav>
    <section class="home" id="view-home">
      ${noticeHtml}
      <img class="emoji" src="/assets/neocat-heart.png" alt="" width="64" height="64">
      <h1>orbit</h1>
      <p class="subtitle">Huddles in the Hack Club Slack, <em>scored</em> and remembered.</p>
      <div class="commands">
        <div class="command">
          <p class="command-label">see a huddle's stats</p>
          <div class="codebox"><span><span class="accent">@Orbit</span> stats</span>
            <button class="copy-btn" type="button" data-copy="@Orbit stats" aria-label="Copy @Orbit stats">${ICON_COPY}</button></div>
        </div>
        <div class="command">
          <p class="command-label">open your dashboard</p>
          <div class="codebox"><span>DM Orbit: <span class="accent">dashboard</span></span>
            <button class="copy-btn" type="button" data-copy="dashboard" aria-label="Copy dashboard">${ICON_COPY}</button></div>
        </div>
      </div>
      <p class="link-line">see who is leading the huddle board on <a class="inline" href="/leaderboard">the leaderboard ${ICON_ARROW}</a></p>
      <p class="link-line">${signedIn ? '<a class="inline" href="/dashboard">open your dashboard →</a>' : '<a class="inline" href="/login">Sign in with Slack →</a>'}</p>
      <section class="public-board" id="public-board" aria-live="polite">
        <h2>Live from the public channels</h2>
        <p class="lede">Every tracked channel counts toward the board. Private channel names and stats stay private, opted-out people are left off, and message content is never shown.</p>
        <div class="rows" id="public-stats"><div class="row"><span class="k">Loading…</span><span class="v"></span></div></div>
        <div class="lb" id="public-leaderboard"><p class="lb-empty">Loading the board…</p></div>
      </section>
      <div class="foot foot-mobile">${foot}</div>
    </section>
  </main>
  <aside class="public-side">
    <nav class="tabs tabs-side" aria-label="Site">${publicTabs('home', 'side')}</nav>
    <div class="public-foot">${foot}</div>
  </aside>
</div>
<script>${PUBLIC_SCRIPT}</script>
</body>
</html>`;
}

/** The public leaderboard page. Same data as the landing preview, full list. */
export function renderPublicLeaderboard({ signedIn = false, notice = '' } = {}) {
  const noticeHtml = notice ? `<p class="notice" role="status">${escapeHtml(notice)}</p>` : '';
  const foot = publicFooter(signedIn);
  return `<!doctype html>
<html lang="en" data-view="leaderboard">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>leaderboard · orbit</title>
<meta name="description" content="Public huddle leaderboard for Orbit. Public channels and opted-in members only.">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}${PUBLIC_STYLES}</style>
</head>
<body class="public-body">
<div class="public-shell">
  <main class="public-main">
    <nav class="tabs tabs-mobile" aria-label="Site">${publicTabs('leaderboard', 'mobile')}</nav>
    <section class="public-page" id="public-board" aria-live="polite">
      ${noticeHtml}
      <h1>leaderboard</h1>
      <p class="lede">Points from huddles in public channels. One point a minute for proven time, plus small bonuses for starting and ranking.</p>
      <div class="rows" id="public-stats"><div class="row"><span class="k">Loading…</span><span class="v"></span></div></div>
      <div class="lb" id="public-leaderboard"><p class="lb-empty">Loading the board…</p></div>
      <section class="public-channels"><h2>Public channels</h2><div class="rows" id="public-channels"></div></section>
    </section>
    <div class="foot foot-mobile">${foot}</div>
  </main>
  <aside class="public-side">
    <nav class="tabs tabs-side" aria-label="Site">${publicTabs('leaderboard', 'side')}</nav>
    <div class="public-foot">${foot}</div>
  </aside>
</div>
<script>${PUBLIC_SCRIPT}</script>
</body>
</html>`;
}

/**
 * A standalone page for the states that are not a view: 404, 403, 500.
 */
export function renderErrorPage({ title = 'Not found', heading, body = '', status = 404 } = {}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · Orbit</title>
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}
body{min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center}
.err-card{max-width:460px;display:grid;gap:10px;justify-items:center}
.code{font-family:var(--font-mono);font-size:12px;letter-spacing:.14em;color:var(--text-muted)}
.err-card h1{font-size:24px}
.err-card p{color:var(--text-muted);font-size:14px}
.err-card .mark{color:var(--accent);margin-bottom:2px}
.err-foot{margin-top:18px;font-size:12px;color:var(--text-faint)}
</style>
</head>
<body>
<main class="err-card">
  <span class="mark">${ORBIT_MARK_SVG}</span>
  <span class="code">${escapeHtml(String(status))}</span>
  <h1>${escapeHtml(heading || title)}</h1>
  ${body}
  <p><a href="/dashboard">Back to Orbit</a></p>
  <p class="err-foot">${CREDIT_LINE}</p>
</main>
</body>
</html>`;
}

const TITLES = {
  dashboard: 'Dashboard',
  settings: 'Settings',
  huddles: 'Huddles',
  channels: 'Channels',
  recaps: 'Recaps',
  'j-log': 'Daily update',
  users: 'Users',
  messages: 'Messages',
  opencode: 'OpenCode',
  admin: 'Admin',
  forbidden: 'No access',
};

const NAV_ICONS = {
  dashboard: '📊',
  wrapped: '🎬',
  huddles: '🎧',
  channels: '#️⃣',
  recaps: '📝',
  'j-log': '📣',
  opencode: '🪙',
  users: '👥',
  messages: '✉️',
  admin: '⚙️',
  settings: '🎨',
};

function navItems(view, { role, isAdminViewer }) {
  const owner = role === 'owner';
  const manager = role === 'manager' || owner;
  const admin = owner || isAdminViewer;
  const items = [
    ['dashboard', 'Dashboard', true],
    ['wrapped', 'Wrapped', true],
    ['huddles', 'Huddles', manager],
    ['channels', 'Channels', manager],
    ['recaps', 'Recaps', manager],
    ['j-log', 'Daily update', owner],
    ['opencode', 'OpenCode', admin],
    ['users', 'Users', admin],
    ['messages', 'Messages', admin],
    ['admin', 'Admin', admin],
    ['settings', 'Settings', true],
  ];
  return items
    .filter(([, , allowed]) => allowed)
    .map(
      ([id, label, allowed]) =>
        `<a class="nav-item${id === view ? ' on' : ''}" href="/${id === 'dashboard' ? 'dashboard' : id}"${
          id === view ? ' aria-current="page"' : ''
        }><span class="nav-icon">${NAV_ICONS[id] || '•'}</span><span>${label}</span></a>`,
    )
    .join('');
}

/** The signed-in application shell and pages. */
export function renderApp({
  signedIn = false,
  role = null,
  displayRole = null,
  displayName = '',
  theme = 'system',
  joinPrompt = null,
  isAdminViewer = false,
  view = 'dashboard',
} = {}) {
  const body = VIEWS[view] ? VIEWS[view]({ role, isAdminViewer }) : VIEWS.dashboard();
  const themeId = ORBIT_THEMES.some((entry) => entry.id === theme) ? theme : 'system';
  const themeAttr = themeId === 'system' ? '' : ` data-theme="${escapeAttr(themeId)}"`;
  const who = displayName || displayRole || role || 'member';
  const roleLabel = displayRole || role || 'member';
  const joinModal = joinPrompt
    ? `<div class="modal-backdrop" id="join-prompt" data-channel-id="${escapeAttr(joinPrompt.id)}" data-channel-name="${escapeAttr(joinPrompt.name)}" role="dialog" aria-modal="true" aria-labelledby="join-title">
  <div class="modal-card join-modal">
    <p class="kicker">welcome to orbit</p>
    <h2 id="join-title">Join #${escapeHtml(joinPrompt.name)} in Slack</h2>
    <p class="modal-body">Huddle alerts and the daily chatter happen there. One click and Orbit adds you to the channel.</p>
    <div class="modal-actions">
      <button class="btn" type="button" id="join-channel-btn">Join #${escapeHtml(joinPrompt.name)}</button>
    </div>
    <p class="join-error hidden" id="join-error" role="status"></p>
    <a class="join-open hidden" id="join-open" href="https://slack.com/app_redirect?channel=${encodeURIComponent(joinPrompt.id)}" target="_blank" rel="noopener">Open #${escapeHtml(joinPrompt.name)} in Slack</a>
    <button class="linkish small join-skip" type="button" id="join-skip">Not now</button>
  </div>
</div>`
    : '';
  return `<!doctype html>
<html lang="en" data-view="${escapeAttr(view)}"${themeAttr}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(TITLES[view] || 'Orbit')} · Orbit</title>
<meta name="robots" content="noindex,nofollow">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}${SHELL_STYLES}${APP_STYLES}</style>
</head>
<body class="admin-body">
<div class="admin-shell">
  <aside class="sidebar">
    <a class="brand" href="/dashboard"><img src="/assets/neocat-heart.png" alt="" class="brand-emoji"><span>Orbit</span></a>
    <div class="sidebar-label">Orbit</div>
    <nav class="side-nav" aria-label="Sections">${navItems(view, { role, isAdminViewer })}</nav>
    <div class="sidebar-foot">
      <div class="user-chip">
        <span class="avatar-dot">${ORBIT_MARK_SVG}</span>
        <div>
          <div class="user-name" id="who">${escapeHtml(who)}</div>
          <div class="user-role"><span class="dot" id="state-dot"></span><span id="state-text">live</span><span class="user-role-name">${escapeHtml(roleLabel)}</span></div>
        </div>
      </div>
      <form method="post" action="/logout"><button class="btn ghost tiny btn-block" type="submit">Sign out</button></form>
      <div class="admin-credit">${CREDIT_LINKS}</div>
    </div>
  </aside>
  <main class="admin-main">
    <div id="content" class="content"><div class="page">${body}</div></div>
  </main>
</div>
${joinModal}
<div class="sike hidden" id="sike" role="alert"><div><b>SIKE!</b><span>You get view, but not real.</span></div></div>
<script>${APP_SCRIPT}</script>
</body>
</html>`;
}

const APP_STYLES = `
.btn-block{width:100%}
.wrapped-callout{display:flex;align-items:center;gap:14px;margin:12px 0 0;padding:14px 16px;
  border-radius:var(--radius-card);background:var(--bg-surface);box-shadow:var(--shadow-card);
  border-left:3px solid var(--accent)}
.wrapped-callout:hover{text-decoration:none;color:var(--text-default)}
.wrapped-callout .mark{width:34px;height:34px;flex:none;color:var(--accent)}
.wrapped-callout h2{margin:0 0 2px;font-size:15px;letter-spacing:-.01em;font-weight:600}
.wrapped-callout p{margin:0;font-size:12.5px;color:var(--text-muted)}
.wrapped-callout .btn{margin-left:auto;flex:none}
.kv-list{display:grid;grid-template-columns:minmax(130px,.55fr) minmax(0,1fr);font-size:12.5px}
.kv-list>div{padding:8px 0;border-top:1px solid var(--border-default)}
.kv-list>div:nth-child(-n+2){border-top:0}
.kv-list .k{color:var(--text-muted)}
.kv-list .v{font-weight:550;word-break:break-word}
.panel-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.user-role-name{color:var(--text-muted)}
.user-role-name::before{content:'·';margin:0 4px;color:var(--text-faint)}
.theme-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.theme-opt{display:flex;flex-direction:column;align-items:stretch;gap:9px;padding:10px;border:1px solid var(--border-default);
  border-radius:12px;background:var(--bg-surface);color:var(--text-default);text-align:left;cursor:pointer;
  transition:border-color .12s ease,box-shadow .12s ease,transform .12s ease}
.theme-opt:hover{border-color:var(--border-strong);background:var(--bg-hover)}
.theme-opt:active{transform:scale(.985)}
.theme-opt:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.theme-opt[aria-checked='true']{border-color:var(--accent);box-shadow:0 0 0 2px color-mix(in oklab,var(--accent) 22%,transparent)}
.theme-swatch{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;height:58px;padding:8px;
  border-radius:8px;border:1px solid rgb(128 128 128 / .22);overflow:hidden}
.theme-swatch i{display:block;height:6px;border-radius:99px;background:currentColor;opacity:.35}
.theme-swatch i:first-child{width:58%;opacity:.8}
.theme-swatch i:nth-child(2){width:84%}
.theme-swatch.light{background:#ffffff;color:#e11d48;border-color:#e5e5e5}
.theme-swatch.dark{background:#0a0a0a;color:#fb7185;border-color:#262626}
.theme-swatch.system{background:linear-gradient(105deg,#ffffff 0 50%,#0a0a0a 50% 100%);color:#fb7185;border-color:#d4d4d4}
.theme-swatch.catboy{background:linear-gradient(135deg,#0b1222,#17223a 55%,#3a1631);color:#7dd3fc;border-color:#334a73}
.theme-meta{display:grid;gap:2px}
.theme-name{font-size:13px;font-weight:650}
.theme-desc{font-size:11.5px;color:var(--text-muted);line-height:1.35}
.modal-backdrop{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:18px;
  background:color-mix(in oklab,var(--bg-app) 72%,transparent);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px)}
.modal-card{width:100%;max-width:420px;background:var(--bg-surface);border-radius:var(--radius-panel);
  box-shadow:var(--shadow-glass);padding:22px;border:1px solid var(--border-default)}
.modal-card h2{font-size:20px;letter-spacing:-.018em;margin:2px 0 8px}
.modal-body{font-size:13.5px;color:var(--text-muted);line-height:1.5}
.modal-actions{display:flex;gap:8px;margin-top:16px}
.modal-actions .btn{flex:1 1 auto;min-height:40px}
.join-skip{margin-top:12px;font-size:12px;color:var(--text-muted)}
.join-skip:hover{color:var(--text-default)}
.join-error{margin-top:10px;font-size:12px;color:var(--crimson);line-height:1.45}
.join-open{display:inline-block;margin-top:10px;font-size:12.5px;font-weight:600;color:var(--accent)}
.activity-detail{font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);overflow-wrap:anywhere}
@media (max-width:900px){.theme-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:560px){
  .wrapped-callout{flex-wrap:wrap;padding:12px 14px}
  .wrapped-callout .btn{margin-left:0;width:100%;justify-content:center;min-height:44px}
  .modal-actions .btn{min-height:44px}
  .theme-opt{min-height:44px;padding:9px}
}
@media (max-width:700px){
  .kv-list{grid-template-columns:1fr}
  .kv-list>div{padding:6px 0;border-top:1px solid var(--border-default)}
  .kv-list>div:nth-child(-n+2){border-top:1px solid var(--border-default)}
  .kv-list>div:first-child{border-top:0}
  .panel-actions .btn{flex:1 1 auto}
  .users-search{width:100%}
}
`;

const VIEWS = {
  dashboard: ({ role } = {}) => {
    const manager = role === 'manager' || role === 'owner';
    return `  <div class="page-head">
    <div>
      <p class="kicker">dashboard</p>
      <h1>Overview</h1>
      <div class="desc">What Orbit has seen, what it scored, and which channels it watches.</div>
    </div>
    ${manager ? '<div class="actions"><a class="btn ghost" href="/huddles">All huddles</a></div>' : ''}
  </div>

  <section class="agree-wrap hidden" id="agreement" aria-live="polite"></section>

  <section class="kpis" aria-label="Summary">
    <div class="kpi"><div class="k">Huddles live</div><div class="v" id="k-active"><span class="skel" style="width:30px"></span></div><div class="h">right now</div></div>
    <div class="kpi"><div class="k">Ended, 24h</div><div class="v" id="k-24h"><span class="skel" style="width:30px"></span></div><div class="h">last day</div></div>
    <div class="kpi"><div class="k">People</div><div class="v" id="k-people"><span class="skel" style="width:30px"></span></div><div class="h">in tracked huddles</div></div>
    <div class="kpi"><div class="k">Points</div><div class="v" id="k-points"><span class="skel" style="width:46px"></span></div><div class="h">awarded</div></div>
    <div class="kpi"><div class="k">Channels</div><div class="v" id="k-channels"><span class="skel" style="width:30px"></span></div><div class="h">bot is in</div></div>
  </section>

  <a class="wrapped-callout" href="/wrapped">
    <span class="mark">${ORBIT_MARK_SVG}</span>
    <div>
      <h2>Your ${new Date().getFullYear()} Wrapped is ready</h2>
      <p>Every huddle, hour and person, as a story. Sound on.</p>
    </div>
    <span class="btn">Open Wrapped</span>
  </a>

  <div class="grid-2">
    <section class="section">
      <div class="section-head"><h2>Recent huddles</h2>${manager ? '<a class="linkish small" href="/huddles">View all</a>' : ''}</div>
      <div class="panel flush"><div class="table-wrap"><table>
        <thead><tr><th>When</th><th>Channel</th><th class="num">Length</th><th class="num">People</th><th class="num">Points</th><th></th></tr></thead>
        <tbody id="recent-body"><tr><td colspan="6" class="empty-cell"><span class="skel" style="width:180px"></span></td></tr></tbody>
      </table></div></div>
    </section>

    <aside class="section">
      <div class="section-head"><h2>Leaderboard</h2><span class="tag" id="board-scope">all channels</span></div>
      <div class="panel">
        <div id="optin-slot"></div>
        <ol class="lead" id="board"><li><span class="skel" style="width:100%"></span></li></ol>
        <div class="mine hidden" id="my-points"></div>
      </div>
    </aside>
  </div>

  <section class="section">
    <div class="section-head"><h2>Channels</h2><span class="tag" id="channels-tag">bot membership</span></div>
    <div class="panel flush"><div class="table-wrap"><table>
      <thead><tr><th>Channel</th><th>State</th><th class="num">Huddles</th><th class="num">People</th><th class="num">Managers</th><th></th></tr></thead>
      <tbody id="channels-body"><tr><td colspan="6" class="empty-cell"><span class="skel" style="width:200px"></span></td></tr></tbody>
    </table></div></div>
  </section>

  <footer class="foot">
    <span id="foot-updated">loading</span>
    <span id="foot-status">uptime, longest and average</span>
  </footer>`;
  },

  huddles: () => `  <div class="page-head">
    <div>
      <p class="kicker">huddles</p>
      <h1>Huddles</h1>
      <div class="desc">Most recent first. Every row opens the full attendance and points breakdown.</div>
    </div>
  </div>
  <div class="filters">
    <div class="field"><label for="f-channel">Channel</label>
      <select id="f-channel"><option value="">All channels</option></select></div>
    <div class="field"><label for="f-sort">Sort</label>
      <select id="f-sort"><option value="recent">Most recent</option><option value="longest">Longest</option><option value="points">Most points</option></select></div>
    <span class="muted small" id="huddle-count"></span>
  </div>
  <div class="panel flush"><div class="table-wrap"><table>
    <thead><tr><th>When</th><th>Channel</th><th class="num">Length</th><th class="num">People</th><th class="num">Points</th><th></th></tr></thead>
    <tbody id="huddle-body"><tr><td colspan="6" class="empty-cell"><span class="skel" style="width:200px"></span></td></tr></tbody>
  </table></div></div>`,

  channels: () => `  <div class="page-head">
    <div>
      <p class="kicker">channels</p>
      <h1>Channels</h1>
      <div class="desc">What Orbit does in each channel. Changes save as you toggle them.</div>
    </div>
    <div class="actions"><span class="saved" id="ch-saved">saved</span></div>
  </div>
  <div class="panel flush"><div class="table-wrap"><table>
    <thead><tr><th>Channel</th><th>Tracking</th><th>Replies</th><th>Managers only</th><th>Condensed</th><th>Paused</th><th>Managers</th></tr></thead>
    <tbody id="channels-config"><tr><td colspan="7" class="empty-cell"><span class="skel" style="width:220px"></span></td></tr></tbody>
  </table></div></div>
  <section class="section" id="available-section" style="margin-top:20px"></section>`,

  recaps: () => `  <div class="page-head">
    <div>
      <p class="kicker">recaps</p>
      <h1>Recaps</h1>
      <div class="desc">Share a channel page so people can submit their own moments. Submissions appear here for review.</div>
    </div>
  </div>
  <div class="panel flush"><div class="table-wrap"><table>
    <thead><tr><th>Channel</th><th class="num">Submissions</th><th>Page</th><th></th></tr></thead>
    <tbody id="recap-channels"><tr><td colspan="4" class="empty-cell"><span class="skel" style="width:200px"></span></td></tr></tbody>
  </table></div></div>
  <section class="section hidden" id="recap-view-section" style="margin-top:20px">
    <div class="section-head"><h2 id="recap-view-title">Submissions</h2></div>
    <div class="panel flush"><div class="table-wrap"><table>
      <thead><tr><th>When</th><th>Who</th><th>Moment</th><th>Links</th></tr></thead>
      <tbody id="recap-view"></tbody>
    </table></div></div>
  </section>`,

  users: () => `  <div class="page-head">
    <div>
      <p class="kicker">users</p>
      <h1>Users</h1>
      <div class="desc">Everyone with a way into Orbit, and what they can do.</div>
    </div>
    <div class="actions"><input class="input" id="users-search" type="search" placeholder="Search people" aria-label="Search people"></div>
  </div>
  <div class="kpis four">
    <div class="kpi"><div class="k">Owners</div><div class="v" id="u-owner">0</div></div>
    <div class="kpi"><div class="k">Managers</div><div class="v" id="u-manager">0</div></div>
    <div class="kpi"><div class="k">Members</div><div class="v" id="u-user">0</div></div>
    <div class="kpi"><div class="k">Total</div><div class="v" id="u-total">0</div></div>
  </div>
  <div class="panel flush"><div class="table-wrap"><table>
    <thead><tr><th>Person</th><th>Role</th><th>Last sign in</th><th>Leaderboard</th><th></th></tr></thead>
    <tbody id="users-body"><tr><td colspan="5" class="empty-cell"><span class="skel" style="width:200px"></span></td></tr></tbody>
  </table></div></div>`,

  messages: () => `  <div class="page-head">
    <div>
      <p class="kicker">messages</p>
      <h1>Messages</h1>
      <div class="desc">Send a DM as Orbit. Every message ends with <b>from @jacob</b>.</div>
    </div>
  </div>
  <div class="split">
    <div class="panel" style="padding:16px">
      <div class="field" style="margin-bottom:12px"><label for="m-user">To</label>
        <input class="input" id="m-user" list="m-people" placeholder="U0ABC123 or a name" autocomplete="off">
        <datalist id="m-people"></datalist>
        <span class="hint">Pick someone from Users or paste their Slack id.</span></div>
      <div class="field" style="margin-bottom:12px"><label for="m-text">Message</label>
        <textarea id="m-text" placeholder="Write the message..."></textarea></div>
      <div style="display:flex;gap:10px;align-items:center">
        <button class="btn" type="button" id="m-send">Send DM</button>
        <span class="saved" id="m-status"></span>
      </div>
    </div>
    <div class="panel" style="padding:16px">
      <p class="label" style="margin-bottom:8px">Preview</p>
      <p class="small muted" style="margin-bottom:10px">It arrives as a DM from Orbit.</p>
      <div style="border:1px solid var(--line);border-radius:8px;padding:12px;background:var(--bg-2)">
        <p class="small" id="m-preview" style="white-space:pre-wrap">Your message<br><br><span class="muted">from @jacob</span></p>
      </div>
    </div>
  </div>`,

  admin: () => `  <div class="page-head">
    <div>
      <p class="kicker">admin</p>
      <h1>Admin</h1>
      <div class="desc">What the integration can and cannot see.</div>
    </div>
    <div class="actions"><a class="btn" href="/admin/huddles">Huddle timelines</a></div>
  </div>
  <div class="section">
    <div class="section-head"><h2>Orchard runtime</h2><span class="tag" id="orchard-status">loading</span></div>
    <div class="kpis four">
      <div class="kpi"><div class="k">Memory</div><div class="v" id="orchard-memory">…</div><div class="h" id="orchard-memory-sub">of limit</div></div>
      <div class="kpi"><div class="k">CPU</div><div class="v" id="orchard-cpu">…</div><div class="h" id="orchard-cpu-sub">request</div></div>
      <div class="kpi"><div class="k">Postgres</div><div class="v" id="orchard-postgres">…</div><div class="h" id="orchard-postgres-sub">query</div></div>
      <div class="kpi"><div class="k">Uptime</div><div class="v" id="orchard-uptime">…</div><div class="h" id="orchard-node">process</div></div>
    </div>
    <div class="panel"><div class="kv-list" id="orchard-details"></div>
      <div class="panel-actions"><button class="btn ghost tiny" type="button" onclick="initAdmin()">Refresh stats</button></div>
    </div>
  </div>
  <div class="section"><div class="section-head"><h2>Slack permissions</h2></div>
    <div class="panel flush"><div class="table-wrap"><table>
      <thead><tr><th>Permission</th><th>Status</th><th>Detail</th></tr></thead>
      <tbody id="admin-permissions"></tbody></table></div></div></div>
  <div class="section"><div class="section-head"><h2>Huddles without a channel</h2></div>
    <div class="panel flush"><div class="table-wrap"><table>
      <thead><tr><th>Total</th><th>No channel</th><th>No thread</th><th>Active</th><th>Ended</th></tr></thead>
      <tbody id="admin-orphans"></tbody></table></div></div></div>
  <div class="section"><div class="section-head"><h2>Membership</h2></div>
    <div class="panel flush"><div class="table-wrap"><table>
      <thead><tr><th>Item</th><th>Value</th></tr></thead>
      <tbody id="admin-membership"></tbody></table></div></div></div>
  <div class="section"><div class="section-head"><h2>Maintenance</h2><span class="saved" id="maint-status"></span></div>
    <div class="panel">
      <p class="small muted">Owner actions. Save snapshot writes the current database to Orchard Postgres now. Clear caches makes Orbit ask Slack for channel info again.</p>
      <div class="panel-actions">
        <button class="btn tiny" type="button" data-maint="snapshot">Save snapshot now</button>
        <button class="btn ghost tiny" type="button" data-maint="clear-caches">Clear caches</button>
      </div>
    </div>
  </div>
  <div class="section"><div class="section-head"><h2>Recent activity</h2><span class="tag" id="activity-count">last 25</span></div>
    <div class="panel flush"><div class="table-wrap"><table>
      <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th><th>Channel</th></tr></thead>
      <tbody id="admin-activity"><tr><td colspan="5" class="empty-cell"><span class="skel" style="width:180px"></span></td></tr></tbody></table></div></div>
  </div>`,

  settings: () => `  <div class="page-head">
    <div>
      <p class="kicker">settings</p>
      <h1>Settings</h1>
      <div class="desc">Appearance, your account, and the Slack channel.</div>
    </div>
  </div>
  <section class="section">
    <div class="section-head"><h2>Appearance</h2><span class="tag" id="theme-current">system</span></div>
    <div class="panel">
      <p class="small muted" style="margin-bottom:12px">Choose how Orbit looks. Saved to your account and remembered in this browser.</p>
      <div class="theme-grid" role="radiogroup" aria-label="Theme">
        ${ORBIT_THEMES.map(
          (
            theme,
          ) => `<button class="theme-opt" type="button" role="radio" aria-checked="false" data-theme-choice="${escapeAttr(theme.id)}">
          <span class="theme-swatch ${escapeAttr(theme.id)}" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="theme-meta"><span class="theme-name">${escapeHtml(theme.name)}</span><span class="theme-desc">${escapeHtml(theme.desc)}</span></span>
        </button>`,
        ).join('')}
      </div>
      <span class="saved" id="theme-saved">saved</span>
    </div>
  </section>
  <div class="grid-2">
    <section class="section">
      <div class="section-head"><h2>Account</h2></div>
      <div class="panel">
        <div class="kv-list" id="settings-account"></div>
        <div id="settings-optin-slot" style="margin-top:12px"></div>
      </div>
    </section>
    <aside class="section">
      <div class="section-head"><h2>Slack channel</h2><span class="tag" id="join-channel-state">checking</span></div>
      <div class="panel">
        <p class="small muted" id="join-channel-copy">Orbit can add you to the channel for huddle alerts and the daily chatter.</p>
        <div class="panel-actions">
          <button class="btn tiny" type="button" id="settings-join-btn">Join channel</button>
        </div>
        <p class="join-error hidden" id="settings-join-error" role="status"></p>
      </div>
    </aside>
  </div>`,

  'j-log': () => `  <div class="page-head">
    <div>
      <p class="kicker">daily update</p>
      <h1>Daily update</h1>
      <div class="desc">Draft the standup, set the question, and check what has been sent.</div>
    </div>
  </div>
  <div class="split">
    <div>
      <div class="section"><div class="section-head"><h2>Draft</h2><span class="tag" id="draft-state">draft</span></div>
        <div class="panel" style="padding:16px;display:grid;gap:12px">
          <div class="field"><label for="j-main">Main update</label><textarea id="j-main"></textarea></div>
          <div class="field"><label for="j-song">Song</label><textarea id="j-song" style="min-height:56px"></textarea></div>
          <div class="field"><label for="j-event">Event</label><textarea id="j-event" style="min-height:56px"></textarea></div>
          <div style="display:flex;gap:8px;align-items:center">
            <button class="btn" type="button" id="j-save">Save draft</button>
            <button class="btn ghost" type="button" id="j-clear">Clear</button>
            <span class="saved" id="j-saved">saved</span>
          </div>
        </div>
      </div>
      <div class="section"><div class="section-head"><h2>Daily question</h2></div>
        <div class="panel" style="padding:16px;display:grid;gap:12px">
          <div class="field"><label for="q-prompt">Prompt</label><textarea id="q-prompt"></textarea></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div class="field"><label for="q-time">Send at</label><input class="input" id="q-time" type="time"></div>
            <div class="field"><label for="q-enabled">Enabled</label><select id="q-enabled"><option value="1">Yes</option><option value="0">No</option></select></div>
          </div>
          <div class="field"><label for="q-reply">Reply prompt</label><input class="input" id="q-reply"></div>
          <div><button class="btn" type="button" id="q-save">Save question</button></div>
        </div>
      </div>
    </div>
    <aside>
      <div class="section"><div class="section-head"><h2>Recent questions</h2></div>
        <div class="panel"><ul class="lead" id="q-history"></ul></div>
      </div>
    </aside>
  </div>`,
  // A page for a section somebody cannot open. Without it the 403 branch asked
  // for a view that does not exist, renderApp fell back to the dashboard, and a
  // forbidden page rendered as a dead skeleton titled "Orbit · Orbit".
  opencode: () => `  <div class="page-head">
    <div>
      <p class="kicker">opencode</p>
      <h1>OpenCode</h1>
      <div class="desc">Money spent in OpenCode, reported live from the OpenCode plugin.</div>
    </div>
  </div>
  <section class="kpis" aria-label="OpenCode spend">
    <div class="kpi"><div class="k">Today</div><div class="v" id="oc-today"><span class="skel" style="width:60px"></span></div><div class="h" id="oc-today-day">today</div></div>
    <div class="kpi"><div class="k">Last 7 days</div><div class="v" id="oc-week"><span class="skel" style="width:60px"></span></div><div class="h">rolling</div></div>
    <div class="kpi"><div class="k">Tracked total</div><div class="v" id="oc-total"><span class="skel" style="width:60px"></span></div><div class="h">all recorded days</div></div>
    <div class="kpi"><div class="k">Status</div><div class="v" id="oc-status" style="font-size:15px">loading</div><div class="h">plugin reports</div></div>
  </section>
  <div class="grid-2">
    <section class="section">
      <div class="section-head"><h2>When I spent money</h2><span class="tag" id="oc-event-count"></span></div>
      <div class="panel flush"><div class="table-wrap"><table>
        <thead><tr><th>When</th><th>Day</th><th>Model</th><th class="num">Added</th><th class="num">Day total</th></tr></thead>
        <tbody id="oc-events"><tr><td colspan="5" class="empty-cell"><span class="skel" style="width:180px"></span></td></tr></tbody>
      </table></div></div>
    </section>
    <aside class="section">
      <div class="section-head"><h2>Daily totals</h2></div>
      <div class="panel flush"><div class="table-wrap"><table>
        <thead><tr><th>Day</th><th class="num">Spent</th><th class="num">Sessions</th></tr></thead>
        <tbody id="oc-days"><tr><td colspan="3" class="empty-cell"><span class="skel" style="width:140px"></span></td></tr></tbody>
      </table></div></div>
    </aside>
  </div>`,
  forbidden: () => `  <div class="page-head">
    <div>
      <p class="kicker">no access</p>
      <h1>Not your section</h1>
      <div class="desc">This page is for channel managers and the owner. Your own numbers are on the dashboard.</div>
    </div>
    <div class="actions"><a class="btn" href="/dashboard">Back to the dashboard</a></div>
  </div>
  <section class="section"><div class="panel" style="padding:20px">
    <p class="muted">If you think you should be able to see this, ask whoever runs this Orbit to check your role.</p>
  </div></section>`,
};

const APP_SCRIPT = `
const $ = (id) => document.getElementById(id);
const base = '';
const view = document.documentElement.dataset.view || 'dashboard';
const num = new Intl.NumberFormat();

function esc(value){
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
}

async function api(path, options){
  const opts = Object.assign({ headers: { accept: 'application/json' } }, options || {});
  if (opts.body && !opts.headers['content-type']) {
    opts.headers = Object.assign({ 'content-type': 'application/json' }, opts.headers);
  }
  let response;
  try { response = await fetch(path, opts); } catch (error) { throw new Error('network'); }
  if (response.status === 401) {
    window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname);
    throw new Error('auth');
  }
  const data = await response.json().catch(function () { return {}; });
  if (data && data.sike) { showSike(); throw new Error('sike'); }
  if (!response.ok) throw new Error(data.error || 'request failed');
  return data;
}

let sikeTimer = null;
function showSike(){
  const node = $('sike');
  if (!node) return;
  node.classList.remove('hidden');
  clearTimeout(sikeTimer);
  sikeTimer = setTimeout(function () { node.classList.add('hidden'); }, 2200);
}

function initJoinPrompt(){
  const modal = $('join-prompt');
  if (!modal) return;
  const btn = $('join-channel-btn');
  const skip = $('join-skip');
  const errorEl = $('join-error');
  const open = $('join-open');
  const name = modal.dataset.channelName || 'the channel';
  function close(){ modal.remove(); }
  if (skip) skip.addEventListener('click', function () {
    close();
    api('/api/me/join-channel', { method: 'POST', body: JSON.stringify({ dismiss: true }) }).catch(function () {});
  });
  if (btn) btn.addEventListener('click', function () {
    btn.disabled = true;
    if (errorEl) errorEl.classList.add('hidden');
    if (open) open.classList.add('hidden');
    api('/api/me/join-channel', { method: 'POST', body: JSON.stringify({}) })
      .then(function () { close(); })
      .catch(function (error) {
        btn.disabled = false;
        if (errorEl) {
          errorEl.textContent = (error && error.message && error.message !== 'request failed')
            ? error.message
            : 'Orbit could not add you to #' + name + ' automatically. Open the channel in Slack and join there.';
          errorEl.classList.remove('hidden');
        }
        if (open) open.classList.remove('hidden');
      });
  });
}

function dur(seconds){
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return h + 'h ' + String(m).padStart(2, '0') + 'm';
  if (m) return m + 'm ' + String(s).padStart(2, '0') + 's';
  return s + 's';
}

function when(epoch){
  const at = new Date((Number(epoch) || 0) * 1000);
  const mins = Math.round(Math.max(0, Date.now() - at.getTime()) / 60000);
  const label = mins < 1 ? 'just now' : mins < 60 ? mins + 'm ago' : mins < 2160 ? Math.round(mins / 60) + 'h ago' : at.toISOString().slice(0, 10);
  return '<span title="' + at.toISOString().replace('T', ' ').slice(0, 16) + 'Z">' + label + '</span>';
}

function personCell(name, imageUrl, userId){
  const img = imageUrl
    ? '<img class="av" src="' + esc(imageUrl) + '" alt="">'
    : '<span class="av">' + esc((name || '?').slice(0, 2).toUpperCase()) + '</span>';
  return '<span class="cell-person">' + img + '<span class="stack"><span class="name">' + esc(name || userId) + '</span></span></span>';
}

function huddleRows(rows){
  if (!rows || !rows.length) return '<tr><td colspan="6" class="empty-cell">No huddles yet.</td></tr>';
  return rows.map(function (h) {
    const length = dur(h.durationSeconds) + (h.isLive ? ' live' : '');
    return '<tr>' +
      '<td data-label="When" class="nowrap"><a href="' + esc(h.url) + '">' + when(h.startedAt) + '</a></td>' +
      '<td data-label="Channel" class="nowrap">' + esc(h.channelName || h.channelId) + '</td>' +
      '<td data-label="Length" class="num">' + length + '</td>' +
      '<td data-label="People" class="num">' + num.format(h.members) + '</td>' +
      '<td data-label="Points" class="num">' + (h.points ? num.format(h.points) : '&mdash;') + '</td>' +
      '<td data-label="" class="act"><a class="btn ghost tiny" href="' + esc(h.url) + '">Open</a></td>' +
    '</tr>';
  }).join('');
}

function boardRows(rows, viewer){
  if (!rows || !rows.length) return '<li><span class="empty">No points yet.</span></li>';
  return rows.map(function (row) {
    const me = viewer && viewer.userId === row.userId;
    return '<li' + (me ? ' class="me"' : '') + '>' +
      '<span class="r">' + row.rank + '</span>' +
      personCell(row.displayName, row.imageUrl, row.userId) +
      '<span class="p">' + num.format(row.points) + '</span>' +
    '</li>';
  }).join('');
}

function channelRows(channels){
  if (!channels || !channels.length) return '<tr><td colspan="6" class="empty-cell">No channels yet.</td></tr>';
  return channels.map(function (c) {
    const state = c.locked ? 'Private' : c.paused ? 'Paused' : c.enabled ? 'Tracking' : 'Off';
    const dotClass = c.locked ? '' : c.paused ? 'warn' : c.enabled ? 'on' : '';
    const stats = c.stats || {};
    return '<tr>' +
      '<td data-label="Channel"><button class="linkish" data-channel="' + esc(c.id) + '">' + esc(c.name) + '</button></td>' +
      '<td data-label="State"><span class="tag"><span class="dot ' + dotClass + '"></span>' + state + '</span></td>' +
      '<td data-label="Huddles" class="num">' + (c.locked ? '&mdash;' : num.format(stats.total || 0)) + '</td>' +
      '<td data-label="People" class="num">' + (c.locked ? '&mdash;' : num.format(stats.members || 0)) + '</td>' +
      '<td data-label="Managers" class="num">' + (c.locked ? '&mdash;' : num.format(c.managerCount || 0)) + '</td>' +
      '<td data-label="" class="act"><a class="btn ghost tiny" href="/channels">Manage</a></td>' +
    '</tr>';
  }).join('');
}

async function initAgreement(){
  const slot = $('agreement');
  if (!slot) return;

  function render(data){
    slot.classList.remove('hidden');
    if (data.required) {
      slot.innerHTML =
        '<div class="agree">' +
          '<div>' +
            '<p class="kicker">one thing first</p>' +
            '<h2>' + esc(data.title) + '</h2>' +
            '<p class="agree-body">' + esc(data.body) + '</p>' +
            '<p class="hint">' + esc(data.note) + '</p>' +
          '</div>' +
          '<div class="agree-actions">' +
            '<button class="btn" type="button" data-agree="1">Allow</button>' +
            '<button class="btn ghost" type="button" data-agree="0">No thanks</button>' +
          '</div>' +
        '</div>';
      return;
    }
    slot.innerHTML =
      '<div class="agree-row">' +
        '<span>' + esc(data.title) + ':</span>' +
        '<span class="tag ' + (data.agreed ? 'ok' : '') + '">' + (data.agreed ? 'allowed' : 'off') + '</span>' +
        '<button class="linkish small" type="button" data-agree="' + (data.agreed ? '0' : '1') + '">' +
          (data.agreed ? 'Turn off' : 'Turn on') +
        '</button>' +
      '</div>';
  }

  slot.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-agree]');
    if (!button) return;
    const agreed = button.dataset.agree === '1';
    button.disabled = true;
    api('/api/me/agreement', { method: 'POST', body: JSON.stringify({ agreed: agreed }) })
      .then(render)
      .catch(function () { button.disabled = false; });
  });

  api('/api/me/agreement').then(render).catch(function () {});
}

async function initMyPoints(){
  const slot = $('my-points');
  if (!slot) return;
  const data = await api('/api/me/points');
  if (!data.items || !data.items.length) return;
  slot.classList.remove('hidden');
  slot.innerHTML =
    '<p class="label">Your ' + num.format(data.total) + ' points</p>' +
    '<ul class="mine-list">' +
      data.items.map(function (item) {
        return '<li><span>' + esc(item.label) + '</span><span class="mono">' + num.format(item.points) + '</span></li>';
      }).join('') +
    '</ul>';
}

/** Column labels for the per channel switches, in column order. */
const FLAG_LABELS = {
  enabled: 'Tracking on',
  auto_replies: 'Auto replies',
  restrict_triggers: 'Only managers can start it',
  condensed_review: 'Condensed review',
  paused: 'Paused',
};

async function initDashboard(){
  const set = function (id, text) { const el = $(id); if (el) el.textContent = text; };

  // Every panel used to end in .catch(function () {}), so a failed request left
  // the skeleton shimmering forever with no hint that anything was wrong.
  const fail = function (id, colspan, message) {
    const el = $(id);
    if (!el) return;
    if (colspan) el.innerHTML = '<tr><td colspan="' + colspan + '" class="empty-cell">' + esc(message) + '</td></tr>';
    else el.innerHTML = '<li class="empty-cell">' + esc(message) + '</li>';
  };

  function loadOverview(){
    return api('/api/overview').then(function (data) {
      set('k-active', num.format(data.active));
      set('k-24h', num.format(data.ended24h));
      set('k-people', num.format(data.people));
      set('k-points', num.format(data.points));
      set('k-channels', num.format(data.channels));
      const state = data.uptime.state;
      const dot = $('state-dot');
      if (dot) dot.className = 'dot ' + (state === 'ok' || state === 'operational' ? 'on' : '');
      set('state-text', state);
      set('foot-updated', 'updated ' + new Date(data.generatedAt).toISOString().slice(11, 19) + 'Z');
      set('foot-status', 'up ' + dur(data.uptime.seconds) + ' · longest ' + (data.longestSeconds ? dur(data.longestSeconds) : 'none') + ' · average ' + (data.averageSeconds ? dur(data.averageSeconds) : 'none'));
    }).catch(function () {
      ['k-active', 'k-24h', 'k-people', 'k-points', 'k-channels'].forEach(function (id) { set(id, 'n/a'); });
      set('state-text', 'offline');
    });
  }

  function loadBoard(){
    return api('/api/leaderboard').then(function (data) {
      $('board').innerHTML = boardRows(data.rows, data.viewer);
      set('board-scope', data.rows.length + ' people');
      const slot = $('optin-slot');
      if (!slot) return;
      if (!data.viewer || !data.viewer.signedIn) { slot.innerHTML = ''; return; }
      // The switch is on when you are on the board, so the label has to read as
      // the thing the switch does, not its opposite.
      slot.innerHTML = '<div class="optin-row">' +
        '<span class="small muted">' + (data.viewer.isOwner ? 'You see every score' : 'Show me on the leaderboard') + '</span>' +
        '<label class="sw"><input type="checkbox" id="optin" aria-label="Show me on the leaderboard"' + (data.viewer.leaderboardOptIn ? ' checked' : '') + '><i></i></label></div>';
      const input = $('optin');
      if (input) input.addEventListener('change', function () {
        api('/api/me/opt-in', { method: 'POST', body: JSON.stringify({ optedIn: input.checked }) })
          // Reload the board only. Calling initDashboard() here registered a
          // second 10s poll on every toggle, so the page got slower each time.
          .then(loadBoard)
          .catch(function () { input.checked = !input.checked; });
      });
    }).catch(function () { fail('board', 0, 'Could not load the leaderboard.'); });
  }

  loadOverview();
  loadBoard();

  api('/api/huddles?limit=8').then(function (data) {
    $('recent-body').innerHTML = huddleRows(data.huddles);
  }).catch(function () { fail('recent-body', 6, 'Could not load huddles.'); });

  api('/api/channels').then(function (data) {
    $('channels-body').innerHTML = channelRows(data.channels);
    set('channels-tag', data.channels.length + ' channels');
  }).catch(function () { fail('channels-body', 6, 'Could not load channels.'); });

  setInterval(loadOverview, 10000);
}

async function initHuddles(){
  let channelsReady = false;
  async function load(){
    const sort = $('f-sort').value;
    const channel = $('f-channel').value;
    let path = '/api/huddles?limit=60&sort=' + encodeURIComponent(sort);
    if (channel) path += '&channel=' + encodeURIComponent(channel);
    const data = await api(path);
    $('huddle-body').innerHTML = huddleRows(data.huddles);
    $('huddle-count').textContent = data.huddles.length + ' of ' + data.total;
    if (!channelsReady) {
      channelsReady = true;
      $('f-channel').innerHTML = '<option value="">All channels</option>' + data.channels
        .slice().sort(function (a, b) { return a.name.localeCompare(b.name); })
        .map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join('');
    }
  }
  $('f-sort').addEventListener('change', function () { load().catch(function () {}); });
  $('f-channel').addEventListener('change', function () { load().catch(function () {}); });
  load().catch(function () {
    $('huddle-body').innerHTML = '<tr><td colspan="6" class="empty-cell">Could not load huddles.</td></tr>';
  });
}

function slug(name){
  return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

async function initChannels(){
  const saved = $('ch-saved');
  function flash(){ if (!saved) return; saved.classList.add('on'); setTimeout(function () { saved.classList.remove('on'); }, 1200); }

  async function load(){
    const data = await api('/api/huddles/config');
    const rows = data.channels.map(function (c) {
      const managers = (c.owners || []).map(function (o) {
        return '<span class="chip">' + (o.name ? esc(o.name) : '') +
          '<img src="/avatar?u=' + encodeURIComponent(o.id) + '" alt="" onerror="this.style.display=\\'none\\'">' +
          '<button type="button" data-remove="' + esc(c.channelId) + ':' + esc(o.id) + '" aria-label="Remove manager">&times;</button></span>';
      }).join('');
      return '<tr data-channel="' + esc(c.channelId) + '">' +
        '<td data-label="Channel"><div class="stack"><span class="name">' + esc(c.name || c.channelId) + '</span><span class="sub mono">' + esc(c.channelId) + '</span></div></td>' +
        Object.keys(FLAG_LABELS).map(function (flag) {
          const checked = flag === 'paused' ? c.paused : c[flag] === true || c[flag] === 1 || c[flag] === '1' || c[flag];
          // A bare switch with no name is a mystery to a screen reader.
          return '<td data-label="' + esc(FLAG_LABELS[flag]) + '"><label class="sw"><input type="checkbox" data-flag="' + flag + '" aria-label="' +
            esc((c.name || c.channelId) + ': ' + FLAG_LABELS[flag]) + '"' + (checked ? ' checked' : '') + '><i></i></label></td>';
        }).join('') +
        '<td data-label="Managers"><div class="chips">' + managers +
          '<input class="input" style="width:110px" placeholder="U0ABC123" data-add="' + esc(c.channelId) + '"></div></td>' +
      '</tr>';
    }).join('');
    $('channels-config').innerHTML = rows || '<tr><td colspan="7" class="empty-cell">No channels configured.</td></tr>';

    const available = data.available || [];
    const section = $('available-section');
    if (section) {
      section.innerHTML = available.length
        ? '<div class="section-head"><h2>Not tracked yet</h2><span class="tag">' + available.length + '</span></div>' +
          '<div class="panel flush"><div class="table-wrap"><table><thead><tr><th>Channel</th><th></th></tr></thead><tbody>' +
          available.map(function (c) {
            return '<tr><td data-label="Channel">' + esc(c.name || c.channelId) + '</td><td data-label="" class="act"><button class="btn ghost tiny" data-track="' + esc(c.channelId) + '">Track</button></td></tr>';
          }).join('') + '</tbody></table></div></div>'
        : '';
    }
  }

  $('channels-config').addEventListener('change', function (event) {
    const input = event.target.closest('input[data-flag]');
    if (!input) return;
    const row = input.closest('tr');
    const channelId = row.dataset.channel;
    const flag = input.dataset.flag;
    const body = { channelId: channelId };
    body[flag] = input.checked ? 1 : 0;
    api('/api/huddles/config', { method: 'POST', body: JSON.stringify(body) })
      .then(flash)
      .catch(function () { input.checked = !input.checked; });
  });

  $('channels-config').addEventListener('click', function (event) {
    const remove = event.target.closest('button[data-remove]');
    if (remove) {
      const parts = remove.dataset.remove.split(':');
      api('/api/huddles/owners', { method: 'POST', body: JSON.stringify({ channelId: parts[0], remove: parts[1] }) })
        .then(load).catch(function () {});
      return;
    }
  });

  $('channels-config').addEventListener('keydown', function (event) {
    const input = event.target.closest('input[data-add]');
    if (!input || event.key !== 'Enter') return;
    event.preventDefault();
    const value = input.value.trim().toUpperCase();
    if (!value) return;
    api('/api/huddles/owners', { method: 'POST', body: JSON.stringify({ channelId: input.dataset.add, add: value }) })
      .then(load).catch(function () {});
  });

  document.addEventListener('click', function (event) {
    const track = event.target.closest('button[data-track]');
    if (!track) return;
    api('/api/huddles/config', { method: 'POST', body: JSON.stringify({ channelId: track.dataset.track, enabled: 1 }) })
      .then(load).catch(function () {});
  });

  load().catch(function () {
    $('channels-config').innerHTML = '<tr><td colspan="7" class="empty-cell">Could not load channels.</td></tr>';
  });
}

async function initRecaps(){
  const data = await api('/api/huddles/config');
  $('recap-channels').innerHTML = data.channels.map(function (c) {
    const s = slug(c.name || c.channelId) || c.channelId;
    return '<tr><td data-label="Channel"><div class="stack"><span class="name">' + esc(c.name || c.channelId) + '</span><span class="sub mono">/' + esc(s) + '/recaps</span></div></td>' +
      '<td data-label="Submissions" class="num">' + num.format(c.recapCount || 0) + '</td>' +
      '<td data-label="Page"><a class="linkish small" href="/' + encodeURIComponent(s) + '/recaps" target="_blank" rel="noopener">Open page</a></td>' +
      '<td data-label="" class="act"><button class="btn ghost tiny" data-view="' + esc(c.channelId) + '" data-name="' + esc(c.name || c.channelId) + '">Review</button></td></tr>';
  }).join('') || '<tr><td colspan="4" class="empty-cell">No channels yet.</td></tr>';

  $('recap-channels').addEventListener('click', async function (event) {
    const button = event.target.closest('button[data-view]');
    if (!button) return;
    const channelId = button.dataset.view;
    $('recap-view-title').textContent = 'Submissions · ' + button.dataset.name;
    $('recap-view-section').classList.remove('hidden');
    $('recap-view').innerHTML = '<tr><td colspan="4" class="empty-cell">loading</td></tr>';
    try {
      const submissions = await api('/api/recaps?channelId=' + encodeURIComponent(channelId));
      $('recap-view').innerHTML = submissions.recaps.length
        ? submissions.recaps.map(function (entry) {
            return '<tr><td data-label="When" class="nowrap">' + esc(String(entry.created_at || '').slice(0, 16)) + '</td>' +
              '<td data-label="Who" class="mono small">' + esc(entry.user_id) + '</td>' +
              '<td data-label="Moment" style="white-space:normal">' + esc(entry.body) + '</td>' +
              '<td data-label="Links" class="small">' + (entry.links || []).map(function (link) {
                return '<a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(link.replace(/^https:\\/\\//, '')) + '</a>';
              }).join('<br>') + '</td></tr>';
          }).join('')
        : '<tr><td colspan="4" class="empty-cell">No submissions.</td></tr>';
    } catch (error) {
      $('recap-view').innerHTML = '<tr><td colspan="4" class="empty-cell">Could not load submissions.</td></tr>';
    }
  });
}

async function initUsers(){
  const data = await api('/api/admin/users');
  const counts = data.counts || {};
  $('u-owner').textContent = counts.owner || 0;
  $('u-manager').textContent = counts.manager || 0;
  $('u-user').textContent = counts.user || 0;
  $('u-total').textContent = data.users.length;
  const search = $('users-search');
  function render(){
    const q = search ? search.value.trim().toLowerCase() : '';
    const rows = data.users.filter(function (user) {
      if (!q) return true;
      return String(user.name || '').toLowerCase().includes(q) || String(user.id).toLowerCase().includes(q) || String(user.role || '').toLowerCase().includes(q);
    });
    $('users-body').innerHTML = rows.map(function (user) {
      return '<tr>' +
        '<td data-label="Person">' + personCell(user.name, '/avatar?u=' + encodeURIComponent(user.id), user.id) + '</td>' +
        '<td data-label="Role"><span class="tag' + (user.role === 'owner' ? ' ok' : '') + '">' + esc(user.role) + '</span></td>' +
        '<td data-label="Last sign in" class="nowrap small muted">' + (user.lastLoginAt ? esc(String(user.lastLoginAt).slice(0, 16)) : 'never') + '</td>' +
        '<td data-label="Leaderboard">' + (user.optedIn ? 'on' : 'off') + '</td>' +
        '<td data-label="" class="act"><button class="btn ghost tiny" data-fake="' + esc(user.id) + '" data-on="' + (user.fakeAdmin ? '1' : '0') + '">Admin: ' + (user.fakeAdmin ? 'on' : 'off') + '</button></td>' +
      '</tr>';
    }).join('') || '<tr><td colspan="5" class="empty-cell">No users.</td></tr>';
  }
  render();
  if (search) search.addEventListener('input', render);
  $('users-body').addEventListener('click', function (event) {
    const button = event.target.closest('button[data-fake]');
    if (!button) return;
    button.disabled = true;
    api('/api/admin/fake-admins', { method: 'POST', body: JSON.stringify({ userId: button.dataset.fake, enabled: button.dataset.on !== '1' }) })
      .then(initUsers)
      .catch(function () { button.disabled = false; });
  });
}

let maintenanceBound = false;
function bindMaintenance(){
  if (maintenanceBound) return;
  maintenanceBound = true;
  document.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-maint]');
    if (!button) return;
    const status = $('maint-status');
    button.disabled = true;
    if (status) { status.classList.remove('on'); status.textContent = 'working'; }
    api('/api/admin/maintenance', { method: 'POST', body: JSON.stringify({ action: button.dataset.maint }) })
      .then(function (res) {
        if (!status) return;
        status.textContent = res.action === 'snapshot'
          ? (res.remote ? 'snapshot saved to Orchard' : 'snapshot saved locally')
          : 'caches cleared';
        status.classList.add('on');
        setTimeout(function () { status.classList.remove('on'); }, 2400);
      })
      .catch(function (error) {
        if (status) status.textContent = error && error.message === 'sike' ? '' : 'failed';
      })
      .finally(function () { button.disabled = false; });
  });
}

function initSettings(){
  const grid = document.querySelector('.theme-grid');
  const current = $('theme-current');
  const saved = $('theme-saved');
  const DEFAULT_THEME = 'system';

  function apply(theme){
    if (!theme || theme === DEFAULT_THEME) document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = theme;
    try {
      if (!theme || theme === DEFAULT_THEME) localStorage.removeItem('orbit-theme');
      else localStorage.setItem('orbit-theme', theme);
    } catch (e) {}
    if (grid) grid.querySelectorAll('[data-theme-choice]').forEach(function (el) {
      el.setAttribute('aria-checked', el.dataset.themeChoice === theme ? 'true' : 'false');
    });
    if (current) current.textContent = theme || DEFAULT_THEME;
  }
  function flash(){
    if (!saved) return;
    saved.classList.add('on');
    setTimeout(function () { saved.classList.remove('on'); }, 1200);
  }

  if (grid) grid.addEventListener('click', function (event) {
    const button = event.target.closest('[data-theme-choice]');
    if (!button) return;
    const theme = button.dataset.themeChoice;
    apply(theme);
    api('/api/me/settings', { method: 'POST', body: JSON.stringify({ theme: theme }) })
      .then(function (res) { apply(res.theme || theme); flash(); })
      .catch(function () {});
  });

  api('/api/me/settings').then(function (data) {
    let local = '';
    try { local = localStorage.getItem('orbit-theme') || ''; } catch (e) {}
    apply(local || data.theme || DEFAULT_THEME);

    const account = $('settings-account');
    if (account) {
      account.innerHTML = [
        ['Display name', esc(data.displayName || 'not set')],
        ['Role', esc(data.role || 'member')],
        ['Leaderboard', data.leaderboardOptIn ? 'visible' : 'hidden'],
      ].map(function (row) {
        return '<div class="k">' + row[0] + '</div><div class="v">' + row[1] + '</div>';
      }).join('');
    }
    const slot = $('settings-optin-slot');
    if (slot) {
      slot.innerHTML = '<div class="optin-row" style="border-bottom:0;margin-bottom:0;padding-bottom:0">' +
        '<span class="small muted">Show me on the leaderboard</span>' +
        '<label class="sw"><input type="checkbox" id="settings-optin" aria-label="Show me on the leaderboard"' + (data.leaderboardOptIn ? ' checked' : '') + '><i></i></label></div>';
      const input = $('settings-optin');
      if (input) input.addEventListener('change', function () {
        api('/api/me/opt-in', { method: 'POST', body: JSON.stringify({ optedIn: input.checked }) })
          .then(function (res) { input.checked = res.leaderboardOptIn; })
          .catch(function () { input.checked = !input.checked; });
      });
    }

    const state = $('join-channel-state');
    const copy = $('join-channel-copy');
    const joinBtn = $('settings-join-btn');
    const joinError = $('settings-join-error');
    const channel = data.joinChannel;
    if (!channel || !joinBtn) {
      if (joinBtn) joinBtn.disabled = true;
      if (state) state.textContent = 'off';
      if (copy) copy.textContent = 'No join channel is configured for Orbit.';
      return;
    }
    if (copy) copy.textContent = 'Orbit can add you to #' + channel.name + ' for huddle alerts and the daily chatter.';
    joinBtn.textContent = 'Join #' + channel.name;
    if (state) {
      state.textContent = channel.promptDone ? 'answered' : 'not joined';
      state.className = 'tag' + (channel.promptDone ? '' : ' warn');
    }
    joinBtn.addEventListener('click', function () {
      joinBtn.disabled = true;
      if (joinError) joinError.classList.add('hidden');
      api('/api/me/join-channel', { method: 'POST', body: JSON.stringify({}) })
        .then(function (res) {
          if (state) { state.textContent = 'joined'; state.className = 'tag ok'; }
          if (copy) copy.textContent = 'You are in #' + ((res.channel && res.channel.name) || channel.name) + '.';
          joinBtn.textContent = 'Joined';
          joinBtn.disabled = true;
        })
        .catch(function (error) {
          joinBtn.disabled = false;
          if (joinError) {
            joinError.textContent = (error && error.message && error.message !== 'request failed')
              ? error.message
              : 'Orbit could not add you automatically. Open Slack and join there.';
            joinError.classList.remove('hidden');
          }
        });
    });
  }).catch(function () {});
}

async function initMessages(){
  try {
    const data = await api('/api/admin/users');
    $('m-people').innerHTML = data.users.map(function (user) {
      return '<option value="' + esc(user.id) + '">' + esc(user.name || user.id) + '</option>';
    }).join('');
  } catch (error) {}

  const preview = function () {
    const text = $('m-text').value.trim();
    $('m-preview').innerHTML = esc(text || 'Your message') + '<br><br><span class="muted">from @jacob</span>';
  };
  $('m-text').addEventListener('input', preview);
  $('m-send').addEventListener('click', function () {
    const userId = $('m-user').value.trim().toUpperCase();
    const text = $('m-text').value.trim();
    const status = $('m-status');
    if (!userId || !text) { status.textContent = 'need a person and a message'; return; }
    $('m-send').disabled = true;
    status.textContent = '';
    api('/api/admin/messages', { method: 'POST', body: JSON.stringify({ userId: userId, text: text }) })
      .then(function () { status.textContent = 'sent'; $('m-text').value = ''; preview(); })
      .catch(function () { status.textContent = 'not sent'; })
      .finally(function () { $('m-send').disabled = false; });
  });
}

async function initAdmin(){
  bindMaintenance();
  const data = await api('/api/admin');
  const orc = data.orchard || {};
  const statusEl = $('orchard-status');
  if (statusEl) {
    statusEl.textContent = orc.status || 'unknown';
    statusEl.className = 'tag ' + ((orc.status || '').toLowerCase() === 'running' ? 'ok' : '');
  }
  $('orchard-memory').textContent = (orc.memoryMB || 0) + ' / ' + (orc.memoryLimitMB || 0) + ' MB';
  $('orchard-memory-sub').textContent = (orc.memoryPct || 0) + '% of limit';
  $('orchard-cpu').textContent = (orc.cpuPct || 0) + '%';
  $('orchard-cpu-sub').textContent = 'request ' + (orc.cpuRequestMilli || 0) + 'm';
  $('orchard-postgres').textContent = orc.postgres ? (orc.dbSizeMB || 0) + ' MB' : 'local sqlite';
  $('orchard-postgres-sub').textContent = orc.postgres ? (orc.dbLatencyMs || 0) + ' ms query' : 'not on Orchard Postgres';
  $('orchard-uptime').textContent = dur(orc.uptimeSeconds || 0);
  $('orchard-node').textContent = orc.node || 'node';
  const details = [
    ['Deployment', esc(orc.deployment || 'orbit')],
    ['Status', esc(orc.status || 'unknown')],
    ['Build tag', '<span class="mono">' + esc(orc.buildTag || 'dev') + '</span>'],
    ['Pod', '<span class="mono">' + esc(orc.pod || '') + '</span>'],
    ['Node', '<span class="mono">' + esc(orc.node || '') + '</span>'],
    ['Process uptime', esc(dur(orc.uptimeSeconds || 0))],
    ['Requests since start', num.format(orc.requestsSinceStart || 0)],
    ['Postgres connected', orc.postgres ? 'yes' : 'no (local sqlite)'],
    ['Database size', orc.postgres ? esc(String(orc.dbSizeMB || 0)) + ' MB' : 'n/a'],
    ['DB query latency', orc.postgres ? esc(String(orc.dbLatencyMs || 0)) + ' ms' : 'n/a'],
    ['Health endpoint', '<a href="/health" target="_blank" rel="noopener">/health ↗</a>'],
  ];
  const det = $('orchard-details');
  if (det) det.innerHTML = details.map(function (row) {
    return '<div class="k">' + row[0] + '</div><div class="v">' + row[1] + '</div>';
  }).join('');
  $('admin-permissions').innerHTML = data.permissions.map(function (p) {
    return '<tr><td data-label="Permission">' + esc(p.label) + '</td><td data-label="Status"><span class="tag ' + (p.granted ? 'ok' : 'bad') + '">' + (p.granted ? 'granted' : 'missing') + '</span></td><td data-label="Detail" class="small muted">' + esc(p.detail) + '</td></tr>';
  }).join('');
  const o = data.orphans;
  $('admin-orphans').innerHTML = '<tr><td data-label="Total" class="num">' + o.total + '</td><td data-label="No channel" class="num">' + o.noChannel + '</td><td data-label="No thread" class="num">' + o.noThread + '</td><td data-label="Active" class="num">' + o.active + '</td><td data-label="Ended" class="num">' + o.ended + '</td></tr>';
  $('admin-membership').innerHTML = Object.keys(data.membership).map(function (key) {
    return '<tr><td data-label="Item">' + esc(key) + '</td><td data-label="Value" class="small muted" style="white-space:normal">' + esc(data.membership[key]) + '</td></tr>';
  }).join('');
  const activity = data.recentActivity || [];
  const activityBody = $('admin-activity');
  if (activityBody) {
    activityBody.innerHTML = activity.length
      ? activity.map(function (row) {
          return '<tr>' +
            '<td data-label="When" class="nowrap small muted">' + esc(String(row.at || '').slice(0, 16)) + '</td>' +
            '<td data-label="Who" class="mono small">' + esc(row.userId || 'system') + '</td>' +
            '<td data-label="Action"><span class="tag">' + esc(row.action) + '</span></td>' +
            '<td data-label="Detail" class="activity-detail">' + esc(row.detail || '') + '</td>' +
            '<td data-label="Channel" class="small muted">' + (row.channelName ? '#' + esc(row.channelName) : esc(row.channelId || '')) + '</td>' +
          '</tr>';
        }).join('')
      : '<tr><td colspan="5" class="empty-cell">Nothing logged yet.</td></tr>';
  }
  const activityCount = $('activity-count');
  if (activityCount) activityCount.textContent = activity.length + ' recent';
}

async function initJLog(){
  const data = await api('/api/j-log');
  const s = data.settings;
  $('j-main').value = data.draft ? data.draft.main_update_text : '';
  $('j-song').value = data.draft ? data.draft.song_text : '';
  $('j-event').value = data.draft ? data.draft.event_text : '';
  $('q-prompt').value = s.daily_question_prompt || '';
  $('q-time').value = s.daily_question_send_time || '09:00';
  $('q-enabled').value = Number(s.daily_question_enabled) ? '1' : '0';
  $('q-reply').value = s.daily_question_reply_text || '';
  $('q-history').innerHTML = (data.recentQuestions || []).map(function (q) {
    return '<li><span class="n">' + esc(q) + '</span></li>';
  }).join('') || '<li><span class="empty">Nothing yet.</span></li>';

  $('j-save').addEventListener('click', function () {
    api('/api/j-log/draft', { method: 'POST', body: JSON.stringify({ main_update_text: $('j-main').value, song_text: $('j-song').value, event_text: $('j-event').value }) })
      .then(function () { $('j-saved').classList.add('on'); setTimeout(function () { $('j-saved').classList.remove('on'); }, 1200); })
      .catch(function () {});
  });
  $('j-clear').addEventListener('click', function () {
    api('/api/j-log/draft', { method: 'POST', body: JSON.stringify({ clear: true }) })
      .then(function () { $('j-main').value = ''; $('j-song').value = ''; $('j-event').value = ''; })
      .catch(function () {});
  });
  $('q-save').addEventListener('click', function () {
    api('/api/j-log/settings', { method: 'POST', body: JSON.stringify({
      daily_question_prompt: $('q-prompt').value,
      daily_question_send_time: $('q-time').value,
      daily_question_enabled: Number($('q-enabled').value),
      daily_question_reply_text: $('q-reply').value,
    }) }).catch(function () {});
  });
}

async function initOpencode(){
  const money = function (value) {
    const amount = Number(value) || 0;
    const digits = amount > 0 && amount < 0.1 ? 4 : 2;
    return '$' + amount.toFixed(digits);
  };
  async function refresh(){
    try {
      const data = await api('/api/opencode');
      $('oc-today').textContent = money(data.todayCost);
      $('oc-today-day').textContent = data.today;
      $('oc-week').textContent = money(data.last7Cost);
      $('oc-total').textContent = money(data.totalCost);
      $('oc-status').textContent = data.configured ? 'connected' : 'no token';
      const events = data.events || [];
      $('oc-event-count').textContent = events.length + ' recent';
      $('oc-events').innerHTML = events.length
        ? events.map(function (e) {
            const at = new Date(e.occurredAt);
            const when = isNaN(at.getTime()) ? e.occurredAt : at.toISOString().replace('T', ' ').slice(0, 16) + 'Z';
            return '<tr><td data-label="When" class="nowrap small">' + esc(when) + '</td><td data-label="Day" class="nowrap">' + esc(e.day) + '</td><td data-label="Model" class="small muted">' + esc(e.model || '') + '</td><td data-label="Added" class="num">' + money(e.amountUsd) + '</td><td data-label="Day total" class="num muted">' + money(e.dayTotalUsd) + '</td></tr>';
          }).join('')
        : '<tr><td colspan="5" class="empty-cell">No spend recorded yet. It appears here as OpenCode spends.</td></tr>';
      const days = data.days || [];
      $('oc-days').innerHTML = days.length
        ? days.map(function (d) {
            return '<tr><td data-label="Day" class="nowrap">' + esc(d.day) + '</td><td data-label="Spent" class="num">' + money(d.costUsd) + '</td><td data-label="Sessions" class="num muted">' + num.format(d.sessions || 0) + '</td></tr>';
          }).join('')
        : '<tr><td colspan="3" class="empty-cell">Nothing yet.</td></tr>';
    } catch (error) {}
  }
  await refresh();
  setInterval(refresh, 15000);
}

initJoinPrompt();
if (view === 'dashboard') { initAgreement(); initMyPoints().catch(function () {}); initDashboard(); }
else if (view === 'huddles') initHuddles().catch(function () {});
else if (view === 'channels') initChannels().catch(function () {});
else if (view === 'recaps') initRecaps().catch(function () {});
else if (view === 'users') initUsers().catch(function () {});
else if (view === 'messages') initMessages().catch(function () {});
else if (view === 'admin') initAdmin().catch(function () {});
else if (view === 'settings') initSettings();
else if (view === 'j-log') initJLog().catch(function () {});
else if (view === 'opencode') initOpencode().catch(function () {});
`;

function icon(name) {
  const paths = {
    users:
      '<circle cx="9" cy="8" r="3.2"/><path d="M3 19a6 6 0 0112 0"/><path d="M16 5.5a3 3 0 010 5.8M17 19a5.5 5.5 0 00-2-4.3"/>',
    chart: '<path d="M4 19V5M4 19h16M8 16v-5M12 16V8M16 16v-3"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    pen: '<path d="M4 20l4-1 10-10-3-3L5 16z"/><path d="M13 6l3 3"/>',
    send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
    shield: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  };
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
function escapeAttr(value) {
  return escapeHtml(value);
}
