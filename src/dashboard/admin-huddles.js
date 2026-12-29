import { DateTime } from 'luxon';
import { formatHuddleLength } from './huddle-page.js';
import { ORBIT_FAVICON, ORBIT_MARK_SVG } from './theme.js';
import { BASE, CREDIT_LINKS, escapeHtml, FONT_FACES, SHELL_STYLES, TOKENS } from './ui.js';

const ADMIN_STYLES = `
.breadcrumb{display:inline-flex;align-items:center;gap:6px;font-size:14px;color:var(--muted);margin-bottom:12px}
.breadcrumb:hover{color:var(--text);text-decoration:none}
.crumbs{margin-bottom:14px}
.filter-form{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap;margin-bottom:18px}
.filter-form .field{gap:4px}
.filter-form select,.filter-form input{min-width:170px}
.filter-form input[type=search]{min-width:210px}
.status-pill{display:inline-flex;align-items:center;gap:6px;height:22px;padding:0 8px;border:1px solid var(--line);
  border-radius:999px;font-size:12px;color:var(--muted);white-space:nowrap}
.status-pill.active{color:var(--green);border-color:color-mix(in oklab,var(--green) 35%,transparent)}
.status-pill.ended{color:var(--ink-2)}
.status-pill.opted_out,.status-pill.unverified{color:var(--yellow);border-color:color-mix(in oklab,var(--yellow) 40%,transparent)}
.status-pill i{width:6px;height:6px;border-radius:50%;background:currentColor}
.huddle-list tbody tr{cursor:pointer}
.huddle-list tbody tr:hover td{background:var(--hover)}
.huddle-list a.rowlink{color:var(--text);font-family:var(--font-mono);font-size:13px}
.huddle-list a.rowlink:hover{color:var(--accent);text-decoration:underline}
.pager{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px;font-size:14px;color:var(--muted)}
.pager .btns{display:flex;gap:8px}
.detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}
.detail-head h1{font-family:var(--font-heading);font-size:clamp(28px,4vw,38px);line-height:1.1;letter-spacing:-.03em;font-weight:600;margin:0}
.detail-head .sub{color:var(--muted);font-size:15.5px;margin-top:6px}
.fact-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--line);border-radius:14px;
  background:var(--panel);overflow:hidden;margin:0 0 22px}
.fact-grid .cell{padding:14px 16px;border-left:1px solid var(--line)}
.fact-grid .cell:first-child{border-left:0}
.fact-grid .k{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:600}
.fact-grid .v{font-family:var(--font-heading);font-size:22px;font-weight:600;line-height:1.15;margin-top:4px;letter-spacing:-.02em;overflow-wrap:anywhere}
.fact-grid .v.small{font-size:16px;font-family:var(--font-mono);letter-spacing:0}
@media (max-width:760px){.fact-grid{grid-template-columns:1fr 1fr}.fact-grid .cell:nth-child(3){border-left:0}.fact-grid .cell:nth-child(n+3){border-top:1px solid var(--line)}}
.note{border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:10px;background:var(--panel);
  padding:11px 14px;color:var(--ink-2);font-size:14.5px;margin:0 0 12px}
.note.warn{border-left-color:var(--yellow)}
.timeline{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.ev{display:grid;grid-template-columns:7.4rem 7.2rem minmax(0,1fr);gap:12px;align-items:start;padding:10px 2px;
  border-bottom:1px solid var(--line);font-size:15px}
.ev .when{font-family:var(--font-mono);font-size:12px;color:var(--muted);white-space:nowrap;padding-top:2px}
.ev .rel{font-family:var(--font-mono);font-size:12px;color:var(--faint);white-space:nowrap;padding-top:2px}
.ev .what{min-width:0;color:var(--ink-2);overflow-wrap:anywhere}
.ev .what b{color:var(--text);font-weight:600}
.ev .tagline{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);margin-right:6px}
.ev .who{font-family:var(--font-mono);font-size:12px;color:var(--muted)}
.ev .detail{display:block;color:var(--muted);font-size:13.5px;margin-top:2px;font-family:var(--font-mono);overflow-wrap:anywhere}
.ev .dotmark{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--muted);margin-right:5px;vertical-align:middle}
.ev.join .dotmark{background:var(--green)}
.ev.leave .dotmark{background:var(--blue)}
.ev.warn{background:var(--tint);border-left:2px solid var(--yellow);padding-left:8px}
.ev.err{background:var(--red-tint);border-left:2px solid var(--red);padding-left:8px}
.ev.end .dotmark,.ev.start .dotmark{background:var(--accent)}
@media (max-width:700px){
  .ev{grid-template-columns:1fr;gap:2px;padding:10px 2px}
  .ev .when,.ev .rel{display:inline;padding:0}
  .ev .rel{margin-left:8px}
}
.people-table td .who{display:flex;align-items:center;gap:8px}
.people-table .pname{font-family:var(--font-mono);font-size:13px}
.reason{display:inline-block;font-family:var(--font-mono);font-size:11px;color:var(--ink-2);background:var(--sunken);
  border:1px solid var(--line);border-radius:999px;padding:1px 7px;margin:2px 4px 0 0}
.section-title{font-family:var(--font-heading);font-size:18px;font-weight:600;margin:26px 0 10px;display:flex;align-items:center;gap:10px}
.section-title .count{font-family:var(--font-mono);font-size:12px;color:var(--muted)}
.empty-box{border:1px dashed var(--line-2);border-radius:12px;padding:26px 16px;text-align:center;color:var(--muted);font-size:15px}
`;

function shell({ active = 'huddles', title, body }) {
  const link = (id, href, label) =>
    `<a class="navlink${id === active ? ' on' : ''}" href="${href}"${id === active ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!doctype html>
<html lang="en" data-view="admin">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · Orbit Admin</title>
<meta name="robots" content="noindex,nofollow">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ORBIT_FAVICON)}" type="image/svg+xml">
<style>${FONT_FACES}${TOKENS}${BASE}${SHELL_STYLES}${ADMIN_STYLES}</style>
</head>
<body>
<div class="shell">
<aside class="side">
  <a class="brand" href="/admin"><span class="mark">${ORBIT_MARK_SVG}</span>Orbit Admin</a>
  <nav class="side-nav" aria-label="Admin sections">
    ${link('admin', '/admin', 'Admin')}
    ${link('huddles', '/admin/huddles', 'Huddles')}
    ${link('dashboard', '/dashboard', 'App')}
  </nav>
  <div class="side-foot">
    <div class="credit">${CREDIT_LINKS}</div>
  </div>
</aside>
<main class="main"><div class="page">${body}</div></main>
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
  <td class="nowrap"><a class="rowlink" href="${escapeHtml(link)}">${escapeHtml(huddle.call_id)}</a><div class="sub">${escapeHtml(huddle.started_at ? formatWhen(huddle.started_at, timezone) : 'unknown')}</div></td>
  <td>${escapeHtml(huddle.channel_name ? `#${huddle.channel_name}` : huddle.channel_id || 'no channel')}</td>
  <td><span class="status-pill ${escapeHtml(status)}"><i></i>${escapeHtml(status.replace(/_/g, ' '))}</span></td>
  <td class="num">${escapeHtml(huddle.ended_at ? formatHuddleLength(duration) : huddle.started_at ? `${formatHuddleLength(duration)} live` : 'unknown')}</td>
  <td class="num">${Number(huddle.members) || 0}</td>
  <td class="num">${huddle.points ? Number(huddle.points) : '-'}</td>
  <td class="act">${huddle.errors ? `<span class="tag bad">${Number(huddle.errors)} error${Number(huddle.errors) === 1 ? '' : 's'}</span> ` : ''}<a class="btn ghost tiny" href="${escapeHtml(link)}">Timeline</a></td>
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
  <td><span class="pname">${escapeHtml(person.userId)}</span>${person.name && person.name !== person.userId ? `<div class="sub">${escapeHtml(person.name)}</div>` : ''}</td>
  <td class="num">${person.intervals}</td>
  <td class="num">${escapeHtml(person.seconds ? formatHuddleLength(person.seconds) : '0m')}${person.partial ? ' +' : ''}</td>
  <td class="num">${person.points || 0}</td>
  <td>${reasons || '<span class="muted">-</span>'}</td>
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
