import { DateTime } from 'luxon';
import { formatHuddleLength } from './huddle-page.js';
import { ORBIT_FAVICON, ORBIT_MARK_SVG } from './theme.js';
import { BASE, CREDIT_LINKS, escapeHtml, FONT_FACES, SHELL_STYLES, THEME_BOOT, TOKENS } from './ui.js';

const ADMIN_STYLES = `
.breadcrumb{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--text-muted);margin-bottom:8px}
.breadcrumb:hover{color:var(--text-default);text-decoration:none}
.crumbs{margin-bottom:8px}
.filter-form{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:14px}
.filter-form .field{gap:4px}
.filter-form select,.filter-form input{min-width:170px}
.filter-form input[type=search]{min-width:210px}
.status-pill{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;font-size:11.5px;
  font-weight:600;background:var(--bg-sunken);color:var(--text-muted);white-space:nowrap}
.status-pill i{width:6px;height:6px;border-radius:50%;background:currentColor}
.status-pill.active{background:var(--green-soft);color:var(--green)}
.status-pill.ended{background:var(--bg-sunken);color:var(--text-default)}
.status-pill.opted_out,.status-pill.unverified{background:var(--amber-soft);color:var(--amber)}
.huddle-list tbody tr{cursor:pointer}
.huddle-list a.rowlink{color:var(--text-default);font-family:var(--font-mono);font-size:12.5px}
.huddle-list a.rowlink:hover{color:var(--accent);text-decoration:underline}
.pager{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:12px;font-size:12.5px;color:var(--text-muted);flex-wrap:wrap}
.pager .btns{display:flex;gap:8px}
.detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:16px}
.detail-head h1{font-size:24px;line-height:1.1;letter-spacing:-.018em;font-weight:650;margin:0}
.detail-head .sub{color:var(--text-muted);font-size:12.5px;margin-top:4px}
.fact-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 12px}
.fact-grid .cell{background:var(--bg-surface);border-radius:var(--radius-card);box-shadow:var(--shadow-card);padding:14px 16px}
.fact-grid .k{font-size:12px;color:var(--text-muted);font-weight:550}
.fact-grid .v{margin-top:6px;font-size:22px;font-weight:650;line-height:1.1;letter-spacing:-.02em;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.fact-grid .v.small{font-size:14px;font-family:var(--font-mono);letter-spacing:0}
@media (max-width:820px){.fact-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.note{border-radius:12px;background:var(--bg-surface);box-shadow:var(--shadow-card);border-left:3px solid var(--accent);
  padding:11px 14px;color:var(--text-muted);font-size:13px;margin:0 0 10px}
.note.warn{border-left-color:var(--amber)}
.timeline{list-style:none;margin:0;padding:0;border-top:1px solid var(--border-default)}
.ev{display:grid;grid-template-columns:7.4rem 6.5rem minmax(0,1fr);gap:12px;align-items:start;padding:10px 2px;
  border-bottom:1px solid var(--border-default);font-size:13px}
.ev .when{font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);white-space:nowrap;padding-top:2px}
.ev .rel{font-family:var(--font-mono);font-size:11.5px;color:var(--text-faint);white-space:nowrap;padding-top:2px}
.ev .what{min-width:0;color:var(--text-muted);overflow-wrap:anywhere}
.ev .what b{color:var(--text-default);font-weight:600}
.ev .who{font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted)}
.ev .detail{display:block;color:var(--text-muted);font-size:12px;margin-top:2px;font-family:var(--font-mono);overflow-wrap:anywhere}
.ev .dotmark{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--text-faint);margin-right:5px;vertical-align:middle}
.ev.join .dotmark{background:var(--green)}
.ev.leave .dotmark{background:var(--blue)}
.ev.warn{background:var(--amber-soft);border-left:2px solid var(--amber);padding-left:8px}
.ev.err{background:var(--crimson-soft);border-left:2px solid var(--crimson);padding-left:8px}
.ev.end .dotmark,.ev.start .dotmark{background:var(--accent)}
.people-table .pname{font-family:var(--font-mono);font-size:12px}
.reason{display:inline-block;font-family:var(--font-mono);font-size:11px;color:var(--text-muted);background:var(--bg-sunken);
  border-radius:999px;padding:2px 7px;margin:2px 4px 0 0}
.section-title{font-size:16px;font-weight:600;margin:20px 0 8px;display:flex;align-items:center;gap:10px}
.section-title .count{font-family:var(--font-mono);font-size:12px;font-weight:450;color:var(--text-muted)}
.empty-box{border-radius:12px;background:var(--bg-surface);box-shadow:var(--shadow-card);padding:24px 16px;text-align:center;color:var(--text-muted);font-size:13px}
.hfm-admin-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:0 0 12px}
.hfm-admin-grid .panel{padding:14px 16px}
.hfm-admin-grid h3{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-muted);margin:0 0 8px;font-weight:600}
.hfm-admin-list{list-style:none;margin:0;padding:0;display:grid;gap:7px;font-size:12.5px}
.hfm-admin-list li{display:flex;align-items:center;justify-content:space-between;gap:12px}
.hfm-admin-list .hfm-admin-person{display:flex;align-items:center;gap:8px;min-width:0}
.hfm-admin-list .hfm-admin-person .ev-av{width:24px;height:24px;font-size:10.5px}
.hfm-admin-list .hfm-admin-person span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hfm-admin-list .hfm-admin-val{font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);white-space:nowrap}
.hfm-admin-list .hfm-admin-empty{color:var(--text-muted)}
@media (max-width:700px){.hfm-admin-grid{grid-template-columns:1fr}}

.ev{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:12px 2px;border-bottom:1px solid var(--border-default)}
.ev-main{display:flex;align-items:flex-start;gap:10px;min-width:0}
.ev-av{width:30px;height:30px;border-radius:50%;object-fit:cover;flex:none;background:var(--bg-sunken);border:1px solid var(--border-default)}
.ev-initial{display:grid;place-items:center;font-size:12px;font-weight:600;color:var(--text-muted)}
.ev-text{min-width:0}
.ev-line{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;font-size:13.5px}
.ev-line b{color:var(--text-default);font-weight:600}
.ev-who{display:inline-flex;flex-direction:column;line-height:1.2}
.ev-who b{font-weight:600;color:var(--text-default)}
.ev-who em{font-style:normal;font-family:var(--font-mono);font-size:11px;color:var(--text-muted)}
.ev-who-cell{display:flex;align-items:center;gap:10px}
.ev-detail{color:var(--text-muted);font-size:12px}
.ev-side{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex:none;text-align:right}
.ev-side .when{font-family:var(--font-mono);font-size:11px;color:var(--text-muted);white-space:nowrap}
.ev-points{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:var(--accent-soft);color:var(--accent);font-family:var(--font-mono);font-size:11px;font-weight:600}
.ev-points.negative{background:var(--crimson-soft);color:var(--crimson)}
.ev.points .dotmark{display:none}
.ev .dotmark{margin-top:11px;flex:none}
.manual-points-form{display:grid;grid-template-columns:minmax(180px,1fr) 120px minmax(180px,1.4fr) auto;gap:10px;align-items:end}
.manual-points-form .saved{grid-column:1/-1}
@media (max-width:820px){.manual-points-form{grid-template-columns:1fr}.ev{flex-direction:column;gap:6px}.ev-side{flex-direction:row;align-items:center;gap:10px}}

@media (max-width:700px){
  .filter-form{flex-direction:column;align-items:stretch}
  .filter-form .field{width:100%}
  .filter-form select,.filter-form input{width:100%;min-width:0;min-height:44px;font-size:16px}
  .filter-form .btn{min-height:44px}
  .ev{grid-template-columns:1fr;gap:2px;padding:10px 2px}
  .ev .when,.ev .rel{display:inline;padding:0}
  .ev .rel{margin-left:8px}
  .fact-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .fact-grid .cell{padding:12px}
  .fact-grid .v{font-size:19px}
  .detail-head h1{font-size:20px}
  .pager .btn{min-height:44px}
}

/* Visual timeline: one horizontal line per person, scroll sideways. */
.tl-card{background:var(--panel);box-shadow:var(--shadow-card);border-radius:var(--radius-card);overflow:hidden;margin:0 0 12px}
.tl-card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid var(--border-default)}
.tl-legend{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:11.5px;color:var(--text-muted)}
.tl-legend span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.tl-legend i{display:inline-block;flex:none}
.tl-legend .lg-bar{width:18px;height:7px;border-radius:999px;background:var(--green)}
.tl-legend .lg-cap{width:6px;height:6px;border-radius:50%;background:var(--green)}
.tl-legend .lg-cap.leave{border-radius:2px;background:var(--blue)}
.tl-legend .lg-diamond{width:7px;height:7px;border-radius:1px;background:var(--accent);transform:rotate(45deg)}
.tl-legend .lg-diamond.still{background:var(--green)}
.tl-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tl-hint{font-size:11px;color:var(--text-faint);white-space:nowrap}
.tl-navs{display:inline-flex;gap:4px}
.tl-nav{display:inline-grid;place-items:center;width:30px;height:30px;padding:0;border:1px solid var(--border-default);
  border-radius:999px;background:var(--surface);color:var(--text-default);font:inherit;font-size:15px;line-height:1;cursor:pointer}
.tl-nav:hover:not(:disabled){background:var(--bg-hover);border-color:var(--border-strong)}
.tl-nav:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.tl-nav:disabled{opacity:.32;cursor:default}
.tl-nav.hidden{display:none}
.tl-scroll{overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;position:relative;
  scrollbar-width:thin;scrollbar-color:var(--border-strong) transparent;border-radius:0 0 var(--radius-card) var(--radius-card);
  user-select:none;-webkit-user-select:none}
.tl-scroll.can-scroll{cursor:grab}
.tl-scroll.dragging{cursor:grabbing}
.tl-card img{-webkit-user-drag:none}
.tl-scroll::-webkit-scrollbar{height:10px}
.tl-scroll::-webkit-scrollbar-track{background:transparent}
.tl-scroll::-webkit-scrollbar-thumb{background:var(--border-strong);border-radius:999px;border:2px solid var(--panel)}
.tl-scroll:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.tl-board{--tl-name-w:190px;width:max(100%, calc(var(--tl-name-w) + var(--tl-track-min)))}
.tl-ruler-row,.tl-row{display:grid;grid-template-columns:var(--tl-name-w) minmax(var(--tl-track-min),1fr)}
.tl-name{position:sticky;left:0;z-index:3;background:var(--panel);border-right:1px solid var(--border-default);
  box-shadow:8px 0 12px -10px rgba(0,0,0,.4);
  display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;min-width:0;padding:8px 10px}
.tl-ruler-row .tl-name{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-faint);font-weight:650;padding:8px 10px;border-bottom:1px solid var(--border-default)}
.tl-row{border-bottom:1px solid var(--border-default)}
.tl-row:last-child{border-bottom:0}
.tl-row:hover .tl-name,.tl-row:hover .tl-track{background:var(--bg-hover)}
.tl-person{display:flex;align-items:center;gap:7px;min-width:0;max-width:100%}
.tl-person .ev-av{width:24px;height:24px;font-size:10.5px}
.tl-person-text{display:flex;flex-direction:column;min-width:0;line-height:1.2}
.tl-person-text b{font-size:12px;font-weight:600;color:var(--text-default);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.tl-person-text em{font-style:normal;font-family:var(--font-mono);font-size:10px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.tl-still{display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:600;color:var(--green);
  background:var(--green-soft);border-radius:999px;padding:1px 6px;white-space:nowrap}
.tl-still::before{content:'';width:6px;height:6px;border-radius:1px;background:currentColor;transform:rotate(45deg);flex:none}
.tl-ruler{position:relative;height:30px;min-width:0;background:var(--panel);border-bottom:1px solid var(--border-default)}
.tl-tick{position:absolute;top:0;height:100%;transform:translateX(-50%);display:flex;align-items:center;
  font-family:var(--font-mono);font-size:10.5px;color:var(--text-faint);white-space:nowrap}
.tl-tick.edge-left{transform:none}
.tl-tick.edge-right{transform:translateX(-100%)}
.tl-track{position:relative;min-height:44px;min-width:0;overflow:hidden;background-color:var(--panel);
  background-image:linear-gradient(to right,var(--border-default) 0 1px,transparent 1px);
  background-size:var(--tl-grid) 100%;background-repeat:repeat-x}
.tl-track::before{content:'';position:absolute;left:0;right:0;top:50%;height:1px;background:var(--border-default);transform:translateY(-.5px)}
.tl-bar{position:absolute;top:50%;height:8px;transform:translateY(-50%);border-radius:999px;background:var(--green);
  min-width:5px;z-index:1;opacity:.88;box-shadow:0 0 0 1px color-mix(in oklab,var(--green) 55%,transparent)}
.tl-bar.inferred{background:repeating-linear-gradient(45deg,var(--green) 0 3px,transparent 3px 6px);box-shadow:inset 0 0 0 1px var(--green);opacity:.85}
.tl-bar.open{background:linear-gradient(90deg,var(--green),var(--accent));opacity:1}
.tl-cap{position:absolute;top:50%;z-index:2;width:6px;height:6px;border-radius:50%;background:var(--green);
  transform:translate(-50%,-50%);left:clamp(5px,var(--pos),calc(100% - 5px));box-shadow:0 0 0 2px var(--panel)}
.tl-cap.leave{border-radius:2px;background:var(--blue)}
.tl-diamond{position:absolute;top:50%;z-index:3;width:8px;height:8px;border-radius:1px;background:var(--accent);
  transform:translate(-50%,-50%) rotate(45deg);left:clamp(6px,var(--pos),calc(100% - 6px));
  box-shadow:0 0 0 2px var(--panel);cursor:help}
.tl-diamond.warn{background:var(--amber)}
.tl-diamond.err{background:var(--crimson)}
.tl-diamond.still{background:var(--green)}
.tl-tip{position:fixed;z-index:80;max-width:min(280px,calc(100vw - 24px));padding:6px 9px;border-radius:8px;
  background:var(--bg-sheet);color:var(--text-default);border:1px solid var(--border-strong);box-shadow:var(--shadow-card);
  font-size:11.5px;line-height:1.35;pointer-events:none;transform:translate(-50%,-100%);white-space:normal}
.tl-tip[hidden]{display:none}
@media (max-width:700px){
  .tl-card{border-radius:14px}
  .tl-board{--tl-name-w:132px}
  .tl-card-head{padding:9px 10px;gap:8px}
  .tl-legend{gap:9px;font-size:10.5px}
  .tl-hint{font-size:10px}
  .tl-nav{width:36px;height:36px}
  .tl-name{padding:8px 7px;gap:3px}
  .tl-ruler-row .tl-name{padding:8px 7px}
  .tl-person{gap:6px}
  .tl-person .ev-av{width:22px;height:22px;font-size:10px}
  .tl-person-text b{font-size:11.5px}
  .tl-person-text em{display:none}
  .tl-still{font-size:9.5px;padding:1px 5px;gap:4px}
  .tl-still::before{width:5px;height:5px}
  .tl-ruler{height:28px}
  .tl-tick{font-size:9.5px}
  .tl-track{min-height:46px}
  .tl-bar{height:7px}
  .tl-cap{width:5px;height:5px}
  .tl-diamond{width:8px;height:8px}
}
`;

function shell({ active = 'huddles', title, body }) {
  const link = (id, href, label, icon) =>
    `<a class="nav-item${id === active ? ' on' : ''}" href="${href}"${id === active ? ' aria-current="page"' : ''}><span class="nav-icon">${icon}</span><span>${label}</span></a>`;
  return `<!doctype html>
<html lang="en" data-view="admin">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · Asteria Admin</title>
<meta name="robots" content="noindex,nofollow">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/assets/asteria-logo.svg" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}${SHELL_STYLES}${ADMIN_STYLES}</style>
</head>
<body class="admin-body">
<div class="admin-shell">
  <aside class="sidebar">
    <a class="brand" href="/admin"><span class="brand-mark" style="display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--accent-soft);color:var(--accent)">${ORBIT_MARK_SVG}</span><span>Asteria Admin</span></a>
    <div class="sidebar-label">Admin</div>
    <nav class="side-nav" aria-label="Admin sections">
      ${link('admin', '/admin', 'Admin', '⚙️')}
      ${link('huddles', '/admin/huddles', 'Huddles', '🎧')}
      ${link('dashboard', '/dashboard', 'App', '📊')}
    </nav>
    <div class="sidebar-foot">
      <div class="admin-credit">${CREDIT_LINKS}</div>
    </div>
  </aside>
  <main class="admin-main"><div class="content"><div class="page">${body}</div></div></main>
</div>
</body>
</html>`;
}

function formatWhen(epochSeconds, timezone) {
  if (!epochSeconds) {
    return 'unknown';
  }
  return DateTime.fromSeconds(Number(epochSeconds), { zone: timezone || 'UTC' }).toFormat('d LLL yyyy, HH:mm:ss');
}

function relativeOffset(epochSeconds, startedAt) {
  if (!epochSeconds || !startedAt) {
    return '';
  }
  const diff = Math.max(0, Math.round(Number(epochSeconds) - Number(startedAt)));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return `+${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s).padStart(2, '0')}`;
}

function sqlTimestampToEpoch(value) {
  if (!value) {
    return 0;
  }
  const parsed = DateTime.fromSQL(String(value), { zone: 'UTC' });
  return parsed.isValid ? Math.floor(parsed.toSeconds()) : 0;
}

const ACTION_LABELS = {
  huddle_started: 'started',
  huddle_ended: 'ended',
  huddle_join: 'joined',
  huddle_leave: 'left',
  huddle_join_observed: 'joined',
  huddle_leave_observed: 'left',
  huddle_review_generated: 'review generated',
  huddle_review_prompt_skipped: 'review prompt skipped',
  huddle_attendance_partial: 'attendance partially unproven',
  huddle_tracking_disabled: 'tracking disabled',
  huddle_tracking_paused: 'tracking paused',
  huddle_opt_out: 'opted out',
  huddle_stats_requested: 'stats requested',
  huddle_review_denied: 'not approved',
  huddle_track_again: 'approved',
  huddle_track_again_denied: 'not approved',
  huddle_review_delivered_dm: 'review delivered',
  huddle_error: 'error',
  points_added: 'points added',
  silly_request: 'triggered',
  silly_request_denied: 'not approved',
  silly_request_silent: 'ignored',
};

function normalizeAction(action) {
  return String(action || '')
    .replace(/^huddle_error$/, 'huddle_error')
    .toLowerCase();
}

function isErrorAction(action) {
  const name = normalizeAction(action);
  return name === 'huddle_error' || name.endsWith('_denied') || name.endsWith('_skipped') || name.endsWith('_partial');
}

function isWarnAction(action) {
  const name = normalizeAction(action);
  return name.includes('disabled') || name.includes('paused') || name.includes('opt_out') || name.includes('error');
}

function describeDetail(action, detail, callId) {
  const raw = String(detail || '');
  const normalized = normalizeAction(action);
  const stripped = callId && raw.startsWith(`${callId}:`) ? raw.slice(callId.length + 1) : raw === callId ? '' : raw;
  if (normalized === 'huddle_error') {
    return stripped;
  }
  if (normalized === 'huddle_attendance_partial' && stripped) {
    return `${stripped} open attendance interval${stripped === '1' ? '' : 's'}`;
  }
  if (normalized === 'huddle_join_observed' || normalized === 'huddle_leave_observed') {
    return stripped || 'checked online';
  }
  if (normalized === 'huddle_track_again') {
    return stripped || 'approved';
  }
  return stripped;
}

function parsePointsDetail(action, detail) {
  if (normalizeAction(action) !== 'points_added') {
    return { points: null, reason: String(detail || '') };
  }
  const match = /^([+-]?\d+)\s*pts(?:\s*·\s*(.*))?$/i.exec(String(detail || '').trim());
  if (!match) {
    return { points: null, reason: String(detail || '') };
  }
  return { points: Number(match[1]), reason: String(match[2] || '').trim() };
}

/**
 * Build the sorted timeline for one huddle: huddle start and end, every
 * attendance join/leave interval, and every trigger log row tied to the call.
 */
export function buildHuddleTimeline({ huddle, attendance = [], triggerLog = [], timezone = 'UTC' }) {
  const callId = huddle?.call_id || '';
  const events = [];
  if (huddle?.started_at) {
    events.push({
      ts: Number(huddle.started_at),
      order: 0,
      kind: 'start',
      action: 'huddle_started',
      who: huddle.created_by || '',
      detail: '',
      label: 'Huddle started',
    });
  }
  for (const interval of attendance) {
    const joinedAt = Number(interval.joined_at) || 0;
    if (joinedAt) {
      events.push({
        ts: joinedAt,
        order: 1,
        kind: 'join',
        action: 'attendance_join',
        who: interval.user_id || '',
        detail: 'attendance interval',
        label: 'joined',
      });
    }
    if (interval.left_at != null && Number(interval.left_at) > 0) {
      events.push({
        ts: Number(interval.left_at),
        order: 1,
        kind: 'leave',
        action: 'attendance_leave',
        who: interval.user_id || '',
        detail: Number(interval.inferred) === 1 ? 'attendance interval · checked online' : 'attendance interval',
        label: 'left',
      });
    }
  }
  for (const row of triggerLog || []) {
    const action = normalizeAction(row.action);
    const ts = sqlTimestampToEpoch(row.created_at);
    const kind = isErrorAction(action)
      ? 'err'
      : isWarnAction(action)
        ? 'warn'
        : action.includes('join')
          ? 'join'
          : action.includes('leave')
            ? 'leave'
            : 'event';
    const detail = describeDetail(action, row.detail, callId);
    const parsed = parsePointsDetail(action, detail);
    events.push({
      ts,
      order: 2,
      id: Number(row.id) || 0,
      kind: action === 'points_added' ? 'points' : kind,
      action,
      who: row.user_id || '',
      detail: parsed.reason,
      points: parsed.points,
      label: ACTION_LABELS[action] || action.replace(/_/g, ' '),
    });
  }
  if (huddle?.ended_at) {
    events.push({
      ts: Number(huddle.ended_at),
      order: 3,
      kind: 'end',
      action: 'huddle_ended',
      who: '',
      detail: '',
      label: 'ended',
    });
  }
  events.sort((a, b) => a.ts - b.ts || a.order - b.order || (a.id || 0) - (b.id || 0));

  // Merge the synthetic end event in at the right time while keeping the
  // original order stable for equal timestamps.
  return events.map((event) => ({
    ...event,
    when: formatWhen(event.ts, timezone),
    rel: relativeOffset(event.ts, huddle?.started_at),
  }));
}

export function renderAdminHuddlesIndex({
  huddles = [],
  channels = [],
  filters = {},
  page = 1,
  totalPages = 1,
  total = 0,
  timezone = 'UTC',
}) {
  const options = (entries, selected) =>
    entries
      .map(
        ([value, label]) =>
          `<option value="${escapeHtml(value)}"${String(value) === String(selected) ? ' selected' : ''}>${escapeHtml(label)}</option>`,
      )
      .join('');
  const channelOptions = options(
    [['', 'All channels'], ...channels.map((c) => [c.id, `#${c.name || 'Unknown channel'}`])],
    filters.channel || '',
  );
  const statusOptions = options(
    [
      ['', 'Every status'],
      ['active', 'Active'],
      ['ended', 'Ended'],
      ['opted_out', 'Tracking off / opted out'],
      ['unverified', 'Unverified placeholder'],
    ],
    filters.status || '',
  );
  const now = Math.floor(Date.now() / 1000);
  const rows = huddles
    .map((huddle) => {
      const status = String(huddle.status || 'ended');
      const duration = huddle.ended_at
        ? Math.max(0, Number(huddle.ended_at) - Number(huddle.started_at || 0))
        : Math.max(0, now - Number(huddle.started_at || 0));
      const link = `/admin/huddles/${encodeURIComponent(huddle.call_id)}`;
      return `<tr data-href="${escapeHtml(link)}">
  <td data-label="Huddle" class="nowrap"><a class="rowlink" href="${escapeHtml(link)}">${escapeHtml(huddle.call_id)}</a><div class="sub">${escapeHtml(huddle.started_at ? formatWhen(huddle.started_at, timezone) : 'unknown')}</div></td>
  <td data-label="Channel">${escapeHtml(huddle.channel_name ? `#${huddle.channel_name}` : 'Unknown channel')}</td>
  <td data-label="Status"><span class="status-pill ${escapeHtml(status)}"><i></i>${escapeHtml(status.replace(/_/g, ' '))}</span></td>
  <td data-label="Length" class="num">${escapeHtml(huddle.ended_at ? formatHuddleLength(duration) : huddle.started_at ? `${formatHuddleLength(duration)} live` : 'unknown')}</td>
  <td data-label="People" class="num">${Number(huddle.members) || 0}</td>
  <td data-label="Points" class="num">${huddle.points ? Number(huddle.points) : '-'}</td>
  <td data-label="" class="act">${huddle.errors ? `<span class="tag bad">${Number(huddle.errors)} error${Number(huddle.errors) === 1 ? '' : 's'}</span> ` : ''}<a class="btn ghost tiny" href="${escapeHtml(link)}">Timeline</a></td>
</tr>`;
    })
    .join('');
  const baseQuery = (nextPage) => {
    const params = new URLSearchParams();
    if (filters.channel) params.set('channel', filters.channel);
    if (filters.status) params.set('status', filters.status);
    if (filters.q) params.set('q', filters.q);
    if (nextPage > 1) params.set('page', String(nextPage));
    const query = params.toString();
    return `/admin/huddles${query ? `?${query}` : ''}`;
  };
  const body = `<div class="crumbs"><a class="breadcrumb" href="/admin">&larr; Admin</a></div>
<div class="page-head">
  <div>
    <p class="kicker">admin</p>
    <h1>Huddles</h1>
    <div class="desc">Every huddle Asteria has recorded. Open one to see its join and leave timeline, plus logged errors and events.</div>
  </div>
</div>
<form class="filter-form" method="get" action="/admin/huddles">
  <div class="field"><label for="f-channel">Channel</label><select id="f-channel" name="channel">${channelOptions}</select></div>
  <div class="field"><label for="f-status">Status</label><select id="f-status" name="status">${statusOptions}</select></div>
  <div class="field"><label for="f-q">Call id contains</label><input id="f-q" type="search" name="q" value="${escapeHtml(filters.q || '')}" placeholder="R0..."></div>
  <button class="btn" type="submit">Filter</button>
  ${filters.channel || filters.status || filters.q ? '<a class="btn ghost" href="/admin/huddles">Reset</a>' : ''}
</form>
<div class="panel flush"><div class="table-wrap"><table class="huddle-list">
  <thead><tr><th>Huddle</th><th>Channel</th><th>Status</th><th class="num">Length</th><th class="num">People</th><th class="num">Points</th><th></th></tr></thead>
  <tbody>${rows || '<tr><td colspan="7" class="empty-cell">No huddles match those filters.</td></tr>'}</tbody>
</table></div></div>
<div class="pager">
  <span>${total} huddle${total === 1 ? '' : 's'}${totalPages > 1 ? ` · page ${page} of ${totalPages}` : ''}</span>
  <span class="btns">
    ${page > 1 ? `<a class="btn ghost tiny" href="${escapeHtml(baseQuery(page - 1))}">Previous</a>` : ''}
    ${page < totalPages ? `<a class="btn ghost tiny" href="${escapeHtml(baseQuery(page + 1))}">Next</a>` : ''}
  </span>
</div>
<script>
document.querySelectorAll('tr[data-href]').forEach(function (row) {
  row.addEventListener('click', function (event) {
    if (event.target.closest('a,button')) return;
    window.location.href = row.getAttribute('data-href');
  });
});
</script>`;
  return shell({ active: 'huddles', title: 'Huddles', body });
}

function clampPercent(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function pctFor(visual, ts) {
  return clampPercent(((Number(ts) - visual.start) / visual.duration) * 100);
}

function formatAxisClock(epochSeconds, timezone, withSeconds = false) {
  return DateTime.fromSeconds(Number(epochSeconds), { zone: timezone || 'UTC' }).toFormat(
    withSeconds ? 'HH:mm:ss' : 'HH:mm',
  );
}

/**
 * Lay out the huddle as one horizontal line per person: bars for presence
 * intervals, join/leave caps, and diamonds for logged status updates such as
 * "still in huddle" or "checked online".
 */
export function buildHuddleVisualTimeline({ huddle, attendance = [], timeline = [], people = [], timezone = 'UTC' }) {
  const isLive = huddle?.status === 'active' && !huddle?.ended_at;
  const now = Math.floor(Date.now() / 1000);
  const eventTimes = (timeline || []).map((event) => Number(event.ts)).filter((ts) => ts > 0);
  const start = Number(huddle?.started_at) || Math.min(now, ...eventTimes);
  const lastEvent = eventTimes.length ? Math.max(...eventTimes) : start + 60;
  let end;
  if (huddle?.ended_at && Number(huddle.ended_at) > start) {
    end = Number(huddle.ended_at);
  } else if (isLive) {
    end = Math.max(now, start + 1);
  } else {
    end = Math.max(lastEvent, start + 60);
  }
  if (end <= start) end = start + 1;
  const duration = end - start;
  const trackMin = Math.max(680, Math.min(4200, Math.round((duration / 60) * 6)));
  const niceSteps = [10, 15, 30, 60, 120, 300, 600, 900, 1200, 1800, 3600, 7200, 14400, 21600, 43200, 86400];
  let step = niceSteps[niceSteps.length - 1];
  for (const candidate of niceSteps) {
    if ((candidate / duration) * trackMin >= 108) {
      step = candidate;
      break;
    }
  }
  const gridPct = Math.max(0.5, (step / duration) * 100);
  const withSeconds = duration < 600;
  const showDate = duration > 86400;
  const ticks = [];
  for (let t = start; t <= end + 0.001 && ticks.length < 200; t += step) {
    const pct = clampPercent(((t - start) / duration) * 100);
    const label = showDate
      ? DateTime.fromSeconds(t, { zone: timezone || 'UTC' }).toFormat('d LLL HH:mm')
      : formatAxisClock(t, timezone, withSeconds);
    ticks.push({ pct, label, align: pct <= 0.5 ? 'left' : pct >= 99.5 ? 'right' : '' });
  }
  const pctFor = (ts) => clampPercent(((Number(ts) - start) / duration) * 100);

  const intervalsByUser = new Map();
  for (const row of attendance || []) {
    if (!row?.user_id) continue;
    const joinedAt = Number(row.joined_at) || 0;
    if (!joinedAt) continue;
    const open = row.left_at == null || Number(row.left_at) <= 0;
    const from = Math.max(start, Math.min(end, joinedAt));
    const rawTo = open ? end : Math.max(start, Math.min(end, Number(row.left_at)));
    const to = Math.max(from, rawTo);
    const entries = intervalsByUser.get(row.user_id) || [];
    entries.push({
      from,
      to,
      joinedAt,
      leftAt: open ? null : Number(row.left_at),
      open,
      inferred: Number(row.inferred) === 1,
    });
    intervalsByUser.set(row.user_id, entries);
  }

  const personMap = new Map((people || []).map((person) => [person.userId, person]));
  const allIds = new Set([
    ...(people || []).map((person) => person.userId),
    ...intervalsByUser.keys(),
    ...(timeline || []).map((event) => event.who).filter(Boolean),
  ]);
  allIds.delete('');

  const statusByUser = new Map();
  for (const event of timeline || []) {
    const action = String(event.action || '');
    if (!event.who || action === 'attendance_join' || action === 'attendance_leave') continue;
    if (action === 'huddle_started' || action === 'huddle_ended') continue;
    const ts = Number(event.ts) || 0;
    if (!ts) continue;
    let label = event.label || action || 'status';
    if (event.detail && String(event.detail).toLowerCase() !== String(label).toLowerCase()) {
      label = `${label} · ${event.detail}`;
    }
    if (event.points !== null && event.points !== undefined) {
      label += ` (${event.points > 0 ? '+' : ''}${event.points} pts)`;
    }
    const kind = event.kind === 'err' ? 'err' : event.kind === 'warn' ? 'warn' : 'status';
    const markers = statusByUser.get(event.who) || [];
    markers.push({
      ts,
      pct: pctFor(ts),
      label,
      kind,
      action,
      tip: `${label} · ${formatAxisClock(ts, timezone, true)}`,
    });
    statusByUser.set(event.who, markers);
  }

  const rows = [...allIds]
    .map((userId) => {
      const person = personMap.get(userId) || {
        userId,
        name: 'Asteria member',
        username: '',
        avatarUrl: '',
        points: 0,
        isIn: false,
      };
      const intervals = (intervalsByUser.get(userId) || []).slice().sort((a, b) => a.from - b.from || a.to - b.to);
      const markers = (statusByUser.get(userId) || []).slice();
      for (const interval of intervals) {
        if (!interval.inferred || interval.open) continue;
        const near = markers.some((marker) => Math.abs(marker.ts - interval.to) <= 3);
        if (!near) {
          const label = 'checked online';
          markers.push({
            ts: interval.to,
            pct: pctFor(interval.to),
            label,
            kind: 'status',
            action: 'attendance_inferred_end',
            tip: `${label} · ${formatAxisClock(interval.to, timezone, true)}`,
          });
        }
      }
      const stillIn = intervals.some((interval) => interval.open) || (isLive && Boolean(person.isIn));
      if (stillIn) {
        const label = 'still in huddle';
        markers.push({
          ts: end,
          pct: 100,
          label,
          kind: 'still',
          action: 'still_in_huddle',
          tip: `${label} · ${formatAxisClock(end, timezone, true)}`,
        });
      }
      const seen = new Set();
      const uniqueMarkers = markers
        .sort((a, b) => a.ts - b.ts)
        .filter((marker) => {
          const key = `${Math.round(marker.ts)}|${marker.label}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      const times = [...intervals.map((interval) => interval.joinedAt), ...uniqueMarkers.map((marker) => marker.ts)];
      const firstTs = times.length ? Math.min(...times) : Number.MAX_SAFE_INTEGER;
      return { person, intervals, markers: uniqueMarkers, stillIn, firstTs };
    })
    .sort((a, b) => a.firstTs - b.firstTs || String(a.person.name).localeCompare(String(b.person.name)));

  return { isLive, start, end, duration, trackMin, gridPct, ticks, rows };
}

function formatFmDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours) return `${hours}h ${minutes}m ${secs}s`;
  if (minutes) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

function renderAdminHuddleFmSection(huddlefm) {
  if (!huddlefm) {
    return '';
  }
  const totals = huddlefm.totals || {};
  const sessions = Array.isArray(huddlefm.sessions) ? huddlefm.sessions : [];
  const sessionCount = Number(totals.sessionCount) || sessions.length || 0;
  if (!sessionCount) {
    return `<h2 class="section-title">HuddleFM <span class="count">0 sessions</span></h2>
<div class="empty-box">No HuddleFM session recaps recorded for this huddle yet.</div>`;
  }
  const listHtml = (rows, render) =>
    rows.length
      ? `<ul class="hfm-admin-list">${rows.map(render).join('\n')}</ul>`
      : '<p class="hfm-admin-empty">No data recorded.</p>';
  const requesterRows = (huddlefm.requesters || []).slice(0, 10).map((row) => {
    const avatar = row.avatarUrl
      ? `<img class="ev-av" src="${escapeHtml(row.avatarUrl)}" alt="" onerror="this.style.display='none'">`
      : `<span class="ev-av ev-initial">${escapeHtml((row.name || row.userId || '?').slice(0, 1).toUpperCase())}</span>`;
    return `<li><span class="hfm-admin-person">${avatar}<span>${escapeHtml(row.name || row.userId)}</span></span><span class="hfm-admin-val">${Number(row.songs) || 0} songs</span></li>`;
  });
  const artistRows = (huddlefm.topArtists || [])
    .slice(0, 10)
    .map(
      (row) =>
        `<li><span class="hfm-admin-person"><span>${escapeHtml(row.artist)}</span></span><span class="hfm-admin-val">${Number(row.songs) || 0} plays</span></li>`,
    );
  const songRows = (huddlefm.topSongs || [])
    .slice(0, 10)
    .map(
      (row) =>
        `<li><span class="hfm-admin-person"><span>${escapeHtml(row.title || 'Unknown song')}${row.artist ? ` · ${escapeHtml(row.artist)}` : ''}</span></span><span class="hfm-admin-val">${Number(row.plays) || 0} plays</span></li>`,
    );
  const hostRows = (huddlefm.hosts || []).slice(0, 10).map((row) => {
    const avatar = row.avatarUrl
      ? `<img class="ev-av" src="${escapeHtml(row.avatarUrl)}" alt="" onerror="this.style.display='none'">`
      : `<span class="ev-av ev-initial">${escapeHtml((row.name || row.hostLabel || '?').slice(0, 1).toUpperCase())}</span>`;
    return `<li><span class="hfm-admin-person">${avatar}<span>${escapeHtml(row.name || row.hostLabel || 'Unknown host')}</span></span><span class="hfm-admin-val">${Number(row.sessions) || 0} sessions</span></li>`;
  });
  const sessionRows = sessions
    .map((session, index) => {
      const longest = session.longestSongTitle
        ? `${session.longestSongTitle}${session.longestSongSeconds ? ` · ${formatFmDuration(session.longestSongSeconds)}` : ''}`
        : '';
      return `<tr>
  <td class="num">${index + 1}</td>
  <td>${escapeHtml(session.endedLabel || '')}</td>
  <td>${escapeHtml(session.reason || 'session ended')}</td>
  <td>${escapeHtml(session.hostName || session.hostLabel || 'unknown')}</td>
  <td class="num">${Number(session.songsPlayed) || 0}</td>
  <td class="num">${Number(session.requestedSongs) || 0}</td>
  <td class="num">${Number(session.autoplaySongs) || 0}</td>
  <td class="num">${escapeHtml(formatFmDuration(session.listeningSeconds))}</td>
  <td>${escapeHtml(session.topRequesterName || '')}</td>
  <td>${escapeHtml(session.topArtist || '')}</td>
  <td>${escapeHtml(longest)}</td>
</tr>`;
    })
    .join('\n');
  return `<h2 class="section-title">HuddleFM <span class="count">${sessionCount} session${sessionCount === 1 ? '' : 's'} · ${Number(totals.songsPlayed) || 0} songs</span></h2>
<div class="fact-grid">
  <div class="cell"><div class="k">Listening time</div><div class="v">${escapeHtml(formatFmDuration(totals.listeningSeconds))}</div></div>
  <div class="cell"><div class="k">Songs played</div><div class="v">${Number(totals.songsPlayed) || 0}</div></div>
  <div class="cell"><div class="k">Songs added</div><div class="v">${Number(totals.requestedSongs) || 0}</div></div>
  <div class="cell"><div class="k">Unique artists</div><div class="v">${Number(totals.uniqueArtists) || 0}</div></div>
</div>
<div class="hfm-admin-grid">
  <div class="panel"><h3>Most songs added</h3>${listHtml(requesterRows, (row) => row)}</div>
  <div class="panel"><h3>Top artists</h3>${listHtml(artistRows, (row) => row)}</div>
  <div class="panel"><h3>Most played songs</h3>${listHtml(songRows, (row) => row)}</div>
  <div class="panel"><h3>Session hosts</h3>${listHtml(hostRows, (row) => row)}</div>
</div>
<div class="panel flush"><div class="table-wrap"><table class="people-table">
  <thead><tr><th class="num">#</th><th>Ended</th><th>Reason</th><th>Host</th><th class="num">Songs</th><th class="num">Added</th><th class="num">Autoplay</th><th class="num">Listening</th><th>Top requester</th><th>Top artist</th><th>Longest song</th></tr></thead>
  <tbody>${sessionRows}</tbody>
</table></div></div>`;
}

export function renderAdminHuddleDetail({
  huddle,
  channelName = '',
  timeline = [],
  people = [],
  attendance = [],
  target = null,
  huddlefm = null,
  timezone = 'UTC',
}) {
  const callId = huddle.call_id;
  const isLive = huddle.status === 'active' && !huddle.ended_at;
  const duration = huddle.ended_at
    ? Math.max(0, Number(huddle.ended_at) - Number(huddle.started_at || 0))
    : Math.max(0, Math.floor(Date.now() / 1000) - Number(huddle.started_at || 0));
  const events = timeline.length
    ? timeline
        .map((event) => {
          const whoName = event.whoName || '';
          const whoUsername = event.whoUsername || '';
          const whoAvatar = event.whoAvatar || '';
          const avatar = whoName
            ? whoAvatar
              ? `<img class="ev-av" src="${escapeHtml(whoAvatar)}" alt="" onerror="this.style.display='none'">`
              : `<span class="ev-av ev-initial">${escapeHtml(whoName.slice(0, 1).toUpperCase())}</span>`
            : '<span class="dotmark"></span>';
          const identity = whoName
            ? `<span class="ev-who"><b>${escapeHtml(whoName)}</b>${whoUsername ? `<em>${escapeHtml(whoUsername)}</em>` : ''}</span>`
            : '';
          const detail = event.detail ? `<span class="detail">${escapeHtml(event.detail)}</span>` : '';
          const points =
            event.points !== null && event.points !== undefined
              ? event.points
              : event.whoPoints !== null && event.whoPoints !== undefined
                ? event.whoPoints
                : null;
          const pointsLabel =
            points !== null
              ? `<span class="ev-points${points < 0 ? ' negative' : ''}">${points > 0 ? '+' : ''}${points} pts</span>`
              : '';
          return `<li class="ev ${escapeHtml(event.kind)}">
  <div class="ev-main">
    ${avatar}
    <div class="ev-text">
      <div class="ev-line"><b>${escapeHtml(event.label)}</b>${identity}${detail ? `<span class="ev-detail">${detail}</span>` : ''}</div>
    </div>
  </div>
  <div class="ev-side"><span class="when">${escapeHtml(event.when)}</span>${pointsLabel}</div>
</li>`;
        })
        .join('')
    : '<li class="ev"><div class="ev-main"><span class="ev-who">No timeline events recorded for this huddle.</span></div></li>';
  const peopleRows = people.length
    ? people
        .map((person) => {
          const reasons = (person.reasons || [])
            .map((reason) => `<span class="reason">${escapeHtml(reason)}</span>`)
            .join('');
          const avatar = person.avatarUrl
            ? `<img class="ev-av" src="${escapeHtml(person.avatarUrl)}" alt="" draggable="false" onerror="this.style.display='none'">`
            : `<span class="ev-av ev-initial">${escapeHtml((person.name || '?').slice(0, 1).toUpperCase())}</span>`;
          return `<tr>
  <td data-label="Person"><span class="ev-who-cell">${avatar}<span class="ev-who"><b>${escapeHtml(person.name || 'Asteria member')}</b>${person.username ? `<em>${escapeHtml(person.username)}</em>` : ''}</span></span></td>
  <td data-label="Intervals" class="num">${person.intervals}</td>
  <td data-label="Recorded time" class="num">${escapeHtml(person.seconds ? formatHuddleLength(person.seconds) : '0m')}${person.partial ? ' +' : ''}</td>
  <td data-label="Points" class="num">${person.points || 0}</td>
  <td data-label="Reasons">${reasons || '<span class="muted">-</span>'}</td>
</tr>`;
        })
        .join('')
    : '<tr><td colspan="5" class="empty-cell">Nobody was recorded in this huddle.</td></tr>';
  const notes = [];
  if (huddle.status === 'unverified') {
    notes.push(
      '<p class="note warn">This is an unverified placeholder. Asteria saw presence events before it knew which channel the huddle was in, and the thread message never arrived.</p>',
    );
  }
  if (timeline.some((event) => event.action === 'huddle_attendance_partial')) {
    notes.push(
      '<p class="note warn">Some attendance could not be proven because a join interval was never closed. Points only count proven time.</p>',
    );
  }
  if (target?.label) {
    const nameById = new Map(people.map((person) => [person.userId, person.name || person.userId]));
    const winners =
      Array.isArray(target.winners) && target.winners.length
        ? target.winners.map((id) => nameById.get(id) || id).join(', ')
        : 'nobody';
    notes.push(
      `<p class="note"><b>Target:</b> ${escapeHtml(target.label)}${target.blurb ? ` · ${escapeHtml(target.blurb)}` : ''} · winners: ${escapeHtml(winners)}</p>`,
    );
  }
  const visual = buildHuddleVisualTimeline({ huddle, attendance, timeline, people, timezone });
  const rulerTicks = visual.ticks
    .map(
      (tick) =>
        `<span class="tl-tick${tick.align ? ` edge-${tick.align}` : ''}" style="left:${tick.pct.toFixed(2)}%">${escapeHtml(tick.label)}</span>`,
    )
    .join('');
  const visualRows = visual.rows.length
    ? visual.rows
        .map((row) => {
          const person = row.person;
          const avatar = person.avatarUrl
            ? `<img class="ev-av" src="${escapeHtml(person.avatarUrl)}" alt="" draggable="false" onerror="this.style.display='none'">`
            : `<span class="ev-av ev-initial">${escapeHtml((person.name || '?').slice(0, 1).toUpperCase())}</span>`;
          const intervalsHtml = row.intervals
            .map((interval) => {
              const leftPct = clampPercent(((interval.from - visual.start) / visual.duration) * 100);
              const widthPct = Math.max(0.35, clampPercent(((interval.to - interval.from) / visual.duration) * 100));
              const barClass = `tl-bar${interval.inferred ? ' inferred' : ''}${interval.open ? ' open' : ''}`;
              const joinedLabel = `joined ${formatAxisClock(interval.joinedAt, timezone, true)}`;
              const leftLabel = interval.open
                ? 'still in huddle'
                : `left ${formatAxisClock(interval.leftAt, timezone, true)}`;
              const barTip = interval.open ? `${joinedLabel} · still in huddle` : `${joinedLabel} · ${leftLabel}`;
              const joinMark = `<span class="tl-cap join" style="--pos:${pctFor(visual, interval.from).toFixed(2)}%" data-tip="${escapeHtml(joinedLabel)}" aria-label="${escapeHtml(joinedLabel)}"></span>`;
              const leaveMark = interval.open
                ? ''
                : `<span class="tl-cap leave" style="--pos:${pctFor(visual, interval.leftAt).toFixed(2)}%" data-tip="${escapeHtml(leftLabel)}" aria-label="${escapeHtml(leftLabel)}"></span>`;
              return `<span class="${barClass}" style="left:${leftPct.toFixed(2)}%;width:${Math.min(100 - leftPct, widthPct).toFixed(2)}%" data-tip="${escapeHtml(barTip)}"></span>${joinMark}${leaveMark}`;
            })
            .join('');
          const markersHtml = row.markers
            .map(
              (marker) =>
                `<span class="tl-diamond ${escapeHtml(marker.kind)}" style="--pos:${marker.pct.toFixed(2)}%" data-tip="${escapeHtml(marker.tip)}" aria-label="${escapeHtml(marker.tip)}"></span>`,
            )
            .join('');
          return `<div class="tl-row">
  <div class="tl-name tl-sticky">
    <span class="tl-person">${avatar}<span class="tl-person-text"><b>${escapeHtml(person.name || 'Asteria member')}</b>${person.username ? `<em>${escapeHtml(person.username)}</em>` : ''}</span></span>
    ${row.stillIn ? '<span class="tl-still">still in huddle</span>' : ''}
  </div>
  <div class="tl-track">${intervalsHtml}${markersHtml}</div>
</div>`;
        })
        .join('')
    : '';
  const visualCard = visual.rows.length
    ? `<div class="tl-card">
  <div class="tl-card-head">
    <div class="tl-legend" aria-label="Timeline legend">
      <span><i class="lg-bar"></i>in huddle</span>
      <span><i class="lg-cap"></i>joined</span>
      <span><i class="lg-cap leave"></i>left</span>
      <span><i class="lg-diamond"></i>status</span>
      <span><i class="lg-diamond still"></i>still in huddle</span>
    </div>
    <div class="tl-tools">
      <span class="tl-hint">Scroll sideways</span>
      <span class="tl-navs">
        <button type="button" class="tl-nav" data-tl-nav="-1" aria-label="Scroll timeline left">&larr;</button>
        <button type="button" class="tl-nav" data-tl-nav="1" aria-label="Scroll timeline right">&rarr;</button>
      </span>
    </div>
  </div>
  <div class="tl-scroll" tabindex="0" role="region" aria-label="Huddle timeline, scroll sideways for the whole duration">
    <div class="tl-board" style="--tl-track-min:${visual.trackMin}px;--tl-grid:${visual.gridPct.toFixed(3)}%">
      <div class="tl-ruler-row" aria-hidden="true"><div class="tl-name tl-sticky">Person</div><div class="tl-ruler">${rulerTicks}</div></div>
      ${visualRows}
    </div>
  </div>
  <div class="tl-tip" id="tl-tip" hidden></div>
</div>`
    : '<div class="empty-box">No presence or status events recorded for this huddle.</div>';
  const errorCount = timeline.filter((event) => event.kind === 'err').length;
  const body = `<div class="crumbs"><a class="breadcrumb" href="/admin/huddles">&larr; All huddles</a></div>
<div class="detail-head">
  <div>
    <p class="kicker">huddle timeline</p>
    <h1>${escapeHtml(channelName ? `#${channelName}` : 'Unknown channel')}</h1>
    <p class="sub"><span class="mono">${escapeHtml(callId)}</span> · started ${escapeHtml(formatWhen(huddle.started_at, timezone))}${huddle.ended_at ? ` · ended ${escapeHtml(formatWhen(huddle.ended_at, timezone))}` : ''}</p>
  </div>
  <div><span class="status-pill ${escapeHtml(huddle.status || 'ended')}"><i></i>${escapeHtml(isLive ? 'active now' : (huddle.status || 'ended').replace(/_/g, ' '))}</span></div>
</div>
${notes.join('')}
<div class="fact-grid">
  <div class="cell"><div class="k">Length</div><div class="v">${escapeHtml(formatHuddleLength(duration))}${isLive ? ' live' : ''}</div></div>
  <div class="cell"><div class="k">People (ever)</div><div class="v">${people.length}</div></div>
  <div class="cell"><div class="k">Points awarded</div><div class="v">${people.reduce((sum, person) => sum + (Number(person.points) || 0), 0)}</div></div>
  <div class="cell"><div class="k">Logged events</div><div class="v">${timeline.length}${errorCount ? ` <span class="tag bad">${errorCount} error${errorCount === 1 ? '' : 's'}</span>` : ''}</div></div>
</div>
${renderAdminHuddleFmSection(huddlefm)}
<h2 class="section-title">Timeline <span class="count">${visual.rows.length} ${visual.rows.length === 1 ? 'person' : 'people'} · ${escapeHtml(formatHuddleLength(visual.duration))}</span></h2>
${visualCard}
<h2 class="section-title">Event log <span class="count">${timeline.length} events</span></h2>
<ul class="timeline">${events}</ul>
<h2 class="section-title">People <span class="count">${people.length}</span></h2>
<div class="panel flush"><div class="table-wrap"><table class="people-table">
  <thead><tr><th>Person</th><th class="num">Intervals</th><th class="num">Recorded time</th><th class="num">Points</th><th>Reasons</th></tr></thead>
  <tbody>${peopleRows}</tbody>
</table></div></div>
<h2 class="section-title">Add points manually</h2>
<div class="panel">
  <form id="manual-points-form" class="manual-points-form">
    <div class="field"><label for="mp-person">Person</label>
      <select id="mp-person">${people.map((person) => `<option value="${escapeHtml(person.userId)}">${escapeHtml(person.name || 'Asteria member')}${person.username ? ` (${escapeHtml(person.username)})` : ''}</option>`).join('')}</select></div>
    <div class="field"><label for="mp-points">Points</label><input id="mp-points" type="number" step="1" min="-100000" max="100000" value="5" required></div>
    <div class="field" style="grid-column:span 2"><label for="mp-reason">Reason</label><input id="mp-reason" maxlength="200" placeholder="Why are they getting these points?" required></div>
    <button class="btn" type="submit"${people.length ? '' : ' disabled'}>Add points</button>
    <span class="saved" id="mp-status"></span>
  </form>
</div>
<script>
(function(){
  var form=document.getElementById('manual-points-form');
  if(!form) return;
  form.addEventListener('submit', function(event){
    event.preventDefault();
    var status=document.getElementById('mp-status');
    var button=form.querySelector('button[type=submit]');
    var payload={
      userId: document.getElementById('mp-person').value,
      points: Number(document.getElementById('mp-points').value),
      reason: document.getElementById('mp-reason').value.trim(),
      huddleId: ${JSON.stringify(callId)}
    };
    button.disabled=true;
    if(status){ status.textContent='saving...'; status.classList.remove('on'); }
    fetch('/api/admin/points', { method:'POST', headers:{'content-type':'application/json','accept':'application/json'}, body: JSON.stringify(payload) })
      .then(function(res){ return res.json().catch(function(){return {};}).then(function(data){ if(!res.ok) throw new Error(data.sike ? 'SIKE' : (data.error || 'failed')); }); })
      .then(function(){ window.location.reload(); })
      .catch(function(error){ button.disabled=false; if(status) status.textContent=(error && error.message) || 'failed'; });
  });
})();
(function(){
  var tip=document.getElementById('tl-tip');
  if(!tip) return;
  function show(el){
    var text=el.getAttribute('data-tip');
    if(!text){ return; }
    tip.textContent=text;
    tip.hidden=false;
    var rect=el.getBoundingClientRect();
    var width=tip.offsetWidth || 180;
    var half=Math.min(width/2, window.innerWidth/2 - 12);
    tip.style.left=Math.max(half, Math.min(window.innerWidth - half, rect.left + rect.width/2)) + 'px';
    tip.style.top=Math.max(64, rect.top - 8) + 'px';
  }
  function hide(){ tip.hidden=true; }
  document.querySelectorAll('.tl-card [data-tip]').forEach(function(el){
    el.addEventListener('pointerenter', function(){ show(el); });
    el.addEventListener('pointerleave', hide);
    el.addEventListener('click', function(event){ event.preventDefault(); event.stopPropagation(); show(el); });
  });
  document.addEventListener('click', hide);
  document.querySelectorAll('.tl-scroll').forEach(function(scroller){
    scroller.addEventListener('scroll', hide, { passive: true });
  });
})();
(function(){
  var scroller=document.querySelector('.tl-scroll');
  if(!scroller) return;
  var navButtons=Array.prototype.slice.call(document.querySelectorAll('[data-tl-nav]'));
  function maxScroll(){ return Math.max(0, scroller.scrollWidth - scroller.clientWidth); }
  function sync(){
    var max=maxScroll();
    var scrollable=max > 2;
    scroller.classList.toggle('can-scroll', scrollable);
    navButtons.forEach(function(btn){
      var dir=Number(btn.getAttribute('data-tl-nav')) || 1;
      btn.classList.toggle('hidden', !scrollable);
      btn.disabled=!scrollable || (dir < 0 ? scroller.scrollLeft <= 1 : scroller.scrollLeft >= max - 1);
    });
  }
  navButtons.forEach(function(btn){
    btn.addEventListener('click', function(){
      var step=Math.max(240, Math.round(scroller.clientWidth * 0.65));
      var dir=Number(btn.getAttribute('data-tl-nav')) || 1;
      var target=Math.min(maxScroll(), Math.max(0, scroller.scrollLeft + dir * step));
      if(scroller.scrollTo) scroller.scrollTo({ left: target, behavior: 'smooth' });
      else scroller.scrollLeft=target;
    });
  });
  scroller.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  if(window.requestAnimationFrame) requestAnimationFrame(sync); else sync();
  scroller.addEventListener('wheel', function(event){
    if(event.ctrlKey) return;
    if(Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    var max=maxScroll();
    if(max <= 0) return;
    var delta=event.deltaY;
    if(event.deltaMode === 1) delta *= 16;
    else if(event.deltaMode === 2) delta *= scroller.clientWidth;
    var next=Math.min(max, Math.max(0, scroller.scrollLeft + delta));
    if(next !== scroller.scrollLeft){
      event.preventDefault();
      scroller.scrollLeft=next;
    }
  }, { passive: false });
  var drag=null;
  scroller.addEventListener('pointerdown', function(event){
    if(event.pointerType !== 'mouse' || event.button !== 0 || maxScroll() <= 0) return;
    drag={ id: event.pointerId, startX: event.clientX, startLeft: scroller.scrollLeft };
    scroller.classList.add('dragging');
    try { scroller.setPointerCapture(event.pointerId); } catch (error) {}
  });
  scroller.addEventListener('pointermove', function(event){
    if(!drag || event.pointerId !== drag.id) return;
    scroller.scrollLeft=drag.startLeft - (event.clientX - drag.startX);
  });
  function endDrag(event){
    if(!drag) return;
    if(event && event.pointerId !== undefined && event.pointerId !== drag.id) return;
    try { scroller.releasePointerCapture(drag.id); } catch (error) {}
    drag=null;
    scroller.classList.remove('dragging');
  }
  scroller.addEventListener('pointerup', endDrag);
  scroller.addEventListener('pointercancel', endDrag);
  window.addEventListener('pointerup', endDrag);
})();
</script>`;
  return shell({ active: 'huddles', title: `Huddle ${callId}`, body });
}
