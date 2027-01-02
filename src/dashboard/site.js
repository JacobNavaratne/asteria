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
  SPACES_CREDIT_LINE,
  SPACES_DASHBOARD_STYLES,
  SPACES_HEADER_STYLES,
  SPACES_LANDING_STYLES,
  THEME_BOOT,
  TOKENS,
} from './ui.js';
import { wrappedYear } from './wrapped-data.js';

/**
 * Asteria's public website and signed-in app. The layout and visual language
 * are adapted from Hack Club Spaces (MIT License, Copyright (c) 2026 Hack Club).
 * See THIRD_PARTY_NOTICES.md for the full licence text.
 */

const PUBLIC_STYLES = `
.public-body{background:var(--snow);color:var(--black);font-family:var(--font-sans);font-size:var(--font-size-lg);line-height:1.5;overflow-x:hidden}
.brand-banner{display:inline-flex;align-items:center;justify-content:center;border-radius:18px}
.brand-banner img,.brand-logo img,.footer-brand-name img,.hero-logo img{object-fit:contain}
.brand-banner img{width:96px;height:96px;border-radius:20px;box-shadow:0 10px 24px rgba(0,0,0,.32)}
.hero-logo img{width:64px;height:64px;border-radius:16px}
.footer-brand-name img{width:24px;height:24px;border-radius:6px}
.kind-emoji{display:grid;place-items:center;font-size:38px;line-height:1}
.notice{margin:0 auto 20px;padding:12px 16px;max-width:1200px;border:2px solid var(--orange);border-radius:10px;background:color-mix(in srgb,var(--orange) 12%,transparent);color:var(--black);font-size:var(--font-size-base)}
.stats-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.stat-card{display:block;background:var(--ui-panel);border:2px solid var(--smoke);border-radius:var(--radius-xl);padding:18px 20px;text-align:left}
.stat-k{font-size:var(--font-size-xs);letter-spacing:.08em;text-transform:uppercase;color:var(--ui-text-muted);font-weight:700}
.stat-v{margin-top:8px;font-size:38px;line-height:1.05;font-weight:700;font-variant-numeric:tabular-nums;color:var(--black)}
.landing .stats-grid{margin:0 0 56px}
.landing .stats-grid .stat-card{background:var(--snow);border-color:var(--smoke)}
.landing .stats-section{padding:0 32px 10px}
.landing .stats-section-inner{max-width:1200px;margin:0 auto}
.leaderboard-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;flex-wrap:wrap;margin-bottom:22px}
.leaderboard-head .lede{margin:12px 0 0;color:var(--ui-text-muted);font-size:var(--font-size-md);max-width:60ch}
.section-intro{margin-bottom:18px}
.section-intro h1,.section-intro h2,.leaderboard-head h1{margin:8px 0 0;font-weight:700;color:var(--black)}
.leaderboard-head h1{font-size:var(--font-size-4xl)}
.board-card{padding:6px 18px 10px}
.lb{margin-top:0}
.lb-row{display:grid;grid-template-columns:2.2rem 2.6rem minmax(0,1fr) auto;align-items:center;gap:12px;padding:13px 4px;border-bottom:1px solid var(--ui-border-soft);color:var(--black);text-decoration:none}
a.lb-row:hover{background:var(--ui-hover);border-radius:10px;text-decoration:none;color:var(--black)}
.lb-row:last-child{border-bottom:0}
.lb-rank{color:var(--ui-text-muted);font-family:var(--font-mono);font-weight:700;font-size:var(--font-size-sm)}
.lb-rank.top{color:var(--yellow)}
.lb-avatar-wrap{position:relative;width:2.6rem;height:2.6rem;display:grid;place-items:center;overflow:hidden;border-radius:50%;border:2px solid var(--smoke);background:var(--snow)}
.lb-initial{color:var(--ui-text-muted);font-size:var(--font-size-sm);font-weight:700}
.lb-avatar{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.lb-avatar.broken{display:none}
.lb-person{display:flex;flex-direction:column;min-width:0}
.lb-name{font-size:var(--font-size-lg);font-weight:700;overflow-wrap:anywhere}
.lb-total{display:flex;flex-direction:column;align-items:flex-end;font-weight:700;font-variant-numeric:tabular-nums}
.lb-total-label{color:var(--ui-text-muted);font-size:var(--font-size-2xs);font-weight:400}
.lb-empty{padding:18px 4px;color:var(--ui-text-muted);font-size:var(--font-size-base)}
.pager{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;flex-wrap:wrap}
.pager-info{font-size:var(--font-size-sm);color:var(--ui-text-muted)}
.pager-btns{display:flex;gap:8px}
.channel-rows{border-top:1px solid var(--ui-border-soft)}
.channel-row{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:12px 2px;border-bottom:1px solid var(--ui-border-soft);font-size:var(--font-size-base)}
.channel-row:last-child{border-bottom:0}
.channel-row .cr-name{font-weight:700}
.channel-row .cr-stat{color:var(--ui-text-muted);font-size:var(--font-size-sm);text-align:right}
.channel-row .cr-private{font-style:italic}
.profile-head{display:flex;align-items:center;gap:20px;flex-wrap:wrap;margin-bottom:22px}
.profile-avatar{width:96px;height:96px;border-radius:20px;border:2px solid var(--smoke);object-fit:cover;background:var(--ui-panel)}
.profile-sub{color:var(--ui-text-muted);font-size:var(--font-size-base);margin-top:8px}
.link-line{margin:14px 0 0;font-size:var(--font-size-base);color:var(--ui-text-muted)}
.link-line a.inline{color:var(--ui-accent);font-weight:700;text-decoration:none}
.link-line a.inline:hover{color:var(--red);text-decoration:underline}
.codebox{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 8px 0 14px;border:2px solid var(--smoke);border-radius:10px;background:var(--ui-panel);font-family:var(--font-mono);font-size:var(--font-size-sm);color:var(--black)}
.codebox .accent{color:var(--red)}
.copy-btn{display:grid;place-items:center;width:28px;height:28px;border:0;border-radius:50%;background:transparent;color:var(--ui-text-muted);cursor:pointer}
.copy-btn:hover{background:var(--ui-hover);color:var(--black)}
.copy-btn.copied{color:var(--green)}
.copy-btn svg{width:15px;height:15px}
.cmd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:16px}
.cmd{background:var(--ui-panel);border:2px solid var(--smoke);border-radius:var(--radius-xl);padding:18px 20px}
.cmd-label{margin:0 0 10px;font-weight:700;font-size:var(--font-size-sm)}
@media (max-width:900px){
  .stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .cmd-grid{grid-template-columns:1fr}
}
@media (max-width:560px){
  .stats-grid{grid-template-columns:1fr}
  .stats-grid .stat-card{padding:14px}
  .stats-grid .stat-v{font-size:30px}
  .lb-row{grid-template-columns:1.5rem 2.2rem minmax(0,1fr) auto;gap:9px}
  .lb-avatar-wrap{width:2.2rem;height:2.2rem}
  .profile-avatar{width:74px;height:74px}
}
`;

function publicHeader(active, signedIn, features = {}) {
  const links = [
    ['leaderboard', 'Leaderboard', '/leaderboard'],
    ['home', 'Home', '/'],
  ]
    .filter(([id]) => id !== active && !(id === 'leaderboard' && features.publicLeaderboard === false))
    .map(
      ([id, label, href]) =>
        `<a class="nav-link" href="${href}"${id === active ? ' aria-current="page"' : ''}>${label}</a>`,
    )
    .join('');
  return `<header class="app-header">
  <div class="app-header-inner">
    <a class="brand" href="/"><span class="brand-logo">${ORBIT_MARK_SVG}</span><span class="brand-name">Asteria</span></a>
    <div class="header-end">
      <nav class="header-nav" aria-label="Main">${links}</nav>
      ${signedIn ? '<a class="btn btn-primary btn-sm" href="/dashboard">Open dashboard</a>' : '<a class="btn btn-primary btn-sm" href="/login">Sign in</a>'}
    </div>
  </div>
</header>`;
}

function publicFooter(signedIn, features = {}) {
  return `<footer class="landing-footer">
  <div class="footer-content">
    <div class="footer-main">
      <div class="footer-brand">
        <p class="footer-brand-name"><img src="/assets/asteria-logo.svg" alt="" width="24" height="24">Asteria</p>
        <p>Huddles in Slack, scored and remembered. Free and open source.</p>
      </div>
      <nav class="footer-columns" aria-label="Footer">
        <div>
          <h2 class="footer-heading">Asteria</h2>
          <ul class="footer-links">
            <li><a href="/">Home</a></li>
            ${features.publicLeaderboard === false ? '' : '<li><a href="/leaderboard">Leaderboard</a></li>'}
            <li><a href="/health">Status</a></li>
            ${signedIn ? '<li><a href="/dashboard">Open dashboard</a></li>' : '<li><a href="/login">Sign in</a></li>'}
          </ul>
        </div>
        <div>
          <h2 class="footer-heading">Credits</h2>
          <ul class="footer-links">
            <li><a href="https://www.trulle123.se/" target="_blank" rel="noopener">Logo design: Trulle123</a></li>
            <li><a href="https://hugs.gideon.zip/" target="_blank" rel="noopener">Design seed: hugs.gideon.zip</a></li>
            <li><a href="https://github.com/hackclub/spaces" target="_blank" rel="noopener">Hack Club Spaces UI (MIT)</a></li>
            <li><a href="https://github.com/JacobNavaratne/asteria" target="_blank" rel="noopener">Source</a></li>
          </ul>
        </div>
      </nav>
    </div>
    <div class="footer-bottom">
      <p>Not affiliated with, endorsed by, or sponsored by Hack Club. Asteria is an independent project.</p>
      <p>${SPACES_CREDIT_LINE}</p>
    </div>
  </div>
</footer>`;
}

const PUBLIC_SCRIPT = `
const $ = (id) => document.getElementById(id);
const num = new Intl.NumberFormat();
let publicPage = 1;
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
function renderStats(data){
  const stats = $('public-stats');
  if (!stats) return;
  const t = data.totals || {};
  stats.innerHTML = [
    ['Huddles tracked', num.format(t.huddles || 0)],
    ['Hours in huddles', esc(hours(t.seconds))],
    ['People', num.format(t.people || 0)],
    ['Public channels', num.format(t.channels || 0)],
  ].map(function (row) {
    return '<div class="stat-card"><div class="stat-k">' + row[0] + '</div><div class="stat-v">' + row[1] + '</div></div>';
  }).join('');
}
function renderChannels(data){
  const ch = $('public-channels');
  if (!ch) return;
  const channels = data.channels || [];
  ch.innerHTML = channels.length
    ? channels.map(function (c) {
        if (c.private) {
          return '<div class="channel-row"><span class="cr-name">#' + esc(c.name) + '</span><span class="cr-stat cr-private">Private channel · stats hidden</span></div>';
        }
        return '<div class="channel-row"><span class="cr-name">#' + esc(c.name) + '</span><span class="cr-stat">' +
          num.format(c.huddles || 0) + ' huddles · ' + esc(hours(c.seconds)) + 'h · ' + num.format(c.people || 0) + ' people</span></div>';
      }).join('')
    : '<div class="channel-row"><span class="cr-name">No tracked channels yet.</span><span class="cr-stat"></span></div>';
}
function renderLeaderboard(data){
  const list = $('public-leaderboard');
  if (!list) return;
  const rows = data.leaderboard || [];
  if (!rows.length) {
    list.innerHTML = '<p class="lb-empty">No points scored yet.</p>';
  } else {
    list.innerHTML = rows.map(function (row) {
      const initial = esc((row.name || '?').slice(0, 1).toUpperCase());
      const img = row.avatarUrl
        ? '<span class="lb-avatar-wrap"><span class="lb-initial">' + initial + '</span><img class="lb-avatar" src="' + esc(row.avatarUrl) + '" alt="" loading="lazy" onerror="this.classList.add(\\'broken\\')"></span>'
        : '<span class="lb-avatar-wrap"><span class="lb-initial">' + initial + '</span></span>';
      const inner = '<span class="lb-rank' + (row.rank <= 3 ? ' top' : '') + '">' + num.format(row.rank) + '</span>' +
        img +
        '<span class="lb-person"><span class="lb-name">' + esc(row.name) + '</span></span>' +
        '<span class="lb-total">' + num.format(row.points) + '<span class="lb-total-label">points</span></span>';
      return row.profilePath
        ? '<a class="lb-row" href="' + esc(row.profilePath) + '">' + inner + '</a>'
        : '<div class="lb-row">' + inner + '</div>';
    }).join('');
  }
  const pager = data.pagination || {};
  const info = $('lb-page');
  const prev = $('lb-prev');
  const next = $('lb-next');
  if (info) info.textContent = 'Page ' + (pager.page || 1) + ' of ' + (pager.totalPages || 1) + ' · ' + num.format(pager.totalPeople || 0) + ' people';
  if (prev) prev.disabled = (pager.page || 1) <= 1;
  if (next) next.disabled = (pager.page || 1) >= (pager.totalPages || 1);
}
async function loadPublic(page){
  const hasBoard = Boolean($('public-leaderboard'));
  const hasStats = Boolean($('public-stats'));
  if (!hasBoard && !hasStats) return;
  const wanted = hasBoard ? (page || publicPage) : 1;
  let data;
  try {
    const res = await fetch('/api/public?page=' + wanted + '&limit=10', { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('request failed');
    data = await res.json();
  } catch (error) {
    const fallback = $('public-leaderboard');
    if (fallback) fallback.innerHTML = '<p class="lb-empty">Live numbers are unavailable right now. Try again in a moment.</p>';
    return;
  }
  publicPage = (data.pagination && data.pagination.page) || wanted;
  renderStats(data);
  renderChannels(data);
  renderLeaderboard(data);
}
document.addEventListener('click', function (event) {
  const btn = event.target.closest && event.target.closest('[data-copy]');
  if (btn) {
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
    return;
  }
  const prev = event.target.closest && event.target.closest('#lb-prev');
  if (prev) { loadPublic(Math.max(1, publicPage - 1)); return; }
  const next = event.target.closest && event.target.closest('#lb-next');
  if (next) { loadPublic(publicPage + 1); }
});
loadPublic(1);
`;

function publicShell({ title, description, active, signedIn, features = {}, body, scripts = '' }) {
  return `<!doctype html>
<html lang="en" data-view="${active}" data-theme="gruvbox">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="/assets/asteria-logo.svg" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}${SPACES_HEADER_STYLES}${SPACES_LANDING_STYLES}${PUBLIC_STYLES}</style>
</head>
<body class="public-body">
${body}
${scripts ? `<script>${scripts}</script>` : ''}
</body>
</html>`;
}

const LANDING_FEATURE_PATHS = [
  [
    'M16.73 4.527a1 1 0 0 1 .77.973v8h4a1 1 0 0 1 .894 1.447l-6 12A1 1 0 0 1 14.5 26.5v-8h-4a1 1 0 0 1-.894-1.447l6-12a1 1 0 0 1 1.124-.526zM12.118 16.5H15.5a1 1 0 0 1 1 1v4.764l3.382-6.764H16.5a1 1 0 0 1-1-1V9.736L12.118 16.5z',
  ],
  [
    'M19.196 6.238C18.44 6.041 17.479 5.999 16 6c-1.479-.001-2.44.041-3.195.238-.606.15-.826.343-.976.551-.208.291-.451.872-.613 2.111-.119.895-.178 1.972-.202 3.315C12.316 12.052 13.951 12 16 12s3.684.052 4.986.215c-.024-1.343-.083-2.42-.201-3.315-.162-1.239-.406-1.82-.614-2.111-.15-.208-.37-.401-.976-.551zm3.797 6.403C22.894 4.897 21.803 4 16.001 4s-6.893.897-6.992 8.641c-2.604.885-3.008 2.911-3.008 7.359 0 7 1 8 10 8s10-1 10-8c0-4.448-.404-6.474-3.008-7.359zm-5.992 8.092a2 2 0 1 0-2 0V22a1 1 0 0 0 2 0v-1.267z',
  ],
  [
    'M16 6C21.1 6 23.247 6.576 24.336 7.665C25.425 8.754 26 10.9 26 16C26 21.1 25.425 23.247 24.336 24.336C23.247 25.425 21.1 26 16 26C10.9 26 8.753 25.425 7.664 24.336C6.575 23.247 6 21.1 6 16C6 10.9 6.575 8.753 7.664 7.665C8.753 6.576 10.9 6 16 6ZM28 16C28 6 26 4 16 4C6 4 4 6 4 16C4 26 6 28 16 28C26 28 28 26 28 16Z',
    'M13.313 23.948C13.318 24.831 13.328 27.397 13.328 27.647H18.742C18.742 27.532 18.743 27.122 18.745 26.573C18.749 25.464 18.755 23.791 18.755 22.845C18.755 21.858 18.406 21.212 18.014 20.885C20.447 20.624 23 19.729 23 15.664C23 14.509 22.577 13.565 21.877 12.825C21.99 12.557 22.365 11.481 21.769 10.025C21.769 10.025 20.854 9.74 18.769 11.109C17.896 10.874 16.962 10.757 16.035 10.753C15.106 10.757 14.172 10.874 13.301 11.109C11.215 9.74 10.298 10.025 10.298 10.025C9.704 11.481 10.078 12.557 10.191 12.825C9.493 13.565 9.067 14.509 9.067 15.664C9.067 19.719 11.616 20.627 14.041 20.894C13.729 21.158 13.447 21.625 13.348 22.308C12.726 22.579 11.144 23.046 10.17 21.429C10.17 21.429 9.593 20.413 8.497 20.338C8.497 20.338 7.431 20.325 8.422 20.981C8.422 20.981 9.138 21.307 9.635 22.529C9.635 22.529 10.276 24.587 13.313 23.948Z',
  ],
];

function featureIconSvg(paths) {
  return `<svg class="feature-icon" viewBox="0 0 32 32" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" aria-hidden="true">${paths.map((d) => `<path d="${d}"></path>`).join('')}</svg>`;
}

export function renderLanding({ signedIn = false, notice = '', features = {} } = {}) {
  const noticeHtml = notice ? `<p class="notice" role="status">${escapeHtml(notice)}</p>` : '';
  const kinds = [
    ['🎧', 'Tracked huddles', 'Every tracked channel, live'],
    ['🎯', 'Random targets', 'One challenge per huddle'],
    ['🏆', 'Points and ranks', 'One point a minute plus bonuses'],
    ['🎵', 'HuddleFM', 'Songs, artists and recaps'],
    ['🎬', 'Wrapped', 'Your huddle year, as a story'],
  ];
  const featureCards = [
    {
      paths: LANDING_FEATURE_PATHS[0],
      title: 'Live scoring',
      description: 'Asteria tracks every huddle, scores proven time and awards points when it ends.',
    },
    {
      paths: LANDING_FEATURE_PATHS[1],
      title: 'No audio or scraping',
      description: 'Only huddle metadata is kept. No audio is stored and no message text is kept.',
    },
    {
      paths: LANDING_FEATURE_PATHS[2],
      title: 'Open and public',
      description:
        'A public leaderboard covering every tracked channel. Private channels keep their names and hide their stats.',
    },
  ];
  const primaryAction = signedIn
    ? '<a class="btn btn-primary btn-hero" href="/dashboard">Open your dashboard</a>'
    : '<a class="btn btn-primary btn-hero" href="/login">Sign in with Hack Club</a>';
  const leaderboardAction =
    features.publicLeaderboard === false
      ? ''
      : '<a class="btn btn-secondary btn-hero" href="/leaderboard">See the leaderboard</a>';
  return publicShell({
    title: 'asteria · huddles scored and remembered',
    description:
      'Asteria tracks huddles in Slack, keeps the leaderboard and shows your huddle year. No audio and no scraping.',
    active: 'home',
    signedIn,
    features,
    body: `<div class="landing">
  <a class="flag-banner brand-banner" href="/" aria-label="Asteria"><img src="/assets/asteria-logo.svg" alt="" width="96" height="96"></a>
  ${noticeHtml}
  <section class="hero">
    <div class="hero-content">
      <div class="hero-logo"><img src="/assets/asteria-logo.svg" alt="" width="64" height="64"></div>
      <h1 class="hero-title">Asteria</h1>
      <p class="hero-subtitle">Huddles in Slack. Scored and remembered.</p>
      <p class="hero-description">Huddles in Slack, <em>scored</em> and remembered. Asteria tracks every huddle, draws a target, keeps the leaderboard and gives you a page for your huddle year. No audio and no scraping.</p>
      <div class="hero-actions">
        ${primaryAction}
        ${leaderboardAction}
      </div>
    </div>
    <div class="hero-visual">
      <div class="browser-mockup">
        <div class="browser-header">
          <div class="browser-dots"><span class="dot red"></span><span class="dot yellow"></span><span class="dot green"></span></div>
          <div class="browser-url">asteria.navaratne.uk</div>
        </div>
        <div class="browser-content">
          <div class="code-preview">
            <div class="code-line"><span class="keyword">const</span> <span class="variable">huddle</span> = <span class="keyword">await</span> <span class="function">asteria</span>.<span class="function">track</span>(<span class="string">"#lounge"</span>);</div>
            <div class="code-line"><span class="keyword">const</span> <span class="variable">target</span> = <span class="keyword">await</span> <span class="variable">huddle</span>.<span class="function">drawTarget</span>();</div>
            <div class="code-line"></div>
            <div class="code-line"><span class="keyword">async function</span> <span class="function">finishHuddle</span>() {</div>
            <div class="code-line">&nbsp;&nbsp;<span class="keyword">await</span> <span class="variable">huddle</span>.<span class="function">score</span>();</div>
            <div class="code-line">&nbsp;&nbsp;<span class="keyword">return</span> <span class="string">"42m · 6 people · +15 bonus"</span>;</div>
            <div class="code-line">}</div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="stats-section" aria-label="Public stats">
    <div class="stats-section-inner">
      <div class="stats-grid" id="public-stats">
        <div class="stat-card"><div class="stat-k">Loading</div><div class="stat-v">...</div></div>
      </div>
    </div>
  </section>

  <section class="features">
    <div class="features-container">
      <h2 class="section-title">Everything you need to huddle</h2>
      <p class="section-subtitle">Five ways Asteria keeps score, zero setup, right in Slack.</p>
      <ul class="kinds">
        ${kinds
          .map(
            ([icon, name, summary]) =>
              `<li class="kind"><span class="kind-logo kind-emoji" aria-hidden="true">${icon}</span><h3 class="kind-name">${name}</h3><p class="kind-summary">${summary}</p></li>`,
          )
          .join('')}
      </ul>
      <div class="features-grid">
        ${featureCards
          .map(
            (feature) =>
              `<div class="feature-card">${featureIconSvg(feature.paths)}<h3 class="feature-title">${feature.title}</h3><p class="feature-description">${feature.description}</p></div>`,
          )
          .join('')}
      </div>
    </div>
  </section>

  <section class="code-section">
    <div class="code-section-container">
      <div class="code-section-content">
        <h2 class="section-title">Try it in Slack</h2>
        <p class="section-subtitle">Mention Asteria in a huddle thread for live stats, or DM it <strong>dashboard</strong> for a sign in link. No audio and no scraping.</p>
        ${signedIn ? '<a class="btn btn-primary btn-hero" href="/dashboard">Open your dashboard</a>' : '<a class="btn btn-primary btn-hero" href="/login">Sign in with Hack Club</a>'}
      </div>
      <div class="code-section-visual">
        <div class="code-block">
          <div class="code-block-header"><span class="code-filename">asteria.js</span></div>
          <div class="code-block-content">
            <div class="code-line"><span class="keyword">async function</span> <span class="function">joinHuddle</span>() {</div>
            <div class="code-line">&nbsp;&nbsp;<span class="keyword">const</span> <span class="variable">huddle</span> = <span class="keyword">await</span> <span class="function">asteria</span>.<span class="function">track</span>(<span class="string">"#lounge"</span>);</div>
            <div class="code-line">&nbsp;&nbsp;<span class="keyword">const</span> <span class="variable">target</span> = <span class="keyword">await</span> <span class="variable">huddle</span>.<span class="function">drawTarget</span>();</div>
            <div class="code-line">&nbsp;&nbsp;<span class="keyword">return</span> <span class="variable">target</span>;</div>
            <div class="code-line">}</div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="cta-section">
    <div class="cta-container">
      <h2 class="cta-title">Ready to see your huddle year?</h2>
      <p class="cta-subtitle">Sign in with Hack Club to see your points, huddles and Wrapped.</p>
      ${signedIn ? '<a class="btn btn-primary btn-hero large" href="/dashboard">Open your dashboard</a>' : '<a class="btn btn-primary btn-hero large" href="/login">Sign in with Hack Club</a>'}
    </div>
  </section>

  ${publicFooter(signedIn, features)}
</div>`,
    scripts: PUBLIC_SCRIPT,
  });
}

/** The public leaderboard page: top 10 per page, public stats and channels. */
export function renderPublicLeaderboard({ signedIn = false, notice = '', features = {} } = {}) {
  const noticeHtml = notice ? `<p class="notice" role="status">${escapeHtml(notice)}</p>` : '';
  return publicShell({
    title: 'leaderboard · asteria',
    description:
      'Public huddle leaderboard for Asteria. Every tracked channel counts; private channel stats stay hidden.',
    active: 'leaderboard',
    signedIn,
    features,
    body: `<div class="landing">
  ${publicHeader('leaderboard', signedIn, features)}
  <main class="page page-narrow">
    ${noticeHtml}
    <div class="leaderboard-head">
      <div>
        <p class="kicker">Public board</p>
        <h1>Leaderboard</h1>
        <p class="lede">One point a minute for proven time, plus bonuses for starting, ranking and completing the huddle target. Ten people per page.</p>
      </div>
      <a class="btn btn-secondary btn-sm" href="/">Back home</a>
    </div>
    <div class="stats-grid" id="public-stats">
      <div class="stat-card"><div class="stat-k">Loading</div><div class="stat-v">...</div></div>
    </div>
    <section class="section" aria-live="polite">
      <div class="section-head"><div><p class="kicker">People</p><h2>The leaderboard</h2></div><span class="pager-info" id="lb-page">Loading...</span></div>
      <div class="panel board-card"><div class="lb" id="public-leaderboard"><p class="lb-empty">Loading the board...</p></div></div>
      <div class="pager">
        <div class="pager-info">Opted-out people, banned accounts and user bots are left off.</div>
        <div class="pager-btns">
          <button class="btn btn-secondary btn-sm" id="lb-prev" type="button">Previous</button>
          <button class="btn btn-secondary btn-sm" id="lb-next" type="button">Next</button>
        </div>
      </div>
    </section>
    <section class="section">
      <div class="section-head"><div><p class="kicker">Channels</p><h2>Where people huddle</h2></div></div>
      <p class="muted small" style="margin:-4px 0 12px">Public channels show all stats. Private channel names are visible, but their stats stay hidden.</p>
      <div class="panel board-card"><div class="channel-rows" id="public-channels"></div></div>
    </section>
  </main>
  ${publicFooter(signedIn, features)}
</div>`,
    scripts: PUBLIC_SCRIPT,
  });
}

export function renderPublicProfile({ profile = {}, stats = {}, channels = [], signedIn = false, features = {} } = {}) {
  const name = profile.name || 'Asteria member';
  const initial = (name.match(/[a-z0-9]/i) || ['?'])[0].toUpperCase();
  const avatar = profile.avatarUrl
    ? `<img class="profile-avatar" src="${escapeAttr(profile.avatarUrl)}" alt="" onerror="this.style.display='none'">`
    : `<span class="profile-avatar" style="display:grid;place-items:center;font-size:34px;font-weight:700">${escapeHtml(initial)}</span>`;
  const subParts = [profile.pronouns, profile.realName].filter(Boolean).map(escapeHtml);
  const rows = channels.length
    ? channels
        .map(
          (channel) =>
            `<div class="channel-row"><span class="cr-name">#${escapeHtml(channel.name)}</span><span class="cr-stat">${Number(channel.huddles || 0)} huddles · ${Math.round((Number(channel.seconds) || 0) / 360) / 10}h · ${Number(channel.points || 0)} points</span></div>`,
        )
        .join('')
    : '<div class="channel-row"><span class="cr-name">No public channel huddles yet.</span><span class="cr-stat"></span></div>';
  return publicShell({
    title: `${name} (@${profile.username}) · asteria`,
    description: `Huddle stats for ${name} on Asteria.`,
    active: 'leaderboard',
    signedIn,
    features,
    body: `<div class="landing">
  ${publicHeader('leaderboard', signedIn, features)}
  <main class="page page-narrow">
    <div class="profile-head">
      ${avatar}
      <div>
        <p class="kicker">@${escapeHtml(profile.username)}</p>
        <h1 style="margin:6px 0 0;font-size:var(--font-size-4xl)">${escapeHtml(name)}</h1>
        ${subParts.length ? `<p class="profile-sub">${subParts.join(' · ')}</p>` : ''}
      </div>
    </div>
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-k">Points</div><div class="stat-v">${Number(stats.points || 0).toLocaleString()}</div></div>
      <div class="stat-card"><div class="stat-k">Rank</div><div class="stat-v">${stats.rank ? '#' + Number(stats.rank) : '-'}</div></div>
      <div class="stat-card"><div class="stat-k">Huddles</div><div class="stat-v">${Number(stats.huddles || 0).toLocaleString()}</div></div>
      <div class="stat-card"><div class="stat-k">Hours in huddles</div><div class="stat-v">${(Math.round(((Number(stats.seconds) || 0) / 3600) * 10) / 10).toLocaleString()}</div></div>
    </div>
    <section class="section" style="margin-top:24px">
      <div class="section-head"><h2>Where they huddle</h2></div>
      <div class="panel board-card"><div class="channel-rows">${rows}</div></div>
    </section>
    <p class="link-line"><a class="inline" href="/leaderboard">Back to the leaderboard ${ICON_ARROW}</a></p>
  </main>
  ${publicFooter(signedIn, features)}
</div>`,
  });
}

export const LANDING_NOTICES = {
  'hackclub-auth':
    'Sign in with Hack Club is not configured on this copy of Asteria yet. Add HACKCLUB_AUTH_CLIENT_ID and HACKCLUB_AUTH_CLIENT_SECRET.',
  hackclub: 'Hack Club Auth did not finish the sign in. Try again, or DM Asteria for a sign in link.',
  'hackclub-slack':
    'Your Hack Club account is not linked to a Hack Club Slack account yet. Sign in to Slack once, then try again.',
  banned: 'That account cannot sign in to Asteria right now.',
  slack: 'Slack did not finish the sign in. Try again, or DM Asteria for a sign in link.',
  'dm-link': 'Sign in is not set up on this copy of Asteria. DM the bot and it will send you a link.',
  'slack-removed': 'Slack sign in has been replaced by Sign in with Hack Club.',
  expired: 'That sign in link has expired. Ask Asteria for a new one in Slack.',
};

export function renderErrorPage({ title = 'Not found', heading, body = '', status = 404 } = {}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · Asteria</title>
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/assets/asteria-logo.svg" type="image/svg+xml">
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
  <p><a href="/dashboard">Back to Asteria</a></p>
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
  feedback: 'Feedback',
  daily: 'Daily update',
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
  feedback: '💬',
  daily: '📣',
  opencode: '🪙',
  users: '👥',
  messages: '✉️',
  admin: '⚙️',
  settings: '🎨',
};

function sectionLinks({ role, features = {} }) {
  const admin = role === 'owner' || role === 'admin';
  const manager = admin || role === 'manager';
  const items = [
    ['dashboard', 'Dashboard', '/dashboard', true, true],
    ['wrapped', 'Wrapped', '/wrapped', features.wrapped !== false, true],
    ['huddles', 'Huddles', '/huddles', manager, true],
    ['channels', 'Channels', '/channels', manager, true],
    ['daily', 'Daily update', '/daily', manager, false],
    ['admin', 'Admin', '/admin', admin, true],
    ['users', 'Users', '/users', admin, false],
    ['messages', 'Messages', '/messages', admin, false],
    ['opencode', 'OpenCode', '/opencode', admin, false],
    ['feedback', 'Feedback', '/feedback', features.feedback !== false, false],
    ['settings', 'Settings', '/settings', true, false],
  ];
  return items
    .filter(([, , , allowed]) => allowed)
    .map(([id, label, href, , primary]) => ({ id, label, href, primary }));
}

function appHeader(view, { role, features, who, avatarHtml }) {
  const links = sectionLinks({ role, features });
  const primary = links.filter((link) => link.primary);
  const secondary = links.filter((link) => !link.primary);
  const navLink = (link, className = 'nav-link') =>
    `<a class="${className}" href="${link.href}"${link.id === view ? ' aria-current="page"' : ''} data-page="${link.id}">${link.label}</a>`;
  return `<header class="app-header">
  <div class="app-header-inner">
    <a class="brand" href="/dashboard"><span class="brand-logo">${ORBIT_MARK_SVG}</span><span class="brand-name">Asteria</span></a>
    <div class="header-end">
      <nav class="header-nav" aria-label="Main">
        ${primary.map((link) => navLink(link)).join('\n        ')}
      </nav>
      <div class="nav-menu">
        <button type="button" class="nav-toggle" id="nav-toggle" aria-label="Pages" aria-haspopup="menu" aria-expanded="false" aria-controls="nav-panel">
          <svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"></path></svg>
        </button>
        <div class="account-menu nav-panel hidden" id="nav-panel" role="menu" aria-label="Pages">
          ${links.map((link) => `<a class="account-menu-item" role="menuitem" href="${link.href}"${link.id === view ? ' aria-current="page"' : ''}>${link.label}</a>`).join('\n          ')}
        </div>
      </div>
      <span class="header-status"><span class="dot" id="state-dot"></span><span id="state-text">live</span></span>
      <div class="account">
        <button type="button" class="account-button" id="account-button" aria-label="Account menu for ${escapeAttr(who)}" aria-haspopup="menu" aria-expanded="false" aria-controls="account-menu">
          ${avatarHtml}
        </button>
        <div class="account-menu hidden" id="account-menu" role="menu" aria-label="Account">
          <p class="account-menu-name">${escapeHtml(who)}</p>
          <div class="account-menu-divider" role="separator"></div>
          ${secondary.map((link) => navLink(link, 'account-menu-item')).join('\n          ')}
          <div class="account-menu-divider" role="separator"></div>
          <form method="post" action="/logout"><button type="submit" class="account-menu-item account-menu-danger" role="menuitem">Sign out</button></form>
        </div>
      </div>
    </div>
  </div>
</header>`;
}

/** The signed-in application shell and pages. */
export function renderApp({
  signedIn = false,
  role = null,
  displayName = '',
  userProfile = null,
  theme = 'gruvbox',
  joinPrompt = null,
  features = {},
  view = 'dashboard',
} = {}) {
  const body = VIEWS[view] ? VIEWS[view]({ role, features }) : VIEWS.dashboard({ features });
  const themeId = ORBIT_THEMES.some((entry) => entry.id === theme) ? theme : 'gruvbox';
  const themeAttr = ` data-theme="${escapeAttr(themeId)}"`;
  const who = userProfile?.displayName || userProfile?.realName || displayName || role || 'member';
  const initial = (String(who).match(/[a-z0-9]/i) || ['?'])[0].toUpperCase();
  const avatarHtml = userProfile?.imageUrl
    ? `<img class="account-avatar account-photo" src="${escapeAttr(userProfile.imageUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none'">`
    : `<span class="account-avatar" aria-hidden="true">${escapeHtml(initial)}</span>`;
  const joinModal = joinPrompt
    ? `<div class="modal-backdrop" id="join-prompt" data-channel-id="${escapeAttr(joinPrompt.id)}" data-channel-name="${escapeAttr(joinPrompt.name)}" role="dialog" aria-modal="true" aria-labelledby="join-title">
  <div class="modal-card join-modal">
    <p class="kicker">welcome to asteria</p>
    <h2 id="join-title">Join #${escapeHtml(joinPrompt.name)} in Slack</h2>
    <p class="modal-body">Huddle alerts and the daily chatter happen there. One click and Asteria adds you to the channel.</p>
    <div class="modal-actions">
      <button class="btn btn-primary" type="button" id="join-channel-btn">Join #${escapeHtml(joinPrompt.name)}</button>
    </div>
    <p class="join-error hidden" id="join-error" role="status"></p>
    <a class="join-open hidden" id="join-open" href="https://slack.com/app_redirect?channel=${encodeURIComponent(joinPrompt.id)}" target="_blank" rel="noopener">Open #${escapeHtml(joinPrompt.name)} in Slack</a>
    <button class="linkish small join-skip" type="button" id="join-skip">Not now</button>
  </div>
</div>`
    : '';
  return `<!doctype html>
<html lang="en" data-view="${escapeAttr(view)}" data-role="${escapeAttr(role || '')}"${themeAttr}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(TITLES[view] || 'Asteria')} · Asteria</title>
<meta name="robots" content="noindex,nofollow">
<meta name="color-scheme" content="dark">
<link rel="icon" href="/assets/asteria-logo.svg" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}${SHELL_STYLES}${SPACES_DASHBOARD_STYLES}${APP_STYLES}</style>
</head>
<body class="app-body">
${appHeader(view, { role, features, who, avatarHtml })}
<main id="main" class="app-main">
  <div id="content" class="content"><div class="page">${body}</div></div>
</main>
${joinModal}
<script>${APP_SCRIPT}</script>
</body>
</html>`;
}

const APP_STYLES = `
.btn-block{width:100%}
.app-main{min-height:calc(100vh - 73px)}
.header-status{display:inline-flex;align-items:center;gap:6px;padding:0 8px;height:36px;font-size:12px;font-weight:700;color:var(--text-muted);white-space:nowrap}
.account-menu form{margin:0}
.actions-bar .filter-select{min-width:150px}
#channels-grid{min-height:160px}
.wrapped-callout{display:flex;align-items:center;gap:14px;margin:0 0 24px;padding:14px 18px;
  border-radius:var(--radius-xl);background:var(--ui-panel);border:2px solid var(--smoke);color:var(--black)}
.wrapped-callout:hover{text-decoration:none;color:var(--text-default)}
.wrapped-callout .mark{width:34px;height:34px;flex:none;color:var(--accent)}
.wrapped-callout h2{margin:0 0 2px;font-size:15px;letter-spacing:-.01em;font-weight:600}
.wrapped-callout p{margin:0;font-size:12.5px;color:var(--text-muted)}
.wrapped-callout .btn{margin-left:auto;flex:none}
.wrapped-callout .mark img{width:100%;height:100%;border-radius:8px;object-fit:contain}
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
.theme-swatch.catboy{background:linear-gradient(135deg,#11111b,#1e1e2e 55%,#313244);color:#89b4fa;border-color:#45475a}
.theme-swatch.gruvbox{background:linear-gradient(135deg,#0f0f14,#1a1a1f 55%,#2a2a2f);color:#ff4060;border-color:#3a3a42}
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
.admin-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 16px;padding:4px;background:var(--surface);border-radius:999px;box-shadow:var(--shadow-card);width:fit-content;max-width:100%;overflow-x:auto}
.admin-tab{display:inline-flex;align-items:center;min-height:34px;padding:0 14px;border:0;border-radius:999px;background:transparent;color:var(--text-muted);font-weight:600;font-size:12.5px;cursor:pointer;white-space:nowrap}
.admin-tab:hover{color:var(--text-default);background:var(--bg-hover)}
.admin-tab.on{background:var(--accent);color:var(--on-accent)}
.admin-panel{display:block}
.check-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.check-item{display:flex;align-items:flex-start;gap:10px;padding:11px 12px;border-radius:12px;border:1px solid var(--border-default);background:var(--bg-sheet);cursor:pointer}
.check-item:hover{border-color:var(--border-strong)}
.check-item input{margin-top:3px;width:16px;height:16px;accent-color:var(--accent)}
.check-item .ci-name{font-weight:600;font-size:13px}
.check-item .ci-desc{display:block;color:var(--text-muted);font-size:12px;margin-top:2px;line-height:1.4}
.check-item .ci-meta{display:block;color:var(--text-faint);font-family:var(--font-mono);font-size:11px;margin-top:3px}
.user-modal{max-width:720px;max-height:min(86vh,820px);overflow-y:auto}
.modal-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
.modal-title{font-family:var(--font-heading);font-size:24px;line-height:1.05}
.ud-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:12px}
.ud-head .av{width:52px;height:52px;font-size:18px}
.ud-name{font-family:var(--font-heading);font-size:28px;line-height:1}
.ud-sub{color:var(--text-muted);font-size:12.5px;margin-top:3px}
.ud-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}
.ud-stat{padding:10px 12px;border-radius:12px;background:var(--bg-sheet);border:1px solid var(--border-default)}
.ud-stat .k{font-size:11px;color:var(--text-muted)}
.ud-stat .v{font-family:var(--font-heading);font-size:24px;line-height:1.05;margin-top:4px}
.ud-block{margin-top:14px;padding-top:12px;border-top:1px solid var(--border-default)}
.ud-block h3{font-family:var(--font-heading);font-size:20px;font-weight:400;margin:0 0 8px}
.ud-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ud-perms{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.ud-huddles{display:grid;gap:4px;max-height:220px;overflow:auto}
.ud-huddle{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--border-default)}
.trigger-list{display:grid;gap:10px}
.trigger-card{background:var(--surface);border-radius:14px;box-shadow:var(--shadow-card);padding:14px 16px}
.trigger-card .tc-top{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}
.trigger-card .tc-name{font-weight:600;font-size:14px}
.trigger-card .tc-words{font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);margin-top:4px;overflow-wrap:anywhere}
.trigger-card .tc-responses{font-size:12.5px;color:var(--text-muted);margin-top:6px;white-space:pre-wrap;overflow-wrap:anywhere}
.feedback-admin-item{background:var(--surface);border-radius:14px;box-shadow:var(--shadow-card);padding:14px 16px;margin-bottom:10px}
.feedback-admin-item .fa-top{display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:8px;flex-wrap:wrap}
.feedback-admin-item p{margin:0 0 8px;font-size:13.5px;white-space:pre-wrap;overflow-wrap:anywhere}
.feedback-admin-item textarea{min-height:54px}
.channel-cards{display:grid;gap:12px}
.channel-card{background:var(--surface);border-radius:16px;box-shadow:var(--shadow-card);padding:16px 18px}
.channel-card .cc-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px}
.channel-card .cc-name{font-family:var(--font-heading);font-size:24px;line-height:1.05}
.channel-card .cc-id{font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);margin-top:2px}
.channel-card .cc-flags{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0}
.channel-card .cc-flag{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--border-default);border-radius:12px;background:var(--bg-sheet);font-size:12.5px}
#d-body .cc-flag{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px}
#d-body textarea{min-height:110px}
#d-questions li{display:block}
#d-questions .n{white-space:normal;font-weight:400}
#d-contact:empty,.pick-results:empty,.pick-note:empty{display:none}
.pick-results{display:grid;gap:2px;padding:4px;border:1px solid var(--border-default);border-radius:12px;background:var(--bg-sheet)}
.pick-results button{display:block;width:100%;min-height:38px;padding:7px 10px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer;overflow-wrap:anywhere}
.pick-results button:hover,.pick-results button:focus-visible{background:var(--accent-soft)}
.pick-results .muted{margin-left:6px;font-size:12px}
.pick-results img{width:22px;height:22px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:8px}
.people-box{display:grid;gap:6px}
.channel-card .cc-flag.danger{border-color:color-mix(in oklab,var(--crimson) 40%,transparent)}
.channel-card .cc-managers{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px}
.channel-card .cc-managers-label{font-size:11.5px;color:var(--text-muted);font-weight:500}
.channel-card .people-box{flex:1 1 100%}
.channel-card .people-box>*{max-width:360px}
@media (max-width:900px){.channel-card .cc-flags{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:560px){.channel-card .cc-flags{grid-template-columns:1fr}.channel-card .people-box>*{max-width:none}}
@media (max-width:700px){.ud-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.ud-perms,.check-grid{grid-template-columns:1fr}}
@media (max-width:900px){.theme-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:760px){.header-status{display:none}}
@media (max-width:560px){
  .wrapped-callout{flex-wrap:wrap;padding:12px 14px}
  .wrapped-callout .btn{margin-left:0;width:100%;justify-content:center;min-height:44px}
  .modal-actions .btn{min-height:44px}
  .theme-opt{min-height:44px;padding:9px}
}
.hfm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.hfm-grid .panel{padding:14px 16px}
.hfm-grid h3{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-muted);margin:0 0 8px;font-weight:600}
@media (max-width:800px){.hfm-grid{grid-template-columns:1fr}}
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
  dashboard: ({ role, features = {} } = {}) => {
    const manager = ['manager', 'admin', 'owner'].includes(role);
    return `  <h1 class="visually-hidden">Overview</h1>

  <div class="actions-bar">
    <input class="search-input" id="dash-search" type="search" aria-label="Search channels" placeholder="Search channels">
    <select class="filter-select" id="dash-visibility" aria-label="Visibility">
      <option value="all">All channels</option>
      <option value="public">Public</option>
      <option value="private">Private</option>
    </select>
    <select class="filter-select" id="dash-status" aria-label="Status">
      <option value="all">Any status</option>
      <option value="live">Live now</option>
      <option value="tracking">Tracking</option>
      <option value="paused">Paused</option>
      <option value="off">Off</option>
    </select>
    <div class="toolbar-end">
      <div class="view-switcher" role="group" aria-label="View">
        <button type="button" class="view-tab active" id="dash-view-grid" title="Grid" aria-label="Grid" aria-pressed="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"></rect><rect x="13" y="4" width="7" height="7" rx="1.5"></rect><rect x="4" y="13" width="7" height="7" rx="1.5"></rect><rect x="13" y="13" width="7" height="7" rx="1.5"></rect></svg>
        </button>
        <button type="button" class="view-tab" id="dash-view-list" title="List" aria-label="List" aria-pressed="false">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"></path></svg>
        </button>
      </div>
      <button type="button" class="btn btn-icon" id="dash-refresh" title="Refresh" aria-label="Refresh channels">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"></path><path d="M21 3v5h-5"></path></svg>
      </button>
      <span class="space-limit" id="dash-channel-count"></span>
      ${manager ? '<a class="btn btn-primary" href="/huddles"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>All huddles</a>' : '<a class="btn btn-primary" href="/wrapped">Open Wrapped</a>'}
    </div>
  </div>

  <div class="spaces-grid" id="channels-grid" aria-live="polite">
    <article class="space-card" aria-hidden="true"><div class="space-header"><div class="space-identity"><span class="space-logo space-logo-fallback">#</span><span class="skel" style="width:140px"></span></div></div><p class="space-meta"><span class="skel" style="width:180px"></span></p><div class="space-actions"><div class="primary-actions"><span class="btn skel" style="width:96px;min-height:40px;border:0"></span></div></div></article>
    <article class="space-card" aria-hidden="true"><div class="space-header"><div class="space-identity"><span class="space-logo space-logo-fallback">#</span><span class="skel" style="width:140px"></span></div></div><p class="space-meta"><span class="skel" style="width:180px"></span></p><div class="space-actions"><div class="primary-actions"><span class="btn skel" style="width:96px;min-height:40px;border:0"></span></div></div></article>
    <article class="space-card" aria-hidden="true"><div class="space-header"><div class="space-identity"><span class="space-logo space-logo-fallback">#</span><span class="skel" style="width:140px"></span></div></div><p class="space-meta"><span class="skel" style="width:180px"></span></p><div class="space-actions"><div class="primary-actions"><span class="btn skel" style="width:96px;min-height:40px;border:0"></span></div></div></article>
  </div>

  <section class="section" style="margin-top:24px" aria-label="Summary">
    <div class="section-head"><h2>This week at a glance</h2><span class="tag" id="channels-tag">bot membership</span></div>
    <div class="kpis" style="margin-bottom:0">
      <div class="kpi"><div class="k">Huddles live</div><div class="v" id="k-active"><span class="skel" style="width:30px"></span></div><div class="h">right now</div></div>
      <div class="kpi"><div class="k">Ended, 24h</div><div class="v" id="k-24h"><span class="skel" style="width:30px"></span></div><div class="h">last day</div></div>
      <div class="kpi"><div class="k">People</div><div class="v" id="k-people"><span class="skel" style="width:30px"></span></div><div class="h">in tracked huddles</div></div>
      <div class="kpi"><div class="k">Points</div><div class="v" id="k-points"><span class="skel" style="width:46px"></span></div><div class="h">awarded</div></div>
      <div class="kpi"><div class="k">Channels</div><div class="v" id="k-channels"><span class="skel" style="width:30px"></span></div><div class="h">bot is in</div></div>
    </div>
  </section>

  <a class="wrapped-callout${features.wrapped === false ? ' hidden' : ''}" href="/wrapped">
    <span class="mark">${ORBIT_MARK_SVG}</span>
    <div>
      <h2>Your ${wrappedYear()} Wrapped is ready</h2>
      <p>Every huddle, hour and person, as a story. Sound on.</p>
    </div>
    <span class="btn btn-primary">Open Wrapped</span>
  </a>

  <div class="grid-2" style="margin-top:24px">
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

  <section class="section" id="huddlefm-section">
    <div class="section-head"><h2>HuddleFM</h2><span class="tag" id="hfm-tag">from session recaps</span></div>
    <div class="kpis four">
      <div class="kpi"><div class="k">Listening time</div><div class="v" id="hfm-listening">0m</div><div class="h">HuddleFM sessions</div></div>
      <div class="kpi"><div class="k">Songs played</div><div class="v" id="hfm-songs-played">0</div><div class="h">from recaps</div></div>
      <div class="kpi"><div class="k">Songs added</div><div class="v" id="hfm-songs-added">0</div><div class="h">requested by people</div></div>
      <div class="kpi"><div class="k">Unique artists</div><div class="v" id="hfm-artists-count">0</div><div class="h">different artists</div></div>
    </div>
    <div class="hfm-grid">
      <div class="panel"><h3>Most songs added</h3><ol class="lead" id="hfm-requesters"><li><span class="skel" style="width:100%"></span></li></ol></div>
      <div class="panel"><h3>Top artists</h3><ol class="lead" id="hfm-artists"><li><span class="skel" style="width:100%"></span></li></ol></div>
      <div class="panel"><h3>Most played songs</h3><ol class="lead" id="hfm-top-songs"><li><span class="skel" style="width:100%"></span></li></ol></div>
      <div class="panel"><h3>Session hosts</h3><ol class="lead" id="hfm-hosts"><li><span class="skel" style="width:100%"></span></li></ol></div>
    </div>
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
      <div class="desc">Simple switches per channel. Changes save as you toggle them. Private channel names are always shown; their stats stay hidden from public pages.</div>
    </div>
    <div class="actions"><span class="saved" id="ch-saved">saved</span></div>
  </div>
  <div id="channels-config" class="channel-cards"><div class="panel"><span class="skel" style="width:220px"></span></div></div>
  <section class="section" id="available-section" style="margin-top:20px"></section>`,

  feedback: () => `  <div class="page-head">
    <div>
      <p class="kicker">feedback</p>
      <h1>Feedback</h1>
      <div class="desc">Tell us what is working, what is broken, or what Asteria should do next.</div>
    </div>
  </div>
  <div class="split">
    <section class="section">
      <div class="panel" style="padding:16px;display:grid;gap:12px">
        <div class="field"><label for="feedback-body">Your feedback</label>
          <textarea id="feedback-body" maxlength="4000" placeholder="What should change?"></textarea></div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <button class="btn" type="button" id="feedback-send">Send feedback</button>
          <span class="saved" id="feedback-status"></span>
        </div>
      </div>
    </section>
    <aside class="section">
      <div class="section-head"><h2>Your recent feedback</h2></div>
      <div class="panel" id="feedback-list"><p class="small muted">Loading...</p></div>
    </aside>
  </div>`,

  users: () => `  <div class="page-head">
    <div>
      <p class="kicker">users</p>
      <h1>Users</h1>
      <div class="desc">Everyone who has scored points, signed in or helps run a channel. Click a person for stats, info and controls.</div>
    </div>
    <div class="actions"><input class="input users-search" id="users-search" type="search" placeholder="Search name, id or role" aria-label="Search people"></div>
  </div>
  <div class="kpis four">
    <div class="kpi"><div class="k">People</div><div class="v" id="u-total">0</div></div>
    <div class="kpi"><div class="k">Scored points</div><div class="v" id="u-scored">0</div></div>
    <div class="kpi"><div class="k">User bots</div><div class="v" id="u-bots">0</div></div>
    <div class="kpi"><div class="k">Banned</div><div class="v" id="u-banned">0</div></div>
  </div>
  <div class="panel flush"><div class="table-wrap"><table>
    <thead><tr><th>Person</th><th class="num">Points</th><th>Role</th><th>Status</th><th>Profile</th><th>Last sign in</th><th></th></tr></thead>
    <tbody id="users-body"><tr><td colspan="7" class="empty-cell"><span class="skel" style="width:200px"></span></td></tr></tbody>
  </table></div></div>
  <div class="modal-backdrop hidden" id="user-modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
    <div class="modal-card user-modal">
      <div class="modal-top">
        <div id="user-modal-title" class="modal-title">Person</div>
        <button class="btn ghost tiny" type="button" id="user-modal-close">Close</button>
      </div>
      <div id="user-modal-body"><p class="small muted">Loading...</p></div>
    </div>
  </div>`,

  messages: () => `  <div class="page-head">
    <div>
      <p class="kicker">messages</p>
      <h1>Messages</h1>
      <div class="desc">Send a DM as Asteria. Every message ends with your name.</div>
    </div>
  </div>
  <div class="split">
    <div class="panel" style="padding:16px">
      <div class="field" style="margin-bottom:12px"><label for="m-user">To</label>
        <input class="input" id="m-user" type="search" placeholder="Type a name" autocomplete="off"></div>
      <div class="field" style="margin-bottom:12px"><label for="m-text">Message</label>
        <textarea id="m-text" placeholder="Write the message..."></textarea></div>
      <div style="display:flex;gap:10px;align-items:center">
        <button class="btn" type="button" id="m-send">Send DM</button>
        <span class="saved" id="m-status"></span>
      </div>
    </div>
    <div class="panel" style="padding:16px">
      <p class="label" style="margin-bottom:8px">Preview</p>
      <p class="small muted" style="margin-bottom:10px">It arrives as a DM from Asteria.</p>
      <div style="border:1px solid var(--line);border-radius:8px;padding:12px;background:var(--bg-2)">
        <p class="small" id="m-preview" style="white-space:pre-wrap">Your message<br><br><span class="muted">from you</span></p>
      </div>
    </div>
  </div>`,

  admin: () => `  <div class="page-head">
    <div>
      <p class="kicker">admin</p>
      <h1>Admin</h1>
      <div class="desc">Everything Asteria can do, in one place. Pick a section below.</div>
    </div>
    <div class="actions"><a class="btn ghost" href="/admin/huddles">Huddle timelines</a></div>
  </div>
  <div class="admin-tabs" role="tablist" aria-label="Admin sections">
    <button class="admin-tab on" type="button" role="tab" data-admin-tab="overview">Overview</button>
    <button class="admin-tab" type="button" role="tab" data-admin-tab="points">Points</button>
    <button class="admin-tab" type="button" role="tab" data-admin-tab="targets">Targets</button>
    <button class="admin-tab" type="button" role="tab" data-admin-tab="triggers">Triggers</button>
    <button class="admin-tab" type="button" role="tab" data-admin-tab="feedback">Feedback</button>
    <button class="admin-tab" type="button" role="tab" data-admin-tab="features">Features</button>
    <button class="admin-tab" type="button" role="tab" data-admin-tab="ai">AI</button>
    <button class="admin-tab" type="button" role="tab" data-admin-tab="activity">Activity</button>
  </div>

  <section class="admin-panel" data-admin-panel="overview">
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
    <div class="section"><div class="section-head"><h2>General</h2><span class="saved" id="general-status" role="status"></span></div>
      <div class="panel" style="padding:16px;display:grid;gap:12px">
        <div class="field"><label for="general-name">Name</label><input class="input" id="general-name" maxlength="80"></div>
        <div class="field"><label for="general-timezone">Default timezone</label><input class="input" id="general-timezone" placeholder="Type a city, like London"></div>
        <div><button class="btn tiny" type="button" id="general-save">Save</button></div>
      </div>
    </div>
    <div class="section"><div class="section-head"><h2>Maintenance</h2><span class="saved" id="maint-status"></span></div>
      <div class="panel">
        <p class="small muted">Owner actions. Save snapshot writes the current database to Orchard Postgres now. Clear caches makes Asteria ask Slack for channel info again.</p>
        <div class="panel-actions">
          <button class="btn tiny" type="button" data-maint="snapshot">Save snapshot now</button>
          <button class="btn ghost tiny" type="button" data-maint="clear-caches">Clear caches</button>
        </div>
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
  </section>

  <section class="admin-panel hidden" data-admin-panel="points">
    <div class="section">
      <div class="section-head"><h2>Give points manually</h2><span class="saved" id="admin-pts-status"></span></div>
      <div class="panel">
        <p class="small muted" style="margin-bottom:12px">Pick a person, enter points and a reason. Manual points count on the leaderboard and show on their profile.</p>
        <form id="admin-pts-form" class="manual-points-form">
          <div class="field"><label for="admin-pts-user">Person</label>
            <input class="input" id="admin-pts-user" type="search" placeholder="Type a name" autocomplete="off" required></div>
          <div class="field"><label for="admin-pts-amount">Points</label>
            <input class="input" id="admin-pts-amount" type="number" step="1" min="-100000" max="100000" value="5" required></div>
          <div class="field"><label for="admin-pts-reason">Reason</label>
            <input class="input" id="admin-pts-reason" maxlength="200" placeholder="Why are they getting these points?" required></div>
          <button class="btn" type="submit">Add points</button>
        </form>
      </div>
      <div class="section-head" style="margin-top:18px"><h2>Recent manual points</h2><span class="tag" id="admin-pts-count"></span></div>
      <div id="admin-pts-history"><p class="small muted">Loading...</p></div>
    </div>
  </section>

  <section class="admin-panel hidden" data-admin-panel="features">
    <div class="section">
      <div class="section-head"><h2>Features</h2><span class="saved" id="features-status"></span></div>
      <div class="panel">
        <p class="small muted" style="margin-bottom:12px">Turn parts of Asteria on or off for everyone. Changes save immediately and hide the nav links and routes.</p>
        <div class="check-grid" id="admin-features-list"><p class="small muted">Loading...</p></div>
        <div class="panel-actions"><button class="btn tiny" type="button" id="features-save">Save features</button></div>
      </div>
    </div>
  </section>

  <section class="admin-panel hidden" data-admin-panel="ai">
    <div class="section">
      <div class="section-head"><h2>@Asteria AI replies</h2><span class="saved" id="ai-status"></span></div>
      <div class="panel">
        <p class="small muted" style="margin-bottom:14px">When someone mentions Asteria with anything other than <span class="mono">stats</span>, Asteria reacts with eyes, asks Hack Club AI using live stats for context, then reacts with a green tick or a cross and sends an ephemeral reply. Pick a lightweight model and who may use it.</p>
        <div style="display:grid;gap:12px">
          <label class="check-item" style="max-width:360px"><input type="checkbox" id="ai-enabled"><span><span class="ci-name">Enable AI mention replies</span><span class="ci-desc">Uses your Hack Club AI key. Reactions and ephemeral replies only.</span></span></label>
          <div class="field" style="max-width:460px"><label for="ai-model">Model</label><select id="ai-model"></select><span class="hint" id="ai-model-hint"></span></div>
          <div class="field" style="max-width:360px"><label for="ai-access-mode">Who gets access</label><select id="ai-access-mode"><option value="all">Everyone</option><option value="selected">Only selected people</option><option value="none">Nobody</option></select></div>
        </div>
        <div id="ai-users-wrap" class="hidden" style="margin-top:12px">
          <p class="label" style="margin-bottom:8px">People with access</p>
          <div class="check-grid" id="ai-users-list"></div>
        </div>
        <div class="panel-actions"><button class="btn tiny" type="button" id="ai-save">Save AI settings</button></div>
      </div>
    </div>
  </section>

  <section class="admin-panel hidden" data-admin-panel="targets">
    <div class="section">
      <div class="section-head"><h2>Huddle targets</h2><span class="tag" id="targets-count"></span></div>
      <div class="panel">
        <p class="small muted" style="margin-bottom:12px">Each huddle draws one random target when it starts. Tick the targets that can be drawn; untick the rest to switch them off.</p>
        <div class="check-grid" id="admin-targets-list"><p class="small muted">Loading...</p></div>
        <div class="panel-actions">
          <button class="btn tiny" type="button" id="targets-save">Save targets</button>
          <span class="saved" id="targets-status"></span>
        </div>
      </div>
    </div>
  </section>

  <section class="admin-panel hidden" data-admin-panel="triggers">
    <div class="section">
      <div class="section-head"><h2>Triggers and responses</h2><span class="tag" id="triggers-count"></span></div>
      <div class="panel" style="margin-bottom:12px">
        <p class="small muted" style="margin-bottom:12px">Trigger words, where they work, and the replies to choose from. Use <span class="mono">{{ user.slack }}</span> in a reply to mention whoever triggered it. Use counts are shown next to each trigger.</p>
        <input type="hidden" id="trigger-id">
        <div class="split" style="align-items:start">
          <div style="display:grid;gap:10px">
            <div class="field"><label for="trigger-name">Name</label><input class="input" id="trigger-name" placeholder="e.g. golf"></div>
            <div class="field"><label for="trigger-words">Trigger words or phrases (one per line)</label><textarea id="trigger-words" placeholder="golf&#10;inspector"></textarea></div>
            <div class="field"><label for="trigger-scope">Where it fires</label>
              <select id="trigger-scope">
                <option value="anywhere">Anywhere in channels</option>
                <option value="threads">Only in threads</option>
                <option value="huddle_threads">Only in huddle threads</option>
                <option value="dm">Only in DMs</option>
              </select></div>
            <div class="field"><label for="trigger-match">Match</label>
              <select id="trigger-match"><option value="contains">Contains</option><option value="exact">Exact message</option><option value="starts_with">Starts with</option></select></div>
          </div>
          <div style="display:grid;gap:10px">
            <div class="field"><label for="trigger-responses">Response choices (one per line, picked at random)</label><textarea id="trigger-responses" style="min-height:150px" placeholder="hey {{ user.slack }}, i dont play golf"></textarea></div>
            <label class="small" style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="trigger-enabled" checked> Enabled</label>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <button class="btn tiny" type="button" id="trigger-save">Save trigger</button>
              <button class="btn ghost tiny" type="button" id="trigger-reset">New trigger</button>
              <span class="saved" id="trigger-status"></span>
            </div>
          </div>
        </div>
      </div>
      <div id="admin-triggers-list" class="trigger-list"><p class="small muted">Loading...</p></div>
    </div>
  </section>

  <section class="admin-panel hidden" data-admin-panel="feedback">
    <div class="section">
      <div class="section-head"><h2>Feedback</h2><span class="tag" id="feedback-count"></span></div>
      <div id="admin-feedback-list"><p class="small muted">Loading...</p></div>
    </div>
  </section>

  <section class="admin-panel hidden" data-admin-panel="activity">
    <div class="section"><div class="section-head"><h2>Recent activity</h2><span class="tag" id="activity-count">last 25</span></div>
      <div class="panel flush"><div class="table-wrap"><table>
        <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th><th>Channel</th></tr></thead>
        <tbody id="admin-activity"><tr><td colspan="5" class="empty-cell"><span class="skel" style="width:180px"></span></td></tr></tbody></table></div></div>
    </div>
  </section>`,

  settings: ({ features = {} } = {}) => `  <div class="page-head">
    <div>
      <p class="kicker">settings</p>
      <h1>Settings</h1>
      <div class="desc">Appearance, your public profile, your account and the Slack channel.</div>
    </div>
  </div>
  <section class="section">
    <div class="section-head"><h2>Appearance</h2><span class="tag" id="theme-current">gruvbox</span></div>
    <div class="panel">
      <p class="small muted" style="margin-bottom:12px">Choose how Asteria looks. Saved to your account and remembered in this browser.</p>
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
  <section class="section${features.publicProfiles === false ? ' hidden' : ''}">
    <div class="section-head"><h2>Public profile</h2><span class="tag" id="profile-state">private</span></div>
    <div class="panel">
      <p class="small muted" style="margin-bottom:12px">Pick a username for your public Asteria page. It shows your points and public channel stats only. Nothing is published until you turn it on.</p>
      <div class="split" style="align-items:end">
        <div class="field">
          <label for="settings-username">Username</label>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="mono muted">asteria.navaratne.uk/@</span>
            <input class="input" id="settings-username" maxlength="30" placeholder="your-name" autocomplete="off" spellcheck="false">
          </div>
        </div>
        <div class="field">
          <label>Visibility</label>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <label class="sw"><input type="checkbox" id="settings-profile-public" aria-label="Publish my public profile"><i></i></label>
            <span class="small muted">Publicly available</span>
            <button class="btn tiny" type="button" id="settings-profile-save">Save profile</button>
            <span class="saved" id="settings-profile-status"></span>
          </div>
        </div>
      </div>
      <p class="small muted" id="settings-profile-link" style="margin-top:10px"></p>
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
    <aside class="section${features.joinPrompt === false ? ' hidden' : ''}">
      <div class="section-head"><h2>Slack channel</h2><span class="tag" id="join-channel-state">checking</span></div>
      <div class="panel">
        <p class="small muted" id="join-channel-copy">Asteria can add you to the channel for huddle alerts and the daily chatter.</p>
        <div class="panel-actions">
          <button class="btn tiny" type="button" id="settings-join-btn">Join channel</button>
        </div>
        <p class="join-error hidden" id="settings-join-error" role="status"></p>
      </div>
    </aside>
  </div>`,

  daily: () => `  <div class="page-head">
    <div>
      <p class="kicker">daily update</p>
      <h1>Daily update</h1>
      <div class="desc">Write the update, and choose what Asteria posts in this channel. Everything starts off.</div>
    </div>
    <div class="actions"><div class="field"><label for="d-channel">Channel</label><select id="d-channel"></select></div></div>
  </div>
  <p class="small muted" id="d-message" role="status">Loading...</p>
  <div class="split hidden" id="d-body">
    <div>
      <div class="section"><div class="section-head"><h2>Today's update</h2></div>
        <div class="panel" style="padding:16px;display:grid;gap:12px">
          <div class="field"><label for="d-main_update_text">Update</label><textarea id="d-main_update_text" style="min-height:150px"></textarea></div>
          <div class="field"><label for="d-song_text">Song</label><input class="input" id="d-song_text"></div>
          <div class="field"><label for="d-event_text">Event</label><input class="input" id="d-event_text"></div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <button class="btn" type="button" id="d-send">Send update</button>
            <button class="btn ghost" type="button" data-save="draft">Save draft</button>
            <button class="btn ghost" type="button" id="d-clear">Clear</button>
            <span class="saved" id="saved-draft" role="status"></span>
          </div>
        </div>
      </div>
      <div class="section"><div class="section-head"><h2>Daily question</h2></div>
        <div class="panel" style="padding:16px;display:grid;gap:12px">
          <div class="cc-flag"><span>Ask a new question every day</span><label class="sw"><input type="checkbox" id="d-daily_question_enabled" aria-label="Ask a new question every day"><i></i></label></div>
          <div class="cc-flag"><span>Put it inside the daily update</span><label class="sw"><input type="checkbox" id="d-daily_question_include_in_daily_update" aria-label="Put it inside the daily update"><i></i></label></div>
          <div class="field"><label for="d-daily_question_send_time">Time</label><input class="input" id="d-daily_question_send_time" type="time"></div>
          <div class="field"><label for="d-daily_question_prompt">What should the AI ask about?</label><textarea id="d-daily_question_prompt" maxlength="3000"></textarea></div>
          <div class="field"><label for="d-daily_question_reply_text">Line under the question</label><input class="input" id="d-daily_question_reply_text"></div>
          <div style="display:flex;gap:8px;align-items:center"><button class="btn" type="button" data-save="question">Save</button><span class="saved" id="saved-question" role="status"></span></div>
        </div>
      </div>
      <div class="section"><div class="section-head"><h2>Welcome message</h2></div>
        <div class="panel" style="padding:16px;display:grid;gap:12px">
          <div class="cc-flag"><span>Welcome everyone who joins</span><label class="sw"><input type="checkbox" id="d-welcomer_enabled" aria-label="Welcome everyone who joins"><i></i></label></div>
          <div class="field"><label for="d-welcome_message_content">Message</label><textarea id="d-welcome_message_content"></textarea><span class="hint">{user} becomes their name.</span></div>
          <div class="field"><label for="d-rules_canvas_url">Link to the rules</label><input class="input" id="d-rules_canvas_url" placeholder="https://..."></div>
          <div style="display:flex;gap:8px;align-items:center"><button class="btn" type="button" data-save="welcome">Save</button><span class="saved" id="saved-welcome" role="status"></span></div>
        </div>
      </div>
    </div>
    <aside>
      <div class="section"><div class="section-head"><h2>Reminder</h2></div>
        <div class="panel" style="padding:16px;display:grid;gap:12px">
          <div class="cc-flag"><span>DM me if no update was sent</span><label class="sw"><input type="checkbox" id="d-daily_update_reminder_enabled" aria-label="DM me if no update was sent"><i></i></label></div>
          <p class="small muted" id="d-contact"></p>
          <div class="field"><label for="d-daily_update_reminder_time">Remind me at</label><input class="input" id="d-daily_update_reminder_time" type="time"></div>
          <div class="field"><label for="d-timezone">Timezone for this channel</label><input class="input" id="d-timezone" placeholder="Type a city, like London"></div>
          <div style="display:flex;gap:8px;align-items:center"><button class="btn" type="button" data-save="reminder">Save</button><span class="saved" id="saved-reminder" role="status"></span></div>
        </div>
      </div>
      <div class="section"><div class="section-head"><h2>Follow-up message</h2></div>
        <div class="panel" style="padding:16px;display:grid;gap:12px">
          <div class="cc-flag"><span>Post this after the update</span><label class="sw"><input type="checkbox" id="d-daily_update_thread_enabled" aria-label="Post this after the update"><i></i></label></div>
          <div class="field"><label for="d-daily_update_thread_message">Message</label><textarea id="d-daily_update_thread_message" style="min-height:64px"></textarea></div>
          <div style="display:flex;gap:8px;align-items:center"><button class="btn" type="button" data-save="followup">Save</button><span class="saved" id="saved-followup" role="status"></span></div>
        </div>
      </div>
      <div class="section hidden" id="d-ping-section"><div class="section-head"><h2>Ping group</h2></div>
        <div class="panel" style="padding:16px;display:grid;gap:12px">
          <div class="field"><label for="d-group-search">Find a group</label><input class="input" id="d-group-search" type="search" autocomplete="off" placeholder="Type a name or @handle">
            <div class="pick-results" id="d-group-results"></div><span class="hint pick-note" id="d-group-count" role="status"></span></div>
          <div class="field"><label for="d-daily_update_ping_user_group_id">Group</label><select id="d-daily_update_ping_user_group_id"></select><span class="hint">Pinged by the update. New members are added and can opt out.</span></div>
          <div style="display:flex;gap:8px;align-items:center"><button class="btn" type="button" data-save="ping">Save</button><span class="saved" id="saved-ping" role="status"></span></div>
        </div>
      </div>
      <div class="section"><div class="section-head"><h2>Recent questions</h2></div>
        <div class="panel"><ul class="lead" id="d-questions"></ul></div>
      </div>
    </aside>
  </div>`,
  // A page for a section somebody cannot open. Without it the 403 branch asked
  // for a view that does not exist, renderApp fell back to the dashboard, and a
  // forbidden page rendered as a dead skeleton titled "Asteria · Asteria".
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
      <div class="desc">This page is for channel managers or admins. Your own numbers are on the dashboard.</div>
    </div>
    <div class="actions"><a class="btn" href="/dashboard">Back to the dashboard</a></div>
  </div>
  <section class="section"><div class="panel" style="padding:20px">
    <p class="muted">If you think you should be able to see this, ask whoever runs this Asteria to check your role.</p>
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
  if (!response.ok) throw new Error(data.error || 'request failed');
  return data;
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
            : 'Asteria could not add you to #' + name + ' automatically. Open the channel in Slack and join there.';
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
      '<td data-label="Channel" class="nowrap">' + esc(h.channelName || 'Unknown channel') + '</td>' +
      '<td data-label="Length" class="num">' + length + '</td>' +
      '<td data-label="People" class="num">' + num.format(h.members) + '</td>' +
      '<td data-label="Points" class="num">' + (h.points ? num.format(h.points) : '&mdash;') + '</td>' +
      '<td data-label="" class="act"><a class="btn ghost tiny" href="' + esc(h.url) + '">Open</a></td>' +
    '</tr>';
  }).join('');
}

function boardRows(rows, viewer){
  if (!rows || !rows.length) return '<li><span class="empty">No points yet.</span></li>';
  return rows.slice(0, 10).map(function (row) {
    const me = viewer && viewer.userId === row.userId;
    const person = personCell(row.displayName, row.imageUrl, row.userId);
    const linked = row.profilePath ? '<a href="' + esc(row.profilePath) + '" style="color:inherit;text-decoration:none">' + person + '</a>' : person;
    return '<li' + (me ? ' class="me"' : '') + '>' +
      '<span class="r">' + row.rank + '</span>' +
      linked +
      '<span class="p">' + num.format(row.points) + '</span>' +
    '</li>';
  }).join('');
}

function channelStatus(c){
  if (c.locked) return 'locked';
  if (c.paused) return 'paused';
  if (!c.enabled) return 'off';
  return c.stats && Number(c.stats.active) > 0 ? 'live' : 'tracking';
}

function channelCard(c){
  const state = channelStatus(c);
  const labels = { live: 'Live now', tracking: 'Tracking', paused: 'Paused', off: 'Off', locked: 'Private' };
  const dotClass = state === 'live' || state === 'tracking' ? 'status-running' : state === 'paused' || state === 'locked' ? 'status-locked' : 'status-stopped';
  const stats = c.stats || {};
  const name = c.name || 'Unknown channel';
  const metaBits = [];
  if (!c.locked) {
    metaBits.push(num.format(stats.total || 0) + ' huddles');
    metaBits.push(num.format(stats.members || 0) + ' people');
    if (Number(stats.active) > 0) metaBits.push(num.format(stats.active) + ' live now');
    else if (Number(stats.last24h) > 0) metaBits.push(num.format(stats.last24h) + ' in the last day');
    else if (c.managed) metaBits.push('You manage this channel');
  } else {
    metaBits.push('Private channel');
  }
  const openHref = '/huddles?channel=' + encodeURIComponent(c.id);
  const primaryLabel = state === 'live' || state === 'tracking' ? 'Open' : 'Manage';
  const primaryHref = state === 'live' || state === 'tracking' ? openHref : '/channels';
  const primaryClass = state === 'live' || state === 'tracking' ? 'btn btn-accent action-btn' : 'btn btn-success action-btn';
  const openIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"></path><path d="M20 4 10 14"></path><path d="M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5"></path></svg>';
  const pencilIcon = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>';
  const refreshIcon = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"></path><path d="M21 3v5h-5"></path></svg>';
  return '<article class="space-card" data-channel-card="' + esc(c.id) + '" data-visibility="' + (c.isPrivate ? 'private' : 'public') + '" data-status="' + state + '">' +
    '<div class="space-header">' +
      '<div class="space-identity">' +
        '<span class="space-logo space-logo-fallback" aria-hidden="true">#</span>' +
        '<h2 class="space-name" title="#' + esc(name) + '"><a class="space-name-button" href="' + openHref + '">#' + esc(name) + '</a></h2>' +
        '<a class="btn btn-icon btn-sm" href="/channels" title="Manage channel" aria-label="Manage #' + esc(name) + '">' + pencilIcon + '</a>' +
      '</div>' +
      '<div class="space-header-right">' +
        '<span class="visually-hidden">' + labels[state] + '</span>' +
        '<span class="status-dot ' + dotClass + '" title="' + labels[state] + '" aria-label="' + labels[state] + '"></span>' +
      '</div>' +
    '</div>' +
    '<p class="space-meta">' + metaBits.map(function (bit) { return '<span>' + esc(bit) + '</span>'; }).join('<span aria-hidden="true">·</span>') + '</p>' +
    '<div class="space-actions">' +
      '<div class="primary-actions">' +
        '<a class="' + primaryClass + '" href="' + primaryHref + '">' + openIcon + primaryLabel + '</a>' +
        '<a class="btn btn-secondary action-btn" href="/channels">Manage</a>' +
      '</div>' +
      '<div class="tool-actions">' +
        '<button type="button" class="btn btn-icon btn-sm" data-refresh-channel="' + esc(c.id) + '" title="Refresh channel" aria-label="Refresh #' + esc(name) + '">' + refreshIcon + '</button>' +
      '</div>' +
    '</div>' +
  '</article>';
}

async function initFeedback(){
  const body = $('feedback-body');
  const send = $('feedback-send');
  const status = $('feedback-status');
  const list = $('feedback-list');
  async function load(){
    try {
      const data = await api('/api/feedback');
      const rows = data.feedback || [];
      list.innerHTML = rows.length
        ? rows.map(function (item) {
            return '<div class="feedback-item">' +
              '<p>' + esc(item.body) + '</p>' +
              '<div class="small muted" style="margin-top:6px">' +
                (item.status === 'resolved' ? '<span class="tag ok">resolved</span>' : '<span class="tag">open</span>') +
                ' <span class="mono">' + esc(String(item.created_at || '').slice(0, 16)) + '</span></div>' +
              (item.admin_reply ? '<p class="small" style="margin-top:8px"><b>Reply:</b> ' + esc(item.admin_reply) + '</p>' : '') +
            '</div>';
          }).join('')
        : '<p class="small muted">No feedback yet.</p>';
    } catch (error) {
      list.innerHTML = '<p class="small muted">Could not load feedback.</p>';
    }
  }
  if (send) send.addEventListener('click', function () {
    const text = body.value.trim();
    if (!text) { if (status) status.textContent = 'write something first'; return; }
    send.disabled = true;
    if (status) status.textContent = '';
    api('/api/feedback', { method: 'POST', body: JSON.stringify({ body: text, page: view }) })
      .then(function () {
        body.value = '';
        if (status) { status.textContent = 'sent'; status.classList.add('on'); setTimeout(function () { status.classList.remove('on'); }, 1600); }
        load();
      })
      .catch(function () { if (status) status.textContent = 'not sent'; })
      .finally(function () { send.disabled = false; });
  });
  load();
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

  let channels = [];
  let viewMode = 'grid';
  try { viewMode = localStorage.getItem('asteria-view-mode') === 'list' ? 'list' : 'grid'; } catch (error) {}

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
        '<span class="small muted">' + (data.viewer.isAdmin ? 'You see every score' : 'Show me on the leaderboard') + '</span>' +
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

  function loadHuddleFm(){
    return api('/api/huddlefm').then(function (data) {
      const section = $('huddlefm-section');
      const totals = data.totals || {};
      if (!totals.sessions) {
        if (section) section.classList.add('hidden');
        return;
      }
      set('hfm-tag', totals.sessions + ' sessions · ' + totals.songsPlayed + ' songs');
      set('hfm-listening', dur(totals.listeningSeconds || 0));
      set('hfm-songs-played', num.format(totals.songsPlayed || 0));
      set('hfm-songs-added', num.format(totals.requestedSongs || 0));
      set('hfm-artists-count', num.format(totals.uniqueArtists || 0));
      function list(id, rows, rowHtml) {
        const el = $(id);
        if (!el) return;
        el.innerHTML = rows.length
          ? rows.map(function (row, index) { return '<li><span class="r">' + (row.rank || index + 1) + '</span>' + rowHtml(row) + '</li>'; }).join('')
          : '<li><span class="empty">No data yet.</span></li>';
      }
      list('hfm-requesters', data.requesters || [], function (row) {
        return personCell(row.name, row.avatarUrl, row.userId) + '<span class="p">' + num.format(row.songs) + ' songs</span>';
      });
      list('hfm-artists', data.artists || [], function (row) {
        return '<span class="n">' + esc(row.artist) + '</span><span class="p">' + num.format(row.songs) + '</span>';
      });
      list('hfm-top-songs', data.songs || [], function (row) {
        const label = row.title ? row.title + (row.artist ? ' · ' + row.artist : '') : row.artist;
        return '<span class="n">' + esc(label) + '</span><span class="p">' + num.format(row.plays) + '</span>';
      });
      list('hfm-hosts', data.hosts || [], function (row) {
        return personCell(row.name, row.avatarUrl, row.hostUserId) + '<span class="p">' + num.format(row.sessions) + ' sessions</span>';
      });
    }).catch(function () {
      const section = $('huddlefm-section');
      if (section) section.classList.add('hidden');
    });
  }

  function renderChannels(){
    const grid = $('channels-grid');
    if (!grid) return;
    const q = ($('dash-search') && $('dash-search').value ? $('dash-search').value : '').trim().toLowerCase();
    const visibility = $('dash-visibility') ? $('dash-visibility').value : 'all';
    const status = $('dash-status') ? $('dash-status').value : 'all';
    const filtered = channels.filter(function (c) {
      const name = String(c.name || '').toLowerCase();
      if (q && name.indexOf(q) === -1) return false;
      if (visibility !== 'all' && (c.isPrivate ? 'private' : 'public') !== visibility) return false;
      if (status !== 'all' && channelStatus(c) !== status) return false;
      return true;
    });
    grid.classList.toggle('list-view', viewMode === 'list');
    if (!channels.length) {
      grid.classList.remove('list-view');
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><p>No channels yet. Add Asteria to a Slack channel to get started.</p></div>';
    } else if (!filtered.length) {
      grid.classList.remove('list-view');
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><p>No channels match your search.</p></div>';
    } else {
      grid.innerHTML = filtered.map(function (c) {
        const card = channelCard(c);
        if (viewMode !== 'list') return card;
        return card.replace('class="space-card"', 'class="space-card list-mode"');
      }).join('');
    }
    const count = $('dash-channel-count');
    if (count) count.textContent = channels.length ? filtered.length + ' of ' + channels.length + ' channels' : 'No channels';
    set('channels-tag', channels.length + ' channels');
  }

  function loadChannels(){
    return api('/api/channels').then(function (data) {
      channels = data.channels || [];
      renderChannels();
    }).catch(function () {
      const grid = $('channels-grid');
      if (grid) grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><p>Could not load channels.</p></div>';
    });
  }

  function setViewMode(mode){
    viewMode = mode === 'list' ? 'list' : 'grid';
    try { localStorage.setItem('asteria-view-mode', viewMode); } catch (error) {}
    const gridBtn = $('dash-view-grid');
    const listBtn = $('dash-view-list');
    if (gridBtn) { gridBtn.classList.toggle('active', viewMode === 'grid'); gridBtn.setAttribute('aria-pressed', String(viewMode === 'grid')); }
    if (listBtn) { listBtn.classList.toggle('active', viewMode === 'list'); listBtn.setAttribute('aria-pressed', String(viewMode === 'list')); }
    renderChannels();
  }

  function resetChannels(){
    if ($('dash-search')) $('dash-search').value = '';
    if ($('dash-visibility')) $('dash-visibility').value = 'all';
    if ($('dash-status')) $('dash-status').value = 'all';
    renderChannels();
  }

  if ($('dash-search')) $('dash-search').addEventListener('input', renderChannels);
  if ($('dash-visibility')) $('dash-visibility').addEventListener('change', renderChannels);
  if ($('dash-status')) $('dash-status').addEventListener('change', renderChannels);
  if ($('dash-view-grid')) $('dash-view-grid').addEventListener('click', function () { setViewMode('grid'); });
  if ($('dash-view-list')) $('dash-view-list').addEventListener('click', function () { setViewMode('list'); });
  if ($('dash-refresh')) $('dash-refresh').addEventListener('click', function () {
    const icon = $('dash-refresh').querySelector('svg');
    if (icon) icon.classList.add('icon-spinning');
    $('dash-refresh').disabled = true;
    Promise.all([loadOverview(), loadBoard(), loadChannels(), loadRecent()]).finally(function () {
      if (icon) icon.classList.remove('icon-spinning');
      if ($('dash-refresh')) $('dash-refresh').disabled = false;
    });
  });
  if ($('channels-grid')) $('channels-grid').addEventListener('click', function (event) {
    const refresh = event.target.closest('[data-refresh-channel]');
    if (!refresh) return;
    refresh.disabled = true;
    loadChannels().finally(function () { refresh.disabled = false; });
  });
  if ($('channels-grid')) $('channels-grid').addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    resetChannels();
  });

  function loadRecent(){
    return api('/api/huddles?limit=8').then(function (data) {
      $('recent-body').innerHTML = huddleRows(data.huddles);
    }).catch(function () { fail('recent-body', 6, 'Could not load huddles.'); });
  }

  setViewMode(viewMode);
  loadOverview();
  loadBoard();
  loadHuddleFm();
  loadChannels();
  loadRecent();

  setInterval(loadOverview, 10000);
}

async function initHuddles(){
  let channelsReady = false;
  const wantedChannel = new URLSearchParams(window.location.search).get('channel') || '';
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
      if (wantedChannel && Array.from($('f-channel').options).some(function (option) { return option.value === wantedChannel; })) {
        $('f-channel').value = wantedChannel;
        await load();
      }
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

/**
 * Turn a text box into a people search. Calls onPick(person, note) when
 * somebody is chosen, where note(text) shows a line under the box.
 */
function findPeople(input, onPick){
  const results = document.createElement('div');
  results.className = 'pick-results';
  const message = document.createElement('span');
  message.className = 'hint pick-note';
  message.setAttribute('role', 'status');
  input.after(results, message);
  let found = [];
  let timer = null;
  let latest = 0;
  function note(text){ message.textContent = text; }
  function clear(){ found = []; results.innerHTML = ''; note(''); }
  async function search(){
    const query = input.value.trim();
    const mine = ++latest;
    if (!query) { clear(); return; }
    try {
      const data = await api('/api/people?q=' + encodeURIComponent(query));
      if (mine !== latest) return;
      found = data.people;
      results.innerHTML = found.map(function (person, index) {
        const handle = person.handle && person.handle !== person.name ? '<span class="muted">@' + esc(person.handle) + '</span>' : '';
        return '<button type="button" data-pick="' + index + '"><img src="/avatar?u=' + encodeURIComponent(person.id) +
          '" alt="" loading="lazy" onerror="this.remove()">' + esc(person.name) + handle + '</button>';
      }).join('');
      note(data.loading ? 'Still loading everyone from Slack, so some people may be missing for a few minutes.'
        : found.length ? '' : 'Nobody found. Try their Slack name.');
    } catch (error) {
      if (mine === latest) { clear(); note('Search is not working right now.'); }
    }
  }
  function pick(index){
    const person = found[index];
    if (!person) return;
    clearTimeout(timer);
    latest += 1;
    clear();
    input.value = '';
    onPick(person, note);
  }
  input.addEventListener('input', function () {
    clearTimeout(timer);
    // What is on screen is for the old text, so Enter must not pick from it.
    latest += 1;
    found = [];
    results.innerHTML = '';
    timer = setTimeout(search, 200);
  });
  input.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (found.length) pick(0);
    } else if (event.key === 'ArrowDown' && found.length) {
      event.preventDefault();
      results.querySelector('button').focus();
    }
  });
  results.addEventListener('click', function (event) {
    const button = event.target.closest('button');
    if (button) pick(Number(button.dataset.pick));
  });
  // Gets the member list ready before anybody types.
  input.addEventListener('focus', function () { api('/api/people').catch(function () {}); }, { once: true });
}

/** A people search that holds on to one person, for a form. Returns { id(), clear() }. */
function choosePerson(input){
  let chosen = null;
  findPeople(input, function (person) { chosen = person; input.value = person.name; });
  input.addEventListener('input', function () { chosen = null; });
  return { id: function () { return chosen ? chosen.id : ''; }, clear: function () { chosen = null; input.value = ''; } };
}

/** Let a timezone box be filled by typing a city. */
function suggestTimezones(input){
  if (!Intl.supportedValuesOf) return;
  if (!$('timezones')) {
    const list = document.createElement('datalist');
    list.id = 'timezones';
    list.innerHTML = ['UTC'].concat(Intl.supportedValuesOf('timeZone')).map(function (zone) {
      return '<option value="' + esc(zone) + '">' + esc(zone.split('/').pop().replaceAll('_', ' ')) + '</option>';
    }).join('');
    document.body.append(list);
  }
  input.setAttribute('list', 'timezones');
}

async function initChannels(){
  const saved = $('ch-saved');
  function flash(){ if (!saved) return; saved.classList.add('on'); setTimeout(function () { saved.classList.remove('on'); }, 1200); }
  const FLAG_HINTS = {
    enabled: 'Tracking on',
    auto_replies: 'Bot replies',
    triggers_enabled: 'Trigger words',
    restrict_triggers: 'Managers only',
    condensed_review: 'Condensed review',
    paused: 'Paused for 12h',
    bot_banned: 'Bot banned',
  };

  async function load(){
    const data = await api('/api/huddles/config');
    const cards = data.channels.map(function (c) {
      const managers = (c.owners || []).map(function (o) {
        return '<span class="chip">' + (o.name ? esc(o.name) : '') +
          '<img src="/avatar?u=' + encodeURIComponent(o.id) + '" alt="" onerror="this.style.display=\\'none\\'">' +
          '<button type="button" data-remove="' + esc(c.channelId) + ':' + esc(o.id) + '" aria-label="Remove manager">&times;</button></span>';
      }).join('');
      const vis = c.visibility || 'unknown';
      const visTag = vis === 'public' ? '<span class="tag ok">public</span>' : vis === 'private' ? '<span class="tag warn">private · stats hidden</span>' : '<span class="tag">visibility unknown</span>';
      const flags = Object.keys(FLAG_HINTS).map(function (flag) {
        const checked = flag === 'paused' ? c.paused : flag === 'bot_banned' ? Boolean(c.bot_banned) : Boolean(c[flag]);
        return '<div class="cc-flag' + (flag === 'bot_banned' ? ' danger' : '') + '"><span>' + FLAG_HINTS[flag] + '</span>' +
          '<label class="sw"><input type="checkbox" data-flag="' + flag + '" aria-label="' + esc((c.name || c.channelId) + ': ' + FLAG_HINTS[flag]) + '"' + (checked ? ' checked' : '') + '><i></i></label></div>';
      }).join('');
      return '<article class="channel-card" data-channel="' + esc(c.channelId) + '">' +
        '<div class="cc-head"><div><div class="cc-name">#' + esc(c.name || 'Unknown channel') + '</div></div><div>' + visTag + '</div></div>' +
        '<div class="cc-flags">' + flags + '</div>' +
        '<div class="cc-managers"><span class="cc-managers-label">Managers</span>' + (managers || '<span class="small muted">none yet</span>') +
          '<div class="people-box"><input class="input" type="search" autocomplete="off" placeholder="Add a manager by name" aria-label="' + esc('Add a manager to ' + (c.name || 'this channel')) + '" data-add="' + esc(c.channelId) + '"></div></div>' +
      '</article>';
    }).join('');
    const list = $('channels-config');
    list.innerHTML = cards || '<div class="panel"><p class="small muted">No channels configured.</p></div>';
    list.querySelectorAll('input[data-add]').forEach(function (input) {
      findPeople(input, function (person, note) {
        note('Adding ' + person.name + '...');
        api('/api/huddles/owners', { method: 'POST', body: JSON.stringify({ channelId: input.dataset.add, add: person.id }) })
          .then(load).then(flash)
          .catch(function (error) { note(error.message); });
      });
    });

    const available = data.available || [];
    const section = $('available-section');
    if (section) {
      section.innerHTML = available.length
        ? '<div class="section-head"><h2>Not tracked yet</h2><span class="tag">' + available.length + '</span></div>' +
          '<div class="panel flush"><div class="table-wrap"><table><thead><tr><th>Channel</th><th></th></tr></thead><tbody>' +
          available.map(function (c) {
            return '<tr><td data-label="Channel">#' + esc(c.name || 'Unknown channel') + '</td><td data-label="" class="act"><button class="btn ghost tiny" data-track="' + esc(c.channelId) + '">Track</button></td></tr>';
          }).join('') + '</tbody></table></div></div>'
        : '';
    }
  }

  const container = $('channels-config');
  container.addEventListener('change', function (event) {
    const input = event.target.closest('input[data-flag]');
    if (!input) return;
    const card = input.closest('[data-channel]');
    const channelId = card.dataset.channel;
    const flag = input.dataset.flag;
    const body = { channelId: channelId };
    if (flag === 'paused') body.paused = input.checked;
    else body[flag] = input.checked ? 1 : 0;
    api('/api/huddles/config', { method: 'POST', body: JSON.stringify(body) })
      .then(flash)
      .catch(function () { input.checked = !input.checked; });
  });

  container.addEventListener('click', function (event) {
    const remove = event.target.closest('button[data-remove]');
    if (remove) {
      const parts = remove.dataset.remove.split(':');
      api('/api/huddles/owners', { method: 'POST', body: JSON.stringify({ channelId: parts[0], remove: parts[1] }) })
        .then(load).catch(function () {});
    }
  });

  document.addEventListener('click', function (event) {
    const track = event.target.closest('button[data-track]');
    if (!track) return;
    api('/api/huddles/config', { method: 'POST', body: JSON.stringify({ channelId: track.dataset.track, enabled: 1 }) })
      .then(load).catch(function () {});
  });

  load().catch(function () {
    $('channels-config').innerHTML = '<div class="panel"><p class="small muted">Could not load channels.</p></div>';
  });
}

let usersBound = false;
async function initUsers(){
  let data = await api('/api/admin/users');
  function setCounts(){
    const counts = data.counts || {};
    $('u-total').textContent = counts.total != null ? counts.total : data.users.length;
    $('u-scored').textContent = counts.scored || 0;
    $('u-bots').textContent = counts.bots || 0;
    $('u-banned').textContent = counts.banned || 0;
  }
  setCounts();
  const search = $('users-search');
  const modal = $('user-modal');
  const modalBody = $('user-modal-body');
  const modalTitle = $('user-modal-title');
  let activeId = '';
  const isOwnerView = document.documentElement.dataset.role === 'owner';
  function closeModal(){ modal.classList.add('hidden'); activeId = ''; }
  function statusTags(user){
    const tags = [];
    if (user.banned) tags.push('<span class="tag bad">banned</span>');
    if (user.isBot) tags.push('<span class="tag warn">user bot</span>');
    if (!tags.length) tags.push('<span class="tag">active</span>');
    return tags.join(' ');
  }
  function renderList(){
    const q = search ? search.value.trim().toLowerCase() : '';
    const rows = data.users.filter(function (user) {
      if (!q) return true;
      return [user.name, user.id, user.role, user.username, user.slackUsername].join(' ').toLowerCase().includes(q);
    });
    $('users-body').innerHTML = rows.map(function (user) {
      const avatar = user.avatarUrl
        ? '<img class="av" src="' + esc(user.avatarUrl) + '" alt="" loading="lazy">'
        : '<span class="av">' + esc((user.name || '?').slice(0, 2).toUpperCase()) + '</span>';
      const profile = user.profilePublic && user.username
        ? '<a class="linkish small" href="/@' + encodeURIComponent(user.username) + '" target="_blank" rel="noopener">/@' + esc(user.username) + '</a>'
        : (user.username ? '<span class="small muted">@' + esc(user.username) + ' (private)</span>' : '<span class="small muted">none</span>');
      return '<tr data-user="' + esc(user.id) + '" style="cursor:pointer">' +
        '<td data-label="Person"><span class="cell-person">' + avatar + '<span class="stack"><span class="name">' + esc(user.name || user.id) + '</span><span class="sub">' + esc(user.pronouns ? user.pronouns + ' · ' : '') + esc(user.id) + '</span></span></span></td>' +
        '<td data-label="Points" class="num">' + num.format(user.points || 0) + '</td>' +
        '<td data-label="Role"><span class="tag' + (user.role === 'owner' || user.role === 'admin' ? ' ok' : '') + '">' + esc(user.role) + '</span></td>' +
        '<td data-label="Status">' + statusTags(user) + '</td>' +
        '<td data-label="Profile">' + profile + '</td>' +
        '<td data-label="Last sign in" class="nowrap small muted">' + (user.lastLoginAt ? esc(String(user.lastLoginAt).slice(0, 16)) : 'never') + '</td>' +
        '<td data-label="" class="act"><button class="btn ghost tiny" type="button" data-open-user="' + esc(user.id) + '">Open</button></td>' +
      '</tr>';
    }).join('') || '<tr><td colspan="7" class="empty-cell">No people found.</td></tr>';
  }
  function renderDetail(u){
    const channels = (u.channels || []).map(function (c) {
      return '<div class="ud-huddle"><span>#' + esc(c.channelName) + '</span><span class="muted">' + num.format(c.huddles) + ' huddles · ' + num.format(c.points) + ' pts · ' + dur(c.seconds) + '</span></div>';
    }).join('') || '<p class="small muted">No huddles recorded.</p>';
    const huddles = (u.recentHuddles || []).map(function (h) {
      const when = new Date((Number(h.startedAt) || 0) * 1000).toISOString().slice(0, 10);
      return '<div class="ud-huddle"><span><a href="/admin/huddles/' + encodeURIComponent(h.callId) + '">' + esc(h.callId) + '</a> · #' + esc(h.channelName || 'Unknown channel') + '</span><span class="muted">' + when + ' · ' + dur(h.seconds) + ' · ' + num.format(h.points || 0) + ' pts</span></div>';
    }).join('') || '<p class="small muted">No recent huddles.</p>';
    const managed = (u.managedChannels || []).map(function (c) { return '#' + c.name; }).join(', ');
    const avatar = u.avatarUrl
      ? '<img class="av" src="' + esc(u.avatarUrl) + '" alt="">'
      : '<span class="av">' + esc((u.name || '?').slice(0, 2).toUpperCase()) + '</span>';
    modalTitle.textContent = u.name || u.id;
    modalBody.innerHTML =
      '<div class="ud-head">' + avatar + '<div><div class="ud-name">' + esc(u.name || u.id) + '</div>' +
        '<div class="ud-sub">' + (u.username ? '@' + esc(u.username) + ' · ' : '') + esc(u.role) + (u.pronouns ? ' · ' + esc(u.pronouns) : '') + ' · ' + esc(u.id) + '</div></div>' +
        '<div style="margin-left:auto">' + statusTags(u) + '</div></div>' +
      '<div class="ud-stats">' +
        '<div class="ud-stat"><div class="k">Points</div><div class="v">' + num.format(u.points || 0) + '</div></div>' +
        '<div class="ud-stat"><div class="k">Rank</div><div class="v">' + (u.rank ? '#' + u.rank : '-') + '</div></div>' +
        '<div class="ud-stat"><div class="k">Huddles</div><div class="v">' + num.format(u.huddleCount || 0) + '</div></div>' +
        '<div class="ud-stat"><div class="k">Time</div><div class="v" style="font-size:18px">' + dur(u.totalSeconds || 0) + '</div></div>' +
      '</div>' +
      '<div class="ud-block"><h3>Account</h3><div class="kv-list">' +
        '<div class="k">Slack username</div><div class="v">' + esc(u.slackUsername || '-') + '</div>' +
        '<div class="k">Hack Club Auth</div><div class="v">' + (u.hackclubId ? 'linked' : 'not linked') + '</div>' +
        '<div class="k">Email</div><div class="v">' + esc(u.email || '-') + '</div>' +
        '<div class="k">Last sign in</div><div class="v">' + esc(String(u.lastLoginAt || 'never').slice(0, 16)) + '</div>' +
        '<div class="k">Managed channels</div><div class="v">' + esc(managed || 'none') + '</div>' +
      '</div></div>' +
      '<div class="ud-block"><h3>Points</h3>' +
        '<p class="small muted" style="margin-bottom:8px">Add or correct points with a reason. Manual points count on the leaderboard.</p>' +
        '<div class="ud-actions" style="align-items:end;margin-bottom:10px">' +
          '<div class="field"><label for="ud-pts">Points</label><input class="input" id="ud-pts" type="number" step="1" value="5" style="width:110px"></div>' +
          '<div class="field" style="flex:1;min-width:180px"><label for="ud-pts-reason">Reason</label><input class="input" id="ud-pts-reason" maxlength="200" placeholder="Why?"></div>' +
          '<button class="btn tiny" type="button" id="ud-add-points">Add points</button><span class="saved" id="ud-points-status"></span>' +
        '</div>' +
        ((u.manualPoints || []).length
          ? '<div class="ud-huddles">' + u.manualPoints.map(function (p) {
              return '<div class="ud-huddle"><span>' + (p.points > 0 ? '+' : '') + num.format(p.points) + ' pts · ' + esc(p.reason || '') + '</span><span class="muted">' + esc(String(p.created_at || '').slice(0, 16)) + '</span></div>';
            }).join('') + '</div>'
          : '<p class="small muted">No manual points yet.</p>') +
      '</div>' +
      '<div class="ud-block"><h3>Moderation</h3>' +
        '<div class="ud-actions" style="margin-bottom:8px">' +
          '<label class="small" style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="ud-banned"' + (u.banned ? ' checked' : '') + '> Banned (cannot sign in, off the board)</label>' +
          '<label class="small" style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="ud-isbot"' + (u.isBot ? ' checked' : '') + '> User bot (cannot sign in, earn or count as a person)</label>' +
        '</div>' +
        '<div class="ud-actions"><button class="btn tiny" type="button" id="ud-save-flags">Save moderation</button><span class="saved" id="ud-flags-status"></span></div>' +
      '</div>' +
      (isOwnerView && u.role !== 'owner'
        ? '<div class="ud-block"><h3>Admin</h3><p class="small muted" style="margin-bottom:8px">Admins can do everything except choose other admins and change stored tokens.</p>' +
          '<div class="ud-actions"><button class="btn tiny' + (u.role === 'admin' ? ' ghost' : '') + '" type="button" id="ud-admin">' + (u.role === 'admin' ? 'Remove admin' : 'Make admin') + '</button><span class="saved" id="ud-admin-status"></span></div></div>'
        : '') +
      '<div class="ud-block"><h3>Public profile</h3>' +
        '<div class="split" style="align-items:end">' +
          '<div class="field"><label for="ud-username">Username</label><input class="input" id="ud-username" maxlength="30" value="' + esc(u.username || '') + '" placeholder="username"></div>' +
          '<div class="field"><label>Visibility</label><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><label class="sw"><input type="checkbox" id="ud-public"' + (u.profilePublic ? ' checked' : '') + '><i></i></label><span class="small muted">Public page</span><button class="btn tiny" type="button" id="ud-save-profile">Save profile</button><span class="saved" id="ud-profile-status"></span></div></div>' +
        '</div>' +
        (u.username && u.profilePublic ? '<p class="small muted" style="margin-top:8px">Live at <a href="/@' + encodeURIComponent(u.username) + '" target="_blank" rel="noopener">/@' + esc(u.username) + '</a></p>' : '') +
      '</div>' +
      '<div class="ud-block"><h3>Channels</h3><div class="ud-huddles">' + channels + '</div></div>' +
      '<div class="ud-block"><h3>Recent huddles</h3><div class="ud-huddles">' + huddles + '</div></div>';

    function save(patch, statusId, message){
      const statusEl = $(statusId);
      if (statusEl) statusEl.textContent = 'saving...';
      return api('/api/admin/users/' + encodeURIComponent(u.id), { method: 'POST', body: JSON.stringify(patch) })
        .then(function (res) {
          if (statusEl) { statusEl.textContent = message || 'saved'; statusEl.classList.add('on'); setTimeout(function () { statusEl.classList.remove('on'); }, 1200); }
          renderDetail(res.user);
          refreshList();
        })
        .catch(function (error) {
          if (statusEl) statusEl.textContent = (error && error.message) || 'failed';
        });
    }
    const flagsBtn = $('ud-save-flags');
    if (flagsBtn) flagsBtn.onclick = function () {
      save({ banned: Boolean($('ud-banned').checked), isBot: Boolean($('ud-isbot').checked) }, 'ud-flags-status');
    };
    const adminBtn = $('ud-admin');
    if (adminBtn) adminBtn.onclick = function () {
      const enabled = u.role !== 'admin';
      if (!window.confirm((enabled ? 'Make ' : 'Stop ') + (u.name || u.id) + (enabled ? ' an admin?' : ' being an admin?'))) return;
      adminBtn.disabled = true;
      api('/api/admin/admins', { method: 'POST', body: JSON.stringify({ userId: u.id, enabled: enabled }) })
        .then(function () { refreshList(); return openUser(u.id); })
        .catch(function (error) {
          const statusEl = $('ud-admin-status');
          if (statusEl) { statusEl.textContent = (error && error.message) || 'failed'; statusEl.classList.add('on'); }
          adminBtn.disabled = false;
        });
    };
    const profileBtn = $('ud-save-profile');
    if (profileBtn) profileBtn.onclick = function () {
      save({ username: $('ud-username').value.trim().toLowerCase().replace(/^@/, ''), profilePublic: Boolean($('ud-public').checked) }, 'ud-profile-status');
    };
    const pointsBtn = $('ud-add-points');
    if (pointsBtn) pointsBtn.onclick = function () {
      const statusEl = $('ud-points-status');
      const points = Number($('ud-pts').value);
      const reason = $('ud-pts-reason').value.trim();
      if (!points || !reason) { if (statusEl) statusEl.textContent = 'Need points and a reason'; return; }
      pointsBtn.disabled = true;
      if (statusEl) statusEl.textContent = 'saving...';
      api('/api/admin/points', { method: 'POST', body: JSON.stringify({ userId: u.id, points: points, reason: reason }) })
        .then(function () { return openUser(u.id); })
        .catch(function (error) { if (statusEl) statusEl.textContent = (error && error.message) || 'failed'; })
        .finally(function () { pointsBtn.disabled = false; });
    };
  }
  async function refreshList(){
    try {
      data = await api('/api/admin/users');
      setCounts();
      renderList();
    } catch (error) {}
  }
  async function openUser(id){
    activeId = id;
    modal.classList.remove('hidden');
    modalTitle.textContent = 'Person';
    modalBody.innerHTML = '<p class="small muted">Loading...</p>';
    try {
      const detail = await api('/api/admin/users/' + encodeURIComponent(id));
      if (activeId === id) renderDetail(detail);
    } catch (error) {
      modalBody.innerHTML = '<p class="small muted">' + esc((error && error.message) || 'Could not load this person.') + '</p>';
    }
  }
  renderList();
  if (search) search.addEventListener('input', renderList);
  $('users-body').addEventListener('click', function (event) {
    const row = event.target.closest('[data-user], [data-open-user]');
    if (!row) return;
    openUser(row.dataset.openUser || row.dataset.user);
  });
  $('user-modal-close').onclick = closeModal;
  modal.addEventListener('click', function (event) { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && !modal.classList.contains('hidden')) closeModal(); });
}

async function initMessages(){
  const to = choosePerson($('m-user'));
  const preview = function () {
    const text = $('m-text').value.trim();
    $('m-preview').innerHTML = esc(text || 'Your message') + '<br><br><span class="muted">from you</span>';
  };
  $('m-text').addEventListener('input', preview);
  $('m-send').addEventListener('click', function () {
    const userId = to.id();
    const text = $('m-text').value.trim();
    const status = $('m-status');
    if (!userId || !text) { status.textContent = !userId ? 'pick a person from the list' : 'write a message'; return; }
    $('m-send').disabled = true;
    status.textContent = '';
    api('/api/admin/messages', { method: 'POST', body: JSON.stringify({ userId: userId, text: text }) })
      .then(function () { status.textContent = 'sent'; $('m-text').value = ''; preview(); })
      .catch(function () { status.textContent = 'not sent'; })
      .finally(function () { $('m-send').disabled = false; });
  });
}

let maintenanceBound = false;
function bindMaintenance(){
  if (maintenanceBound) return;
  maintenanceBound = true;
  $('general-save').addEventListener('click', function () {
    const status = $('general-status');
    api('/api/admin/general', { method: 'POST', body: JSON.stringify({ bot_display_name: $('general-name').value, timezone: $('general-timezone').value }) })
      .then(function () { status.textContent = 'saved'; })
      .catch(function (error) { status.textContent = error.message; })
      .finally(function () { status.classList.add('on'); });
  });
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
        if (status) status.textContent = (error && error.message) || 'failed';
      })
      .finally(function () { button.disabled = false; });
  });
}

let adminTabsBound = false;
function bindAdminTabs(){
  if (adminTabsBound) return;
  adminTabsBound = true;
  document.addEventListener('click', function (event) {
    const tab = event.target.closest('[data-admin-tab]');
    if (!tab) return;
    const name = tab.dataset.adminTab;
    document.querySelectorAll('[data-admin-tab]').forEach(function (el) { el.classList.toggle('on', el === tab); });
    document.querySelectorAll('[data-admin-panel]').forEach(function (panel) {
      panel.classList.toggle('hidden', panel.dataset.adminPanel !== name);
    });
  });
}

let pointsPerson = null;
async function initAdmin(){
  bindMaintenance();
  bindAdminTabs();
  const data = await api('/api/admin');
  $('general-name').value = data.general.bot_display_name;
  $('general-timezone').value = data.general.timezone;
  suggestTimezones($('general-timezone'));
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
    ['Deployment', esc(orc.deployment || 'asteria')],
    ['Status', esc(orc.status || 'unknown')],
    ['Build tag', '<span class="mono">' + esc(orc.buildTag || 'dev') + '</span>'],
    ['Pod', '<span class="mono">' + esc(orc.pod || '') + '</span>'],
    ['Node', '<span class="mono">' + esc(orc.node || '') + '</span>'],
    ['Process uptime', esc(dur(orc.uptimeSeconds || 0))],
    ['Requests since start', num.format(orc.requestsSinceStart || 0)],
    ['Postgres connected', orc.postgres ? 'yes' : 'no (local sqlite)'],
    ['Database size', orc.postgres ? esc(String(orc.dbSizeMB || 0)) + ' MB' : 'n/a'],
    ['DB query latency', orc.postgres ? esc(String(orc.dbLatencyMs || 0)) + ' ms' : 'n/a'],
    ['Health endpoint', '<a href="/health" target="_blank" rel="noopener">/health</a>'],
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
            '<td data-label="Channel" class="small muted">' + (row.channelName ? '#' + esc(row.channelName) : '') + '</td>' +
          '</tr>';
        }).join('')
      : '<tr><td colspan="5" class="empty-cell">Nothing logged yet.</td></tr>';
  }
  const activityCount = $('activity-count');
  if (activityCount) activityCount.textContent = activity.length + ' recent';

  // Targets
  try {
    const tdata = await api('/api/admin/targets');
    let targets = tdata.targets || [];
    function renderTargets(){
      $('admin-targets-list').innerHTML = targets.map(function (t) {
        return '<label class="check-item"><input type="checkbox" data-target-id="' + esc(t.id) + '"' + (t.enabled ? ' checked' : '') + '>' +
          '<span><span class="ci-name">' + esc(t.label) + '</span><span class="ci-desc">' + esc(t.blurb) + '</span>' +
          '<span class="ci-meta">' + esc(t.metric) + ' · ' + esc(t.direction) + '</span></span></label>';
      }).join('');
      $('targets-count').textContent = targets.filter(function (t) { return t.enabled; }).length + ' of ' + targets.length + ' enabled';
    }
    renderTargets();
    const saveTargets = $('targets-save');
    if (saveTargets) saveTargets.onclick = function () {
      const disabled = Array.from(document.querySelectorAll('[data-target-id]')).filter(function (el) { return !el.checked; }).map(function (el) { return el.dataset.targetId; });
      const status = $('targets-status');
      saveTargets.disabled = true;
      api('/api/admin/targets', { method: 'POST', body: JSON.stringify({ disabledTargetIds: disabled }) })
        .then(function (res) {
          targets = targets.map(function (t) { return Object.assign({}, t, { enabled: (res.enabledTargets || []).includes(t.id) }); });
          renderTargets();
          if (status) { status.textContent = 'saved'; status.classList.add('on'); setTimeout(function () { status.classList.remove('on'); }, 1400); }
        })
        .catch(function (error) { if (status) status.textContent = (error && error.message) || 'failed'; })
        .finally(function () { saveTargets.disabled = false; });
    };
  } catch (error) {}

  // Triggers
  let triggers = [];
  function resetTriggerForm(){
    $('trigger-id').value = '';
    $('trigger-name').value = '';
    $('trigger-words').value = '';
    $('trigger-scope').value = 'anywhere';
    $('trigger-match').value = 'contains';
    $('trigger-responses').value = '';
    $('trigger-enabled').checked = true;
  }
  function renderTriggerList(){
    $('triggers-count').textContent = triggers.length + ' configured';
    $('admin-triggers-list').innerHTML = triggers.length
      ? triggers.map(function (t) {
          const choices = t.response_choices || [];
          return '<div class="trigger-card">' +
            '<div class="tc-top"><div><div class="tc-name">' + esc(t.name) + (t.enabled ? '' : ' <span class="tag warn">off</span>') + '</div>' +
            '<div class="tc-words">' + esc((t.trigger_words || []).join(', ')) + ' · ' + esc(t.scope) + ' · ' + esc(t.match_mode) + '</div></div>' +
            '<div class="ud-actions"><span class="tag">' + num.format(t.uses || 0) + ' uses</span>' +
            '<button class="btn ghost tiny" type="button" data-edit-trigger="' + t.id + '">Edit</button>' +
            '<button class="btn danger tiny" type="button" data-delete-trigger="' + t.id + '">Delete</button></div></div>' +
            '<div class="tc-responses">' + esc(choices.join('\\n')) + '</div>' +
          '</div>';
        }).join('')
      : '<p class="small muted">No triggers yet. Add one above.</p>';
  }
  function fillTrigger(t){
    $('trigger-id').value = t.id;
    $('trigger-name').value = t.name || '';
    $('trigger-words').value = (t.trigger_words || []).join('\\n');
    $('trigger-scope').value = t.scope || 'anywhere';
    $('trigger-match').value = t.match_mode || 'contains';
    $('trigger-responses').value = (t.response_choices || []).join('\\n');
    $('trigger-enabled').checked = Boolean(t.enabled);
    $('trigger-name').focus();
  }
  try {
    const trdata = await api('/api/admin/triggers');
    triggers = trdata.triggers || [];
    renderTriggerList();
    const triggerList = $('admin-triggers-list');
    triggerList.onclick = function (event) {
      const editBtn = event.target.closest('[data-edit-trigger]');
      if (editBtn) {
        const found = triggers.find(function (t) { return String(t.id) === String(editBtn.dataset.editTrigger); });
        if (found) fillTrigger(found);
        return;
      }
      const delBtn = event.target.closest('[data-delete-trigger]');
      if (delBtn) {
        const id = delBtn.dataset.deleteTrigger;
        api('/api/admin/triggers/' + encodeURIComponent(id), { method: 'DELETE' })
          .then(function () { triggers = triggers.filter(function (t) { return String(t.id) !== String(id); }); renderTriggerList(); })
          .catch(function () {});
      }
    };
    $('trigger-save').onclick = function () {
      const id = $('trigger-id').value;
      const status = $('trigger-status');
      const body = {
        id: id ? Number(id) : null,
        name: $('trigger-name').value.trim(),
        triggerWords: $('trigger-words').value.split('\\n').map(function (w) { return w.trim(); }).filter(Boolean),
        scope: $('trigger-scope').value,
        matchMode: $('trigger-match').value,
        responseChoices: $('trigger-responses').value.split('\\n').map(function (w) { return w.trim(); }).filter(Boolean),
        enabled: $('trigger-enabled').checked,
      };
      api('/api/admin/triggers', { method: 'POST', body: JSON.stringify(body) })
        .then(function (res) {
          const saved = res.trigger;
          const idx = triggers.findIndex(function (t) { return String(t.id) === String(saved.id); });
          if (idx >= 0) triggers[idx] = saved; else triggers.push(saved);
          renderTriggerList();
          resetTriggerForm();
          if (status) { status.textContent = 'saved'; status.classList.add('on'); setTimeout(function () { status.classList.remove('on'); }, 1400); }
        })
        .catch(function (error) { if (status) status.textContent = (error && error.message) || 'failed'; });
    };
    $('trigger-reset').onclick = resetTriggerForm;
  } catch (error) {}

  // Feedback
  try {
    const fdata = await api('/api/admin/feedback');
    const rows = fdata.feedback || [];
    $('feedback-count').textContent = rows.length + ' total';
    const list = $('admin-feedback-list');
    function renderFeedback(){
      list.innerHTML = rows.length
        ? rows.map(function (item) {
            return '<div class="feedback-admin-item" data-feedback-id="' + item.id + '">' +
              '<div class="fa-top"><div><b>' + esc(item.userName || item.user_id || 'someone') + '</b> <span class="small muted">' + esc(String(item.created_at || '').slice(0, 16)) + (item.page ? ' · ' + esc(item.page) : '') + '</span></div>' +
              '<span class="tag ' + (item.status === 'resolved' ? 'ok' : '') + '">' + esc(item.status) + '</span></div>' +
              '<p>' + esc(item.body) + '</p>' +
              '<div class="field" style="margin-bottom:8px"><label for="fb-reply-' + item.id + '">Reply</label><textarea id="fb-reply-' + item.id + '">' + esc(item.admin_reply || '') + '</textarea></div>' +
              '<div class="ud-actions"><button class="btn tiny" type="button" data-fb-save="' + item.id + '">Save reply</button>' +
              '<button class="btn ghost tiny" type="button" data-fb-toggle="' + item.id + '">' + (item.status === 'resolved' ? 'Reopen' : 'Mark resolved') + '</button>' +
              '<button class="btn danger tiny" type="button" data-fb-delete="' + item.id + '">Delete</button></div>' +
            '</div>';
          }).join('')
        : '<p class="small muted">No feedback yet.</p>';
    }
    renderFeedback();
    list.onclick = function (event) {
      const saveBtn = event.target.closest('[data-fb-save]');
      const toggleBtn = event.target.closest('[data-fb-toggle]');
      const delBtn = event.target.closest('[data-fb-delete]');
      const id = saveBtn?.dataset.fbSave || toggleBtn?.dataset.fbToggle || delBtn?.dataset.fbDelete;
      if (!id) return;
      const item = rows.find(function (r) { return String(r.id) === String(id); });
      if (!item) return;
      if (delBtn) {
        api('/api/admin/feedback/' + encodeURIComponent(id), { method: 'DELETE' })
          .then(function () { const i = rows.indexOf(item); if (i >= 0) rows.splice(i, 1); renderFeedback(); })
          .catch(function () {});
        return;
      }
      const body = saveBtn
        ? { adminReply: ($('fb-reply-' + id) || {}).value || '' }
        : { status: item.status === 'resolved' ? 'open' : 'resolved' };
      api('/api/admin/feedback/' + encodeURIComponent(id), { method: 'POST', body: JSON.stringify(body) })
        .then(function (res) { Object.assign(item, res.feedback); renderFeedback(); })
        .catch(function () {});
    };
  } catch (error) {}

  // AI settings
  try {
    const aiData = await api('/api/admin/ai');
    const aiSettings = aiData.settings || {};
    const modelChoices = aiData.models || [];
    const modelSelect = $('ai-model');
    if (modelSelect) {
      const known = modelChoices.map(function (m) { return m.id; });
      if (aiSettings.model && !known.includes(aiSettings.model)) {
        modelChoices.unshift({ id: aiSettings.model, label: aiSettings.model, description: '' });
      }
      modelSelect.innerHTML = modelChoices.map(function (m) {
        return '<option value="' + esc(m.id) + '"' + (m.id === aiSettings.model ? ' selected' : '') + '>' + esc(m.label || m.id) + '</option>';
      }).join('');
      const updateModelHint = function () {
        const found = modelChoices.find(function (m) { return m.id === modelSelect.value; });
        const hint = $('ai-model-hint');
        if (hint) hint.textContent = found && found.description ? found.description : '';
      };
      updateModelHint();
      modelSelect.onchange = updateModelHint;
    }
    if ($('ai-enabled')) $('ai-enabled').checked = aiSettings.enabled !== false;
    if ($('ai-access-mode')) $('ai-access-mode').value = aiSettings.accessMode || 'all';
    const usersData = await api('/api/admin/users');
    const users = usersData.users || [];
    const allowed = new Set(aiSettings.allowedUserIds || []);
    const list = $('ai-users-list');
    if (list) {
      list.innerHTML = users.map(function (u) {
        const label = (u.name || 'Asteria member') + (u.username ? ' (@' + u.username + ')' : '');
        return '<label class="check-item"><input type="checkbox" data-ai-user="' + esc(u.id) + '"' + (allowed.has(u.id) ? ' checked' : '') + '>' +
          '<span><span class="ci-name">' + esc(label) + '</span><span class="ci-desc">' + (u.points ? num.format(u.points) + ' pts' : '') + '</span></span></label>';
      }).join('') || '<p class="small muted">No people yet.</p>';
    }
    function syncAiUsers() {
      const wrap = $('ai-users-wrap');
      if (wrap) wrap.classList.toggle('hidden', ($('ai-access-mode') || {}).value !== 'selected');
    }
    syncAiUsers();
    const modeSelect = $('ai-access-mode');
    if (modeSelect) modeSelect.onchange = syncAiUsers;
    const saveAi = $('ai-save');
    if (saveAi) saveAi.onclick = function () {
      const status = $('ai-status');
      const chosen = Array.from(document.querySelectorAll('[data-ai-user]')).filter(function (el) { return el.checked; }).map(function (el) { return el.dataset.aiUser; });
      saveAi.disabled = true;
      api('/api/admin/ai', {
        method: 'POST',
        body: JSON.stringify({
          enabled: Boolean($('ai-enabled') && $('ai-enabled').checked),
          model: $('ai-model') ? $('ai-model').value : 'qwen/qwen4-35b-a3b',
          accessMode: $('ai-access-mode') ? $('ai-access-mode').value : 'all',
          allowedUserIds: chosen,
        }),
      }).then(function () {
        if (status) { status.textContent = 'saved'; status.classList.add('on'); setTimeout(function () { status.classList.remove('on'); }, 1600); }
      }).catch(function (error) { if (status) status.textContent = (error && error.message) || 'failed'; })
        .finally(function () { saveAi.disabled = false; });
    };
  } catch (error) {}

  // Manual points panel
  try {
    // Refresh stats runs this again on the same page.
    if (!pointsPerson) pointsPerson = choosePerson($('admin-pts-user'));
    async function loadManualPointsHistory(){
      const slot = $('admin-pts-history');
      if (!slot) return;
      try {
        const data = await api('/api/admin/points');
        const rows = data.points || [];
        const count = $('admin-pts-count');
        if (count) count.textContent = rows.length + ' recent';
        slot.innerHTML = rows.length
          ? '<div class="panel flush"><div class="table-wrap"><table><thead><tr><th>Person</th><th class="num">Points</th><th>Reason</th><th>When</th></tr></thead><tbody>' +
            rows.map(function (row) {
              const avatar = row.avatarUrl
                ? '<img class="av" src="' + esc(row.avatarUrl) + '" alt="">'
                : '<span class="av">' + esc((row.userName || '?').slice(0, 2).toUpperCase()) + '</span>';
              return '<tr><td data-label="Person"><span class="cell-person">' + avatar + '<span class="stack"><span class="name">' + esc(row.userName || 'Asteria member') + '</span></span></span></td>' +
                '<td data-label="Points" class="num">' + (row.points > 0 ? '+' : '') + num.format(row.points) + '</td>' +
                '<td data-label="Reason">' + esc(row.reason || '') + '</td>' +
                '<td data-label="When" class="small muted nowrap">' + esc(String(row.created_at || '').slice(0, 16)) + '</td></tr>';
            }).join('') + '</tbody></table></div></div>'
          : '<p class="small muted">No manual points yet.</p>';
      } catch (error) {
        slot.innerHTML = '<p class="small muted">Could not load manual points.</p>';
      }
    }
    await loadManualPointsHistory();
    const pointsForm = $('admin-pts-form');
    if (pointsForm) pointsForm.onsubmit = function (event) {
      event.preventDefault();
      const status = $('admin-pts-status');
      const button = pointsForm.querySelector('button[type=submit]');
      const payload = {
        userId: pointsPerson.id(),
        points: Number($('admin-pts-amount').value),
        reason: $('admin-pts-reason').value.trim(),
      };
      if (!payload.userId || !payload.points || !payload.reason) {
        if (status) status.textContent = 'Pick a person, points and a reason.';
        return;
      }
      button.disabled = true;
      if (status) status.textContent = 'saving...';
      api('/api/admin/points', { method: 'POST', body: JSON.stringify(payload) })
        .then(function () {
          pointsForm.reset();
          pointsPerson.clear();
          if (status) { status.textContent = 'points added'; status.classList.add('on'); setTimeout(function () { status.classList.remove('on'); }, 1600); }
          return loadManualPointsHistory();
        })
        .catch(function (error) { if (status) status.textContent = (error && error.message) || 'failed'; })
        .finally(function () { button.disabled = false; });
    };
  } catch (error) {}

  // Feature switches
  try {
    const fdata = await api('/api/admin/features');
    let featureList = fdata.choices || [];
    let featureValues = fdata.features || {};
    function renderFeatures(){
      const slot = $('admin-features-list');
      if (!slot) return;
      slot.innerHTML = featureList.map(function (choice) {
        const checked = featureValues[choice.id] !== false ? ' checked' : '';
        return '<label class="check-item"><input type="checkbox" data-feature="' + esc(choice.id) + '"' + checked + '>' +
          '<span><span class="ci-name">' + esc(choice.label) + '</span><span class="ci-desc">' + esc(choice.description || '') + '</span></span></label>';
      }).join('');
    }
    renderFeatures();
    const saveFeatures = $('features-save');
    if (saveFeatures) saveFeatures.onclick = function () {
      const status = $('features-status');
      const next = {};
      document.querySelectorAll('[data-feature]').forEach(function (input) { next[input.dataset.feature] = input.checked; });
      saveFeatures.disabled = true;
      api('/api/admin/features', { method: 'POST', body: JSON.stringify({ features: next }) })
        .then(function (res) {
          featureValues = res.features || next;
          renderFeatures();
          if (status) { status.textContent = 'saved'; status.classList.add('on'); setTimeout(function () { status.classList.remove('on'); }, 1600); }
        })
        .catch(function (error) { if (status) status.textContent = (error && error.message) || 'failed'; })
        .finally(function () { saveFeatures.disabled = false; });
    };
  } catch (error) {}
}

async function initSettings(){
  const grid = document.querySelector('.theme-grid');
  const current = $('theme-current');
  const saved = $('theme-saved');
  const DEFAULT_THEME = 'gruvbox';

  function apply(theme){
    if (!theme || theme === DEFAULT_THEME) document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = theme;
    try {
      if (!theme || theme === DEFAULT_THEME) localStorage.removeItem('asteria-theme');
      else localStorage.setItem('asteria-theme', theme);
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
    try { local = localStorage.getItem('asteria-theme') || ''; } catch (e) {}
    apply(local || data.theme || DEFAULT_THEME);

    const account = $('settings-account');
    if (account) {
      account.innerHTML = [
        ['Display name', esc(data.displayName || 'not set')],
        ['Pronouns', esc(data.pronouns || 'not set')],
        ['Role', esc(data.role || 'member')],
        ['Leaderboard', data.leaderboardOptIn ? 'visible' : 'hidden'],
      ].map(function (row) {
        return '<div class="k">' + row[0] + '</div><div class="v">' + row[1] + '</div>';
      }).join('');
    }

    const usernameInput = $('settings-username');
    const publicToggle = $('settings-profile-public');
    const profileSave = $('settings-profile-save');
    const profileState = $('profile-state');
    const profileLink = $('settings-profile-link');
    const profileStatus = $('settings-profile-status');
    function renderProfile(username, isPublic) {
      if (publicToggle) publicToggle.checked = Boolean(isPublic);
      if (profileState) {
        profileState.textContent = isPublic ? 'public' : 'private';
        profileState.className = 'tag' + (isPublic ? ' ok' : '');
      }
      if (profileLink) {
        profileLink.innerHTML = username
          ? (isPublic ? 'Your page: <a href="/@' + encodeURIComponent(username) + '" target="_blank" rel="noopener">/@' + esc(username) + '</a>' : 'Preview is private until you turn it on. Pick a username and flip the switch.')
          : 'Choose a username to claim your Asteria page.';
      }
    }
    if (usernameInput && !usernameInput.value) usernameInput.value = data.username || data.slugSuggestion || '';
    renderProfile(data.username || '', data.profilePublic);
    if (profileSave) profileSave.addEventListener('click', function () {
      profileSave.disabled = true;
      if (profileStatus) profileStatus.textContent = '';
      api('/api/me/settings', {
        method: 'POST',
        body: JSON.stringify({
          username: usernameInput ? usernameInput.value.trim().toLowerCase().replace(/^@/, '') : '',
          profilePublic: Boolean(publicToggle && publicToggle.checked),
        }),
      }).then(function (res) {
        renderProfile(res.username || '', res.profilePublic);
        if (profileStatus) { profileStatus.textContent = 'saved'; profileStatus.classList.add('on'); setTimeout(function () { profileStatus.classList.remove('on'); }, 1400); }
      }).catch(function (error) {
        if (profileStatus) profileStatus.textContent = (error && error.message) || 'not saved';
      }).finally(function () { profileSave.disabled = false; });
    });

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
      if (copy) copy.textContent = 'No join channel is configured for Asteria.';
      return;
    }
    if (copy) copy.textContent = 'Asteria can add you to #' + channel.name + ' for huddle alerts and the daily chatter.';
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
              : 'Asteria could not add you automatically. Open Slack and join there.';
            joinError.classList.remove('hidden');
          }
        });
    });
  }).catch(function () {});
}

async function initDaily(){
  const GROUPS = {
    draft: ['main_update_text', 'song_text', 'event_text'],
    question: ['daily_question_enabled', 'daily_question_include_in_daily_update', 'daily_question_send_time', 'daily_question_prompt', 'daily_question_reply_text'],
    welcome: ['welcomer_enabled', 'welcome_message_content', 'rules_canvas_url'],
    reminder: ['daily_update_reminder_enabled', 'daily_update_reminder_time', 'timezone'],
    followup: ['daily_update_thread_enabled', 'daily_update_thread_message'],
    ping: ['daily_update_ping_user_group_id'],
  };
  let channelId = new URLSearchParams(window.location.search).get('channel') || '';
  let loaded = {};
  let loadNumber = 0;
  let pingGroups = [];
  suggestTimezones($('d-timezone'));

  function read(key){ const el = $('d-' + key); return el.type === 'checkbox' ? el.checked : el.value; }
  function write(key, value){
    const el = $('d-' + key);
    if (el.type === 'checkbox') el.checked = Boolean(value); else el.value = value == null ? '' : value;
    // Read back, because a text box tidies line endings and that is not an edit.
    loaded[key] = read(key);
  }
  function say(group, text){
    const el = $('saved-' + group);
    el.textContent = text;
    el.classList.add('on');
  }
  function edited(group){ return GROUPS[group].filter(function (key) { return read(key) !== loaded[key]; }); }
  function unsaved(){ return Object.keys(GROUPS).some(function (group) { return edited(group).length > 0; }); }

  function save(group){
    const target = channelId;
    const body = { channelId: target };
    const keys = edited(group);
    keys.forEach(function (key) { body[key] = read(key); });
    if (!keys.length) { say(group, 'saved'); return Promise.resolve(); }
    return api(group === 'draft' ? '/api/daily/draft' : '/api/daily/settings', { method: 'POST', body: JSON.stringify(body) })
      .then(function (res) {
        if (target !== channelId) return;
        keys.forEach(function (key) { loaded[key] = body[key]; });
        if (res.settings) contact(res.settings);
        say(group, res.startsTomorrow ? 'saved, starts tomorrow' : 'saved');
      })
      .catch(function (error) { say(group, error.message); throw error; });
  }

  function contact(settings){
    const mention = settings.daily_update_reminder_enabled && settings.contact_name;
    $('d-contact').textContent = mention ? 'Goes to ' + settings.contact_name + ', who switched it on.' : '';
  }

  async function load(){
    const mine = ++loadNumber;
    const data = await api('/api/daily' + (channelId ? '?channel=' + encodeURIComponent(channelId) : ''));
    if (mine !== loadNumber) return;
    if (!data.channelId) {
      $('d-message').textContent = 'No channels yet. Add Asteria to a channel you manage and it will show up here.';
      return;
    }
    channelId = data.channelId;
    $('d-channel').innerHTML = data.channels.map(function (c) {
      return '<option value="' + esc(c.id) + '">#' + esc(c.name) + '</option>';
    }).join('');
    $('d-channel').value = channelId;
    window.history.replaceState(null, '', '/daily?channel=' + encodeURIComponent(channelId));
    if (data.groups) {
      const current = data.settings.daily_update_ping_user_group_id;
      const groups = data.groups.slice();
      pingGroups = groups;
      $('d-group-search').value = '';
      searchGroups();
      if (current && !groups.some(function (g) { return g.id === current; })) groups.push({ id: current, name: current });
      $('d-daily_update_ping_user_group_id').innerHTML = '<option value="">Nobody</option>' + groups.map(function (g) {
        return '<option value="' + esc(g.id) + '">@' + esc(g.name) + '</option>';
      }).join('');
      $('d-ping-section').classList.remove('hidden');
    }
    loaded = {};
    Object.keys(GROUPS).forEach(function (group) {
      GROUPS[group].forEach(function (key) { write(key, group === 'draft' ? data.draft[key] : data.settings[key]); });
      $('saved-' + group).classList.remove('on');
    });
    contact(data.settings);
    $('d-questions').innerHTML = (data.recentQuestions || []).map(function (q) {
      return '<li><span class="n">' + esc(q) + '</span></li>';
    }).join('') || '<li><span class="empty">Nothing yet.</span></li>';
    $('d-message').textContent = data.banned ? 'An admin has switched Asteria off in this channel, so nothing is posted.' : '';
    $('d-body').classList.remove('hidden');
  }
  function show(){
    return load().catch(function () { $('d-message').textContent = 'Could not load this channel. Reload to try again.'; });
  }

  // Matches that start with what was typed come first, then any other match.
  function searchGroups(){
    const query = $('d-group-search').value.trim().replace(/^@/, '').toLowerCase();
    const found = !query ? [] : pingGroups.map(function (g) {
      const names = [g.name, g.title || ''].map(function (name) { return name.toLowerCase(); });
      const starts = names.some(function (name) { return name.startsWith(query); });
      return { group: g, rank: starts ? 0 : names.some(function (name) { return name.includes(query); }) ? 1 : 2 };
    }).filter(function (match) { return match.rank < 2; })
      .sort(function (a, b) { return a.rank - b.rank || a.group.name.localeCompare(b.group.name); });
    $('d-group-results').innerHTML = found.slice(0, 8).map(function (match) {
      const g = match.group;
      const title = g.title && g.title !== g.name ? '<span class="muted">' + esc(g.title) + '</span>' : '';
      return '<button type="button" data-group="' + esc(g.id) + '">@' + esc(g.name) + title + '</button>';
    }).join('');
    $('d-group-count').textContent = !query ? '' : !found.length ? 'No groups match.'
      : found.length > 8 ? 'Showing 8 of ' + found.length + '. Keep typing to narrow it down.' : '';
  }
  $('d-group-search').addEventListener('input', searchGroups);
  $('d-group-search').addEventListener('keydown', function (event) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = $('d-group-results').querySelector('button');
    if (first) first.click();
  });
  $('d-group-results').addEventListener('click', function (event) {
    const button = event.target.closest('button');
    if (!button) return;
    const select = $('d-daily_update_ping_user_group_id');
    select.value = button.dataset.group;
    $('d-group-search').value = '';
    searchGroups();
    select.focus();
    say('ping', 'not saved yet');
  });

  $('d-channel').addEventListener('change', function () {
    if (unsaved() && !window.confirm('Leave without saving your changes?')) { $('d-channel').value = channelId; return; }
    channelId = $('d-channel').value;
    $('d-body').classList.add('hidden');
    show();
  });
  document.querySelectorAll('button[data-save]').forEach(function (button) {
    button.addEventListener('click', function () {
      button.disabled = true;
      save(button.dataset.save).catch(function () {}).finally(function () { button.disabled = false; });
    });
  });
  $('d-clear').addEventListener('click', function () {
    if (!window.confirm('Clear this draft?')) return;
    api('/api/daily/draft', { method: 'POST', body: JSON.stringify({ channelId: channelId, clear: true }) })
      .then(function () { GROUPS.draft.forEach(function (key) { write(key, ''); }); say('draft', 'cleared'); })
      .catch(function (error) { say('draft', error.message); });
  });
  $('d-send').addEventListener('click', function () {
    const name = $('d-channel').selectedOptions[0].textContent;
    if (!window.confirm('Post this update in ' + name + ' now?')) return;
    const button = $('d-send');
    const target = channelId;
    button.disabled = true;
    $('d-channel').disabled = true;
    save('draft')
      .then(function () {
        say('draft', 'sending');
        return api('/api/daily/send', { method: 'POST', body: JSON.stringify({ channelId: target }) });
      })
      .then(function (res) {
        GROUPS.draft.forEach(function (key) { write(key, ''); });
        say('draft', res.followUpFailed ? 'sent, but the follow-up failed' : 'sent');
      })
      .catch(function (error) { say('draft', error.message); })
      .finally(function () { button.disabled = false; $('d-channel').disabled = false; });
  });
  await show();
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

function initHeaderMenus(){
  const accountBtn = $('account-button');
  const accountMenu = $('account-menu');
  const navBtn = $('nav-toggle');
  const navPanel = $('nav-panel');
  function close(menu, button){
    if (!menu || menu.classList.contains('hidden')) return;
    menu.classList.add('hidden');
    if (button) button.setAttribute('aria-expanded', 'false');
  }
  function toggle(menu, button){
    if (!menu || !button) return;
    const open = menu.classList.contains('hidden');
    close(accountMenu, accountBtn);
    close(navPanel, navBtn);
    menu.classList.toggle('hidden', !open);
    button.setAttribute('aria-expanded', String(open));
  }
  if (accountBtn && accountMenu) accountBtn.addEventListener('click', function (event) { event.stopPropagation(); toggle(accountMenu, accountBtn); });
  if (navBtn && navPanel) navBtn.addEventListener('click', function (event) { event.stopPropagation(); toggle(navPanel, navBtn); });
  document.addEventListener('click', function (event) {
    if (accountMenu && !accountMenu.classList.contains('hidden') && !accountMenu.contains(event.target)) close(accountMenu, accountBtn);
    if (navPanel && !navPanel.classList.contains('hidden') && !navPanel.contains(event.target)) close(navPanel, navBtn);
  });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    close(accountMenu, accountBtn);
    close(navPanel, navBtn);
  });
}

initHeaderMenus();
initJoinPrompt();
if (view === 'dashboard') { initMyPoints().catch(function () {}); initDashboard(); }
else if (view === 'huddles') initHuddles().catch(function () {});
else if (view === 'channels') initChannels().catch(function () {});
else if (view === 'feedback') initFeedback();
else if (view === 'users') initUsers().catch(function () {});
else if (view === 'messages') initMessages().catch(function () {});
else if (view === 'admin') initAdmin().catch(function () {});
else if (view === 'settings') initSettings();
else if (view === 'daily') initDaily().catch(function () {});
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
