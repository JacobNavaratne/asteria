import { CTP, ORBIT_FAVICON, ORBIT_MARK_SVG } from './theme.js';
import {
  BASE,
  CREDIT_LINE,
  CREDIT_LINKS,
  FONT_FACES,
  ICON_ARROW,
  ICON_CHECK,
  ICON_COPY,
  SHELL_STYLES,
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
.home{padding-top:8px}
.emoji{width:64px;height:64px;object-fit:contain;transform:rotate(6deg);animation:bob 1.4s ease-in-out infinite alternate}
@keyframes bob{to{transform:rotate(6deg) translateY(-4px)}}
@media (prefers-reduced-motion:reduce){.emoji{animation:none}}
.home h1{margin:.35rem 0 0;font-size:clamp(2.7rem,7vw,3.6rem);line-height:1.02;font-weight:600;letter-spacing:-.035em}
.home .subtitle{margin:1rem 0 0;font-size:clamp(1.3rem,2.4vw,1.55rem);color:var(--muted);line-height:1.35;max-width:38ch}
.home .subtitle em{font-style:normal;color:var(--accent)}
.notice{margin:0 0 20px;padding:10px 14px;border:1px solid var(--red-ring);border-radius:10px;background:var(--red-tint);font-size:15px}
.commands{margin-top:2rem;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr;column-gap:1.25rem}
@media (min-width:900px){.commands{grid-template-columns:1fr 1fr}}
.command{padding:1rem 0 1.25rem;border-bottom:1px solid var(--line)}
.command-label{margin:0;font-size:1.15rem;font-weight:600;font-family:var(--font-body)}
.codebox{display:inline-flex;align-items:center;gap:.5rem;min-height:2.5rem;margin-top:.5rem;padding:0 .4rem 0 .8rem;
  border:1px solid var(--line);border-radius:8px;background:var(--panel);box-shadow:0 1px 2px rgba(0,0,0,.04);
  font-family:var(--font-mono);font-size:.92rem}
.codebox .accent{color:var(--accent)}
.copy-btn{display:grid;place-items:center;width:1.9rem;height:1.9rem;border:0;border-radius:6px;background:transparent;
  color:var(--muted);cursor:pointer;transition:background .15s,color .15s}
.copy-btn:hover{background:var(--hover);color:var(--text)}
.copy-btn.copied{color:var(--accent)}
.copy-btn.copy-failed{opacity:.55}
.link-line{margin:1.6rem 0 0;font-size:1.25rem;color:var(--muted);line-height:1.4}
.link-line a.inline{color:var(--accent);font-weight:600;display:inline-flex;align-items:center;gap:4px}
.link-line a.inline:hover{text-decoration:underline}
.home-cta{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:1.5rem}
.home-notes{margin-top:2.6rem;border-top:1px solid var(--line)}
.home-notes .note-row{display:grid;grid-template-columns:minmax(0,12rem) minmax(0,1fr);gap:1rem;padding:.85rem 0;border-bottom:1px solid var(--line)}
.home-notes b{font-size:1.05rem;font-weight:600}
.home-notes span{color:var(--muted);font-size:1rem}
@media (max-width:560px){.home-notes .note-row{grid-template-columns:1fr;gap:2px}}
.public-board{margin-top:2.6rem}
.public-board h2{font-family:var(--font-heading);font-size:1.45rem;font-weight:600;margin-bottom:.35rem}
.public-board .lede{color:var(--muted);font-size:1.05rem;margin-bottom:1rem}
.stat-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin:1rem 0 1.6rem}
.stat-strip .cell{padding:.9rem .8rem .9rem 0}
.stat-strip .cell+.cell{padding-left:.9rem;border-left:1px solid var(--line)}
.stat-strip .k{font-size:11px;letter-spacing:.11em;text-transform:uppercase;color:var(--muted);font-weight:600}
.stat-strip .v{font-family:var(--font-heading);font-size:clamp(1.7rem,3vw,2.2rem);font-weight:600;line-height:1.1;margin-top:.25rem;font-variant-numeric:tabular-nums}
.stat-strip .n{font-size:12.5px;color:var(--muted);margin-top:2px}
@media (max-width:620px){.stat-strip{grid-template-columns:repeat(2,minmax(0,1fr))}
  .stat-strip .cell:nth-child(3){border-left:0}
  .stat-strip .cell:nth-child(n+3){border-top:1px solid var(--line)}
  .stat-strip .cell:nth-child(3),.stat-strip .cell:nth-child(4){padding-top:.9rem}}
.lb-box{border-top:1px solid var(--line)}
.lb-row{display:grid;grid-template-columns:1.7rem 2.2rem minmax(0,1fr) auto;align-items:center;gap:.7rem;
  min-height:3.4rem;padding:.4rem 0;border-bottom:1px solid var(--line)}
.lb-rank{color:var(--muted);font-family:var(--font-mono);font-size:.85rem;text-align:right}
.lb-row:nth-child(1) .lb-rank{color:var(--yellow)}
.lb-row:nth-child(2) .lb-rank{color:var(--orange)}
.lb-row:nth-child(3) .lb-rank{color:var(--ink-2)}
.lb-avatar{width:2rem;height:2rem;border-radius:50%;object-fit:cover;border:1px solid var(--line);background:var(--sunken);display:grid;place-items:center;font-size:.75rem;color:var(--muted);font-family:var(--font-mono)}
.lb-name{font-size:1.15rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lb-name a{color:inherit}
.lb-points{font-family:var(--font-heading);font-size:1.15rem;font-weight:600;font-variant-numeric:tabular-nums}
.lb-empty{padding:1.2rem 0;border-bottom:1px solid var(--line);color:var(--muted);font-style:italic}
.public-channels{margin-top:2rem}
.public-channels h2{font-family:var(--font-heading);font-size:1.3rem;margin-bottom:.5rem}
.public-channels .ch-row{display:grid;grid-template-columns:minmax(0,1fr) repeat(3,auto);gap:1.5rem;padding:.65rem 0;border-bottom:1px solid var(--line);font-size:1rem}
.public-channels .ch-row.head{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);border-top:1px solid var(--line)}
.public-channels .num{font-family:var(--font-mono);font-variant-numeric:tabular-nums;text-align:right}
@media (max-width:560px){.public-channels .ch-row{grid-template-columns:minmax(0,1fr) auto auto;gap:.75rem}.public-channels .ch-row .hide-sm{display:none}}
.public-page h1{margin:.3rem 0 0;font-family:var(--font-heading);font-size:clamp(2.4rem,5vw,3.2rem);line-height:1.05;font-weight:600;letter-spacing:-.03em}
.public-page .lede{margin-top:.75rem;color:var(--muted);font-size:1.2rem;max-width:52ch}
`;

const PUBLIC_NAV = [
  ['home', 'Home', '/'],
  ['leaderboard', 'Leaderboard', '/leaderboard'],
];

function publicRail(active, signedIn) {
  const links = PUBLIC_NAV.map(
    ([id, label, href]) =>
      `<a class="navlink${id === active ? ' on' : ''}" href="${href}"${id === active ? ' aria-current="page"' : ''}>${label}</a>`,
  ).join('');
  return `<aside class="side">
  <a class="brand" href="/"><span class="mark">${ORBIT_MARK_SVG}</span>Orbit</a>
  <nav class="side-nav" aria-label="Site">${links}</nav>
  <div class="side-foot">
    <div class="credit">${CREDIT_LINKS}</div>
    ${
      signedIn
        ? '<a class="btn tiny" href="/dashboard">Open Orbit</a>'
        : '<a class="btn tiny" href="/login">Sign in with Slack</a>'
    }
  </div>
</aside>`;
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
    board.innerHTML = '<p class="lb-empty">Live numbers are unavailable right now. Try again in a moment.</p>';
    return;
  }
  const t = data.totals || {};
  const strip = $('public-stats');
  if (strip) {
    strip.innerHTML =
      '<div class="cell"><div class="k">Huddles</div><div class="v">' + num.format(t.huddles || 0) + '</div><div class="n">in public channels</div></div>' +
      '<div class="cell"><div class="k">Hours in huddles</div><div class="v">' + esc(hours(t.seconds)) + '</div><div class="n">proven time</div></div>' +
      '<div class="cell"><div class="k">People</div><div class="v">' + num.format(t.people || 0) + '</div><div class="n">who joined in</div></div>' +
      '<div class="cell"><div class="k">Channels</div><div class="v">' + num.format(t.channels || 0) + '</div><div class="n">public, tracked</div></div>';
  }
  const rows = data.leaderboard || [];
  const list = $('public-leaderboard');
  if (list) {
    list.innerHTML = rows.length
      ? rows.map(function (row) {
          const img = row.avatarUrl
            ? '<img class="lb-avatar" src="' + esc(row.avatarUrl) + '" alt="" loading="lazy" onerror="this.classList.add('broken');this.replaceWith(Object.assign(document.createElement('span'),{className:'lb-avatar',textContent:'?'}))">'
            : '<span class="lb-avatar">' + esc((row.name || '?').slice(0, 1).toUpperCase()) + '</span>';
          return '<div class="lb-row">' +
            '<span class="lb-rank">#' + num.format(row.rank) + '</span>' +
            img +
            '<span class="lb-name">' + esc(row.name) + '</span>' +
            '<span class="lb-points">' + num.format(row.points) + '</span>' +
          '</div>';
        }).join('')
      : '<p class="lb-empty">No points scored in public channels yet.</p>';
  }
  const ch = $('public-channels');
  if (ch) {
    const channels = data.channels || [];
    ch.innerHTML = channels.length
      ? '<div class="ch-row head"><span>Channel</span><span class="num">Huddles</span><span class="num hide-sm">Hours</span><span class="num">People</span></div>' +
        channels.map(function (c) {
          return '<div class="ch-row"><span>#' + esc(c.name) + '</span><span class="num">' + num.format(c.huddles || 0) + '</span><span class="num hide-sm">' + esc(hours(c.seconds)) + '</span><span class="num">' + num.format(c.people || 0) + '</span></div>';
        }).join('')
      : '<p class="lb-empty">No public channels have huddles yet.</p>';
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
  return `<!doctype html>
<html lang="en" data-view="landing">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Orbit, huddles scored and remembered</title>
<meta name="description" content="Orbit tracks huddles in Hack Club Slack, keeps the public leaderboard, and collects opt-in recaps. No audio and no scraping.">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
<style>${FONT_FACES}${TOKENS}${BASE}${SHELL_STYLES}${PUBLIC_STYLES}</style>
</head>
<body>
<div class="shell">
${publicRail('home', signedIn)}
<main class="main">
  <section class="home">
  ${noticeHtml}
  <img class="emoji" src="/assets/neocat-heart.png" alt="" width="64" height="64">
  <p class="kicker">jacob's orbit</p>
  <h1>Orbit</h1>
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

  <p class="link-line">points follow the minutes you actually spent in a call. See who is leading on
    <a class="inline" href="/leaderboard">the leaderboard ${ICON_ARROW}</a></p>

  <div class="home-cta">
    ${signedIn ? '<a class="btn" href="/dashboard">Open your dashboard</a>' : '<a class="btn" href="/login">Sign in with Slack</a>'}
    <a class="btn ghost" href="/leaderboard">Public leaderboard</a>
  </div>

  <section class="public-board" id="public-board" aria-live="polite">
    <h2>Live from the public channels</h2>
    <p class="lede">Only public channels, only opted-in names, nothing private and never message content.</p>
    <div class="stat-strip" id="public-stats"><div class="cell"><div class="k">Huddles</div><div class="v"><span class="skel" style="width:40px"></span></div></div><div class="cell"><div class="k">Hours</div><div class="v"><span class="skel" style="width:50px"></span></div></div><div class="cell"><div class="k">People</div><div class="v"><span class="skel" style="width:32px"></span></div></div><div class="cell"><div class="k">Channels</div><div class="v"><span class="skel" style="width:28px"></span></div></div></div>
    <div class="lb-box" id="public-leaderboard"><div class="lb-empty">Loading the board...</div></div>
  </section>

  <section class="home-notes">
    <div class="note-row"><b>Every huddle</b><span>Join to leave, with the gaps kept. Each huddle has its own page for whoever was in it.</span></div>
    <div class="note-row"><b>Real minutes</b><span>Points follow provable time, not guesses. Opt out of the board at any time.</span></div>
    <div class="note-row"><b>Recaps, opt in</b><span>Moments people choose to submit, with an explicit policy and a stored tick.</span></div>
    <div class="note-row"><b>No audio</b><span>Orbit never joins the call and never records anything said in it.</span></div>
  </section>
  </section>
  <footer class="foot">
    <span>Orbit. ${CREDIT_LINE}</span>
    <span><a href="/health">health</a> · <a href="/rss.xml">rss</a> · <a href="/login">sign in</a></span>
  </footer>
</main>
</div>
<script>${PUBLIC_SCRIPT}</script>
</body>
</html>`;
}

/** The public leaderboard page. Same data as the landing preview, full list. */
export function renderPublicLeaderboard({ signedIn = false, notice = '' } = {}) {
  const noticeHtml = notice ? `<p class="notice" role="status">${escapeHtml(notice)}</p>` : '';
  return `<!doctype html>
<html lang="en" data-view="leaderboard">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Leaderboard · Orbit</title>
<meta name="description" content="Public huddle leaderboard for Orbit. Public channels and opted-in members only.">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
<style>${FONT_FACES}${TOKENS}${BASE}${SHELL_STYLES}${PUBLIC_STYLES}</style>
</head>
<body>
<div class="shell">
${publicRail('leaderboard', signedIn)}
<main class="main">
  <section class="public-page" id="public-board" aria-live="polite">
    ${noticeHtml}
    <p class="kicker">orbit</p>
    <h1>leaderboard</h1>
    <p class="lede">Points from huddles in public channels. One point a minute for proven time, plus small bonuses for starting and ranking.</p>
    <div class="stat-strip" id="public-stats"><div class="cell"><div class="k">Huddles</div><div class="v"><span class="skel" style="width:40px"></span></div></div><div class="cell"><div class="k">Hours</div><div class="v"><span class="skel" style="width:50px"></span></div></div><div class="cell"><div class="k">People</div><div class="v"><span class="skel" style="width:32px"></span></div></div><div class="cell"><div class="k">Channels</div><div class="v"><span class="skel" style="width:28px"></span></div></div></div>
    <div class="lb-box" id="public-leaderboard"><div class="lb-empty">Loading the board...</div></div>
    <section class="public-channels" id="public-channels"></section>
  </section>
  <footer class="foot">
    <span>Orbit. ${CREDIT_LINE}</span>
    <span><a href="/">home</a> · <a href="/health">health</a> · <a href="/login">sign in</a></span>
  </footer>
</main>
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
<style>${FONT_FACES}${TOKENS}${BASE}
body{min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center}
.err-card{max-width:460px;display:grid;gap:10px;justify-items:center}
.code{font-family:var(--font-mono);font-size:12px;letter-spacing:.14em;color:var(--muted)}
.err-card h1{font-size:32px}
.err-card p{color:var(--ink-2);font-size:17px}
.err-card .mark{color:var(--accent);margin-bottom:2px}
.err-foot{margin-top:18px;font-size:13px;color:var(--muted)}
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
  ];
  return items
    .filter(([, , allowed]) => allowed)
    .map(
      ([id, label, allowed]) =>
        `<a class="navlink${id === view ? ' on' : ''}" href="/${id === 'dashboard' ? 'dashboard' : id}"${
          id === view ? ' aria-current="page"' : ''
        }>${label}</a>`,
    )
    .join('');
}

/** The signed-in application shell and pages. */
export function renderApp({
  signedIn = false,
  role = null,
  displayRole = null,
  isAdminViewer = false,
  view = 'dashboard',
} = {}) {
  const body = VIEWS[view] ? VIEWS[view]({ role, isAdminViewer }) : VIEWS.dashboard();
  const nav = navItems(view, { role, isAdminViewer });
  return `<!doctype html>
<html lang="en" data-view="${escapeAttr(view)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(TITLES[view] || 'Orbit')} · Orbit</title>
<meta name="robots" content="noindex,nofollow">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
<style>${FONT_FACES}${TOKENS}${BASE}${SHELL_STYLES}${APP_STYLES}</style>
</head>
<body>
<div class="shell">
<aside class="side">
  <a class="brand" href="/dashboard"><span class="mark">${ORBIT_MARK_SVG}</span>Orbit</a>
  <nav class="side-nav" aria-label="Sections">${nav}</nav>
  <div class="side-foot">
    <div class="account">
      <div class="account-row">
        <span class="state" id="state-pill"><span class="dot" id="state-dot"></span><span id="state-text">live</span></span>
        <span class="who" id="who">${escapeHtml(displayRole || role || 'member')}</span>
      </div>
      <form method="post" action="/logout"><button class="btn ghost tiny" type="submit">Sign out</button></form>
    </div>
    <div class="credit">${CREDIT_LINKS}</div>
  </div>
</aside>
<main class="main"><div class="page">${body}</div></main>
<div class="sike hidden" id="sike" role="alert"><div><b>SIKE!</b><span>You get view, but not real.</span></div></div>
<script>${APP_SCRIPT}</script>
</body>
</html>`;
}

const APP_STYLES = `
.wrapped-callout{display:flex;align-items:center;gap:16px;margin:18px 0 0;padding:16px 18px;
  border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:12px;background:var(--panel)}
.wrapped-callout:hover{text-decoration:none;border-color:var(--line-2)}
.wrapped-callout .mark{width:34px;height:34px;flex:none;color:var(--accent)}
.wrapped-callout h2{margin:0 0 2px;font-family:var(--font-heading);font-size:19px;letter-spacing:-.02em}
.wrapped-callout p{margin:0;font-size:14.5px;color:var(--muted)}
.wrapped-callout .btn{margin-left:auto;flex:none}
@media (max-width:560px){
  .wrapped-callout{flex-wrap:wrap}
  .wrapped-callout .btn{margin-left:0;width:100%;justify-content:center}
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
      <tbody id="admin-membership"></tbody></table></div></div></div>`,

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
      '<td class="nowrap"><a href="' + esc(h.url) + '">' + when(h.startedAt) + '</a></td>' +
      '<td class="nowrap">' + esc(h.channelName || h.channelId) + '</td>' +
      '<td class="num">' + length + '</td>' +
      '<td class="num">' + num.format(h.members) + '</td>' +
      '<td class="num">' + (h.points ? num.format(h.points) : '&mdash;') + '</td>' +
      '<td class="act"><a class="btn ghost tiny" href="' + esc(h.url) + '">Open</a></td>' +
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
      '<td><button class="linkish" data-channel="' + esc(c.id) + '">' + esc(c.name) + '</button></td>' +
      '<td><span class="tag"><span class="dot ' + dotClass + '"></span>' + state + '</span></td>' +
      '<td class="num">' + (c.locked ? '&mdash;' : num.format(stats.total || 0)) + '</td>' +
      '<td class="num">' + (c.locked ? '&mdash;' : num.format(stats.members || 0)) + '</td>' +
      '<td class="num">' + (c.locked ? '&mdash;' : num.format(c.managerCount || 0)) + '</td>' +
      '<td class="act"><a class="btn ghost tiny" href="/channels">Manage</a></td>' +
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
        '<td><div class="stack"><span class="name">' + esc(c.name || c.channelId) + '</span><span class="sub mono">' + esc(c.channelId) + '</span></div></td>' +
        Object.keys(FLAG_LABELS).map(function (flag) {
          const checked = flag === 'paused' ? c.paused : c[flag] === true || c[flag] === 1 || c[flag] === '1' || c[flag];
          // A bare switch with no name is a mystery to a screen reader.
          return '<td><label class="sw"><input type="checkbox" data-flag="' + flag + '" aria-label="' +
            esc((c.name || c.channelId) + ': ' + FLAG_LABELS[flag]) + '"' + (checked ? ' checked' : '') + '><i></i></label></td>';
        }).join('') +
        '<td><div class="chips">' + managers +
          '<input class="input" style="width:96px;height:24px;font-size:11px" placeholder="U0ABC123" data-add="' + esc(c.channelId) + '"></div></td>' +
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
            return '<tr><td>' + esc(c.name || c.channelId) + '</td><td class="act"><button class="btn ghost tiny" data-track="' + esc(c.channelId) + '">Track</button></td></tr>';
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
    return '<tr><td><div class="stack"><span class="name">' + esc(c.name || c.channelId) + '</span><span class="sub mono">/' + esc(s) + '/recaps</span></div></td>' +
      '<td class="num">' + num.format(c.recapCount || 0) + '</td>' +
      '<td><a class="linkish small" href="/' + encodeURIComponent(s) + '/recaps" target="_blank" rel="noopener">Open page</a></td>' +
      '<td class="act"><button class="btn ghost tiny" data-view="' + esc(c.channelId) + '" data-name="' + esc(c.name || c.channelId) + '">Review</button></td></tr>';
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
            return '<tr><td class="nowrap">' + esc(String(entry.created_at || '').slice(0, 16)) + '</td>' +
              '<td class="mono small">' + esc(entry.user_id) + '</td>' +
              '<td style="white-space:normal">' + esc(entry.body) + '</td>' +
              '<td class="small">' + (entry.links || []).map(function (link) {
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
  $('users-body').innerHTML = data.users.map(function (user) {
    return '<tr>' +
      '<td>' + personCell(user.name, '/avatar?u=' + encodeURIComponent(user.id), user.id) + '</td>' +
      '<td><span class="tag' + (user.role === 'owner' ? ' ok' : '') + '">' + esc(user.role) + '</span></td>' +
      '<td class="nowrap small muted">' + (user.lastLoginAt ? esc(String(user.lastLoginAt).slice(0, 16)) : 'never') + '</td>' +
      '<td>' + (user.optedIn ? 'on' : 'off') + '</td>' +
      '<td class="act"><button class="btn ghost tiny" data-fake="' + esc(user.id) + '" data-on="' + (user.fakeAdmin ? '1' : '0') + '">Admin: ' + (user.fakeAdmin ? 'on' : 'off') + '</button></td>' +
    '</tr>';
  }).join('') || '<tr><td colspan="5" class="empty-cell">No users.</td></tr>';

  $('users-body').addEventListener('click', function (event) {
    const button = event.target.closest('button[data-fake]');
    if (!button) return;
    button.disabled = true;
    api('/api/admin/fake-admins', { method: 'POST', body: JSON.stringify({ userId: button.dataset.fake, enabled: button.dataset.on !== '1' }) })
      .then(initUsers)
      .catch(function () { button.disabled = false; });
  });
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
  const data = await api('/api/admin');
  $('admin-permissions').innerHTML = data.permissions.map(function (p) {
    return '<tr><td>' + esc(p.label) + '</td><td><span class="tag ' + (p.granted ? 'ok' : 'bad') + '">' + (p.granted ? 'granted' : 'missing') + '</span></td><td class="small muted">' + esc(p.detail) + '</td></tr>';
  }).join('');
  const o = data.orphans;
  $('admin-orphans').innerHTML = '<tr><td class="num">' + o.total + '</td><td class="num">' + o.noChannel + '</td><td class="num">' + o.noThread + '</td><td class="num">' + o.active + '</td><td class="num">' + o.ended + '</td></tr>';
  $('admin-membership').innerHTML = Object.keys(data.membership).map(function (key) {
    return '<tr><td>' + esc(key) + '</td><td class="small muted" style="white-space:normal">' + esc(data.membership[key]) + '</td></tr>';
  }).join('');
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
            return '<tr><td class="nowrap small">' + esc(when) + '</td><td class="nowrap">' + esc(e.day) + '</td><td class="small muted">' + esc(e.model || '') + '</td><td class="num">' + money(e.amountUsd) + '</td><td class="num muted">' + money(e.dayTotalUsd) + '</td></tr>';
          }).join('')
        : '<tr><td colspan="5" class="empty-cell">No spend recorded yet. It appears here as OpenCode spends.</td></tr>';
      const days = data.days || [];
      $('oc-days').innerHTML = days.length
        ? days.map(function (d) {
            return '<tr><td class="nowrap">' + esc(d.day) + '</td><td class="num">' + money(d.costUsd) + '</td><td class="num muted">' + num.format(d.sessions || 0) + '</td></tr>';
          }).join('')
        : '<tr><td colspan="3" class="empty-cell">Nothing yet.</td></tr>';
    } catch (error) {}
  }
  await refresh();
  setInterval(refresh, 15000);
}

if (view === 'dashboard') { initAgreement(); initMyPoints().catch(function () {}); initDashboard(); }
else if (view === 'huddles') initHuddles().catch(function () {});
else if (view === 'channels') initChannels().catch(function () {});
else if (view === 'recaps') initRecaps().catch(function () {});
else if (view === 'users') initUsers().catch(function () {});
else if (view === 'messages') initMessages().catch(function () {});
else if (view === 'admin') initAdmin().catch(function () {});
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
