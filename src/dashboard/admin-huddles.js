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
`;

function shell({ active = 'huddles', title, body }) {
  const link = (id, href, label, icon) =>
    `<a class="nav-item${id === active ? ' on' : ''}" href="${href}"${id === active ? ' aria-current="page"' : ''}><span class="nav-icon">${icon}</span><span>${label}</span></a>`;
  return `<!doctype html>
<html lang="en" data-view="admin">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · Orbit Admin</title>
<meta name="robots" content="noindex,nofollow">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}${SHELL_STYLES}${ADMIN_STYLES}</style>
</head>
<body class="admin-body">
<div class="admin-shell">
  <aside class="sidebar">
    <a class="brand" href="/admin"><img src="/assets/neocat-heart.png" alt="" class="brand-emoji"><span>Orbit Admin</span></a>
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
  return DateTime.fromSeconds(Number(epochSeconds), { zone: timezone || 'UTC' }).toFormat('d LLL HH:mm:ss');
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
  huddle_join: 'joined (presence event)',
  huddle_leave: 'left (presence event)',
  huddle_join_observed: 'seen in the live roster',
  huddle_leave_observed: 'gone from the live roster',
  huddle_review_generated: 'huddle review generated',
  huddle_review_prompt_skipped: 'review prompt skipped',
  huddle_attendance_partial: 'attendance partially unproven',
  huddle_tracking_disabled: 'tracking disabled mid-huddle',
  huddle_tracking_paused: 'tracking paused mid-huddle',
  huddle_opt_out: 'opted out of tracking',
  huddle_stats_requested: 'stats requested in the thread',
  huddle_review_denied: 'review request denied',
  huddle_track_again: 'asked to track the huddle again',
  huddle_track_again_denied: 'track again denied',
  huddle_review_delivered_dm: 'review delivered by DM',
  huddle_error: 'error',
  silly_request: 'bot triggered in the thread',
  silly_request_denied: 'bot trigger denied',
  silly_request_silent: 'bot stayed silent (replies off)',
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
  const stripped = callId && raw.startsWith(`${callId}:`) ? raw.slice(callId.length + 1) : raw === callId ? '' : raw;
  if (normalizeAction(action) === 'huddle_error') {
    return stripped;
  }
  if (normalizeAction(action) === 'huddle_attendance_partial' && stripped) {
    return `${stripped} open attendance interval${stripped === '1' ? '' : 's'}`;
  }
  return stripped;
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
        detail: '',
        label: 'Joined (attendance interval)',
      });
    }
    if (interval.left_at != null && Number(interval.left_at) > 0) {
      events.push({
        ts: Number(interval.left_at),
        order: 1,
        kind: 'leave',
        action: 'attendance_leave',
        who: interval.user_id || '',
        detail: Number(interval.inferred) === 1 ? 'leave time inferred' : '',
        label: 'Left (attendance interval)',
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
    events.push({
      ts,
      order: 2,
      id: Number(row.id) || 0,
      kind,
      action,
      who: row.user_id || '',
      detail: describeDetail(action, row.detail, callId),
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
      label: 'Huddle ended',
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
    [['', 'All channels'], ...channels.map((c) => [c.id, `#${c.name || c.id}`])],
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
  <td data-label="Channel">${escapeHtml(huddle.channel_name ? `#${huddle.channel_name}` : huddle.channel_id || 'no channel')}</td>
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
    <div class="desc">Every huddle Orbit has recorded. Open one to see its join and leave timeline, plus logged errors and events.</div>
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

export function renderAdminHuddleDetail({
  huddle,
  channelName = '',
  timeline = [],
  people = [],
  target = null,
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
          const who = event.who ? `<span class="who">${escapeHtml(event.who)}</span>` : '';
          const detail = event.detail ? `<span class="detail">${escapeHtml(event.detail)}</span>` : '';
          return `<li class="ev ${escapeHtml(event.kind)}">
  <span class="when">${escapeHtml(event.when)}</span>
  <span class="rel">${escapeHtml(event.rel)}</span>
  <span class="what"><span class="dotmark"></span><b>${escapeHtml(event.label)}</b> ${who}${detail}</span>
</li>`;
        })
        .join('')
    : '<li class="ev"><span class="what">No timeline events recorded for this huddle.</span></li>';
  const peopleRows = people.length
    ? people
        .map((person) => {
          const reasons = (person.reasons || [])
            .map((reason) => `<span class="reason">${escapeHtml(reason)}</span>`)
            .join('');
          return `<tr>
  <td data-label="Person"><span class="pname">${escapeHtml(person.userId)}</span>${person.name && person.name !== person.userId ? `<div class="sub">${escapeHtml(person.name)}</div>` : ''}</td>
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
      '<p class="note warn">This is an unverified placeholder. Orbit saw presence events before it knew which channel the huddle was in, and the thread message never arrived.</p>',
    );
  }
  if (timeline.some((event) => event.action === 'huddle_attendance_partial')) {
    notes.push(
      '<p class="note warn">Some attendance could not be proven because a join interval was never closed. Points only count proven time.</p>',
    );
  }
  if (target?.label) {
    const winners = Array.isArray(target.winners) && target.winners.length ? target.winners.join(', ') : 'nobody';
    notes.push(
      `<p class="note"><b>Target:</b> ${escapeHtml(target.label)}${target.blurb ? ` · ${escapeHtml(target.blurb)}` : ''} · winners: ${escapeHtml(winners)}</p>`,
    );
  }
  const errorCount = timeline.filter((event) => event.kind === 'err').length;
  const body = `<div class="crumbs"><a class="breadcrumb" href="/admin/huddles">&larr; All huddles</a></div>
<div class="detail-head">
  <div>
    <p class="kicker">huddle timeline</p>
    <h1>${escapeHtml(channelName ? `#${channelName}` : huddle.channel_id || 'No channel')}</h1>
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
<h2 class="section-title">Timeline <span class="count">${timeline.length} events</span></h2>
<ul class="timeline">${events}</ul>
<h2 class="section-title">People <span class="count">${people.length}</span></h2>
<div class="panel flush"><div class="table-wrap"><table class="people-table">
  <thead><tr><th>Person</th><th class="num">Intervals</th><th class="num">Recorded time</th><th class="num">Points</th><th>Reasons</th></tr></thead>
  <tbody>${peopleRows}</tbody>
</table></div></div>`;
  return shell({ active: 'huddles', title: `Huddle ${callId}`, body });
}
