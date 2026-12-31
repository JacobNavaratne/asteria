/**
 * A single huddle's own page, at /<call id>.
 *
 * These pages are deliberately not linked from anywhere public. The access rule
 * is: Jacob (the super admin), or somebody who was actually in the huddle. A
 * Slack link unfetcher has no session cookie, so pasting one of these links into
 * a channel shows whoever is not already allowed to see it nothing at all, and
 * the page carries noindex plus no Open Graph tags so nothing is previewed
 * either.
 */

import { awardItems } from '../huddles/points.js';
import { ORBIT_FAVICON, ORBIT_MARK_SVG } from './theme.js';
import { BASE, CREDIT_LINE, FONT_FACES, THEME_BOOT, TOKENS } from './ui.js';

const STYLES = `
.topbar{display:flex;align-items:center;justify-content:space-between;gap:16px;
  padding:0 clamp(16px,4vw,36px);height:60px;background:var(--glass);backdrop-filter:blur(12px);
  border-bottom:1px solid var(--line);position:sticky;top:0;z-index:2}
.brand{display:flex;align-items:center;gap:10px;color:var(--text);font-family:var(--font-heading);font-weight:600;font-size:18px}
.brand:hover{text-decoration:none}
.mark{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;color:var(--accent);
  background:var(--panel);border:1px solid var(--line)}
.brand-text{display:flex;flex-direction:column;line-height:1.15}
.brand-text em{font-style:normal;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-family:var(--font-body)}
.topbar .credit{font-size:13px;color:var(--muted)}
.topbar .credit a{color:inherit}
@media (max-width:560px){.topbar .credit{display:none}}
main{max-width:900px;margin:0 auto;padding:36px clamp(16px,4vw,28px) 64px}
h1{font-family:var(--font-heading);font-size:clamp(30px,5vw,44px);letter-spacing:-.03em;margin:0 0 6px;font-weight:600;line-height:1.05}
.sub{color:var(--muted);font-size:16px;margin:0 0 24px}
.sub a{color:var(--muted)}
.status{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;
  color:var(--ink-2);padding:4px 10px;border-radius:999px;border:1px solid var(--line);margin-left:11px;
  vertical-align:middle;font-weight:600}
.status i{width:6px;height:6px;border-radius:50%;background:var(--muted)}
.status.live i{background:var(--green);animation:pulse 2.4s infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
.kicker{margin:0 0 10px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--accent);font-weight:600}
.stage{margin:0 0 32px;padding:0 0 22px;border-bottom:1px solid var(--line)}
.facts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;margin:24px 0 0;border:1px solid var(--line);border-radius:14px;background:var(--panel);overflow:hidden}
.fact{padding:16px 18px;border-left:1px solid var(--line)}
.fact:first-child{border-left:0}
.fact dt{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin:0 0 5px;font-weight:600}
.fact dd{margin:0;font-size:24px;font-weight:600;font-family:var(--font-heading);letter-spacing:-.02em;line-height:1.15}
.fact dd small{font-size:12px;font-weight:400;color:var(--muted);font-family:var(--font-body)}
@media (max-width:680px){
  .facts{grid-template-columns:1fr 1fr}
  .fact:nth-child(3){border-left:0}
  .fact:nth-child(n+3){border-top:1px solid var(--line)}
}
h2{font-family:var(--font-heading);font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin:30px 0 12px;font-weight:600}
table{width:100%;border-collapse:collapse;background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden}
th{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);text-align:left;padding:10px 14px;font-weight:600;background:var(--sunken)}
td{padding:12px 14px;border-top:1px solid var(--line);vertical-align:top}
tr.longest{background:var(--tint)}
td.num,th.num{text-align:right;font-family:var(--font-mono);font-size:13.5px;white-space:nowrap}
.who-cell{display:flex;align-items:center;gap:10px}
.avatar{width:28px;height:28px;border-radius:50%;background:var(--sunken);flex:none;border:1px solid var(--line)}
.reasons{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.reason{font-family:var(--font-mono);font-size:11px;color:var(--ink-2);background:var(--sunken);
  border-radius:999px;padding:2px 8px;border:1px solid var(--line)}
.reason b{color:var(--accent);font-weight:600;margin-left:4px}
.muted{color:var(--muted)}
.bar{height:4px;border-radius:3px;background:var(--line);margin-top:8px;overflow:hidden;max-width:260px}
.bar i{display:block;height:100%;border-radius:3px;background:var(--accent)}
@media (max-width:560px){
  th,td{padding:9px 10px}
  table{font-size:14.5px}
  th.rank,td.rank{display:none}
  .reason{font-size:10.5px}
}
.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:12px}
.empty{background:var(--panel);border-radius:12px;padding:22px 16px;border:1px solid var(--line);color:var(--muted);font-size:15px}
.note{font-size:15px;color:var(--ink-2);background:var(--panel);border-radius:12px;padding:12px 15px;border:1px solid var(--line);
  border-left:3px solid var(--line-2);margin:0 0 14px}
.note.target{border-left-color:var(--accent)}
.starter{color:var(--ink-2)}
.rank{font-family:var(--font-mono);color:var(--muted);font-size:12px;width:28px}
tr.longest .reason{color:var(--gold)}
.foot{color:var(--muted);font-size:13.5px;margin-top:34px;padding-top:16px;border-top:1px solid var(--line);line-height:1.7}
.foot a{color:inherit}
.hfm-facts{margin:0 0 16px}
.hfm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.hfm-card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.hfm-card h3{font-family:var(--font-heading);font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin:0 0 10px;font-weight:600}
.hfm-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.hfm-list li{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:14.5px}
.hfm-list .hfm-person{display:flex;align-items:center;gap:8px;min-width:0}
.hfm-list .hfm-person span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hfm-list .hfm-num{font-family:var(--font-mono);font-size:12.5px;color:var(--ink-2);white-space:nowrap}
.hfm-list .hfm-songs{color:var(--muted);font-weight:400}
.hfm-empty{font-size:13.5px;color:var(--muted);margin:0}
.hfm-subhead{font-family:var(--font-heading);font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin:22px 0 10px;font-weight:600}
@media (max-width:680px){.hfm-grid{grid-template-columns:1fr}}
`;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** "1h 12m" / "8m" / "45s", which is how the one line summary reads it too. */
export function formatHuddleLength(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  if (total === 0) {
    return '0m';
  }
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (!hours) {
    return `${Math.max(1, minutes)}m`;
  }
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

/**
 * The chips under a name, each carrying what it was worth.
 *
 * `awardItems` also understands the bare strings older awards were stored as,
 * so a huddle from before the breakdown existed still shows its reasons, with
 * the values rebuilt from the rules that produced them.
 */
function reasonChips(reasons) {
  return awardItems(reasons)
    .map((item) => {
      const label = item.label === 'backfilled' ? 'rebuilt from recorded attendance' : item.label;
      return `<span class="reason">${escapeHtml(label)}${item.points ? `<b>+${item.points}</b>` : ''}</span>`;
    })
    .join('');
}

function personCell(name, avatarUrl) {
  return `<span class="who-cell">${
    avatarUrl ? `<img class="avatar" src="${escapeHtml(avatarUrl)}" alt="">` : '<span class="avatar"></span>'
  }<span>${escapeHtml(name)}</span></span>`;
}

/**
 * @param {object} view
 * @param {object} view.huddle       the huddle row
 * @param {Array}  view.participants [{ userId, name, avatarUrl, durationSeconds, points, reasons, longest }]
 * @param {object} view.channel      { name, isPrivate }
 * @param {number} view.totalPoints
 * @param {string} view.startedLabel / endedLabel
 * @param {boolean} view.reconstructed  true when this breakdown was rebuilt after the fact
 */
/**
 * What to print in "In the call".
 *
 * A partial stretch used to print 0m, which reads as "never here" for somebody
 * who was actually in the call for hours. Show the provable floor instead and
 * say so, and call out anyone Slack still lists as present.
 */
function timeLabel(participant) {
  const seconds = Number(participant.provableSeconds) || 0;
  const inNow = participant.isIn ? ' · in now' : '';
  if (seconds > 0) {
    return (participant.partial ? 'at least ' : '') + formatHuddleLength(seconds) + inNow;
  }
  if (participant.isIn) {
    return 'in now';
  }
  return participant.partial ? 'unknown' : '0m';
}

function formatFmDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours) {
    return `${hours}h ${minutes}m ${secs}s`;
  }
  if (minutes) {
    return `${minutes}m ${secs}s`;
  }
  return `${secs}s`;
}

function renderHuddleFmSection(huddlefm) {
  if (!huddlefm || !huddlefm.totals?.sessionCount) {
    return '';
  }
  const { totals, sessions = [], requesters = [], topArtists = [], topSongs = [], hosts = [] } = huddlefm;
  const requesterRows = requesters.slice(0, 8).map(
    (row) => `<li>
<span class="hfm-person">${row.avatarUrl ? `<img class="avatar" src="${escapeHtml(row.avatarUrl)}" alt="">` : '<span class="avatar"></span>'}<span>${escapeHtml(row.name || row.userId)}</span></span>
<span class="hfm-num">${row.songs} ${row.songs === 1 ? 'song' : 'songs'}${row.artists ? ` <span class="hfm-songs">· ${row.artists} ${row.artists === 1 ? 'artist' : 'artists'}</span>` : ''}</span>
</li>`,
  );
  const artistRows = topArtists.slice(0, 8).map(
    (row) => `<li>
<span class="hfm-person"><span>${escapeHtml(row.artist)}</span></span>
<span class="hfm-num">${row.songs} ${row.songs === 1 ? 'play' : 'plays'}${row.autoplay ? ` <span class="hfm-songs">· ${row.autoplay} autoplay</span>` : ''}</span>
</li>`,
  );
  const songRows = topSongs.slice(0, 8).map(
    (row) => `<li>
<span class="hfm-person"><span>${escapeHtml(row.title || 'Unknown song')}${row.artist ? ` · ${escapeHtml(row.artist)}` : ''}</span></span>
<span class="hfm-num">${row.plays} ${row.plays === 1 ? 'play' : 'plays'}</span>
</li>`,
  );
  const hostNames = hosts.map((host) => host.name || host.hostLabel || host.hostUserId).filter(Boolean);
  const highlights = [];
  if (totals.longestSong?.title) {
    highlights.push({
      label: 'Longest song',
      value: `${totals.longestSong.title}${totals.longestSong.artist ? ` · ${totals.longestSong.artist}` : ''} (${formatFmDuration(totals.longestSong.seconds)})`,
    });
  }
  if (totals.averageSongSeconds) {
    highlights.push({ label: 'Average song length', value: formatFmDuration(totals.averageSongSeconds) });
  }
  if (hostNames.length) {
    highlights.push({ label: hostNames.length === 1 ? 'Session host' : 'Session hosts', value: hostNames.join(', ') });
  }
  if (totals.autoplayPercent || totals.autoplaySongs) {
    highlights.push({
      label: 'Autoplay',
      value: `${totals.autoplayPercent}% · ${totals.autoplaySongs} of ${totals.songsPlayed} songs`,
    });
  }
  const highlightRows = highlights
    .map(
      (item) =>
        `<li><span class="hfm-person"><span>${escapeHtml(item.label)}</span></span><span class="hfm-num">${escapeHtml(item.value)}</span></li>`,
    )
    .join('\n');
  const sessionRows = sessions
    .map(
      (session, index) => `<tr>
<td class="rank">${index + 1}</td>
<td>${escapeHtml(session.endedLabel || '')}<div class="muted" style="font-size:12px">${escapeHtml(session.reason || 'session ended')}</div></td>
<td>${escapeHtml(session.hostName || session.hostLabel || 'unknown')}</td>
<td class="num">${session.songsPlayed}${session.requestedSongs || session.autoplaySongs ? ` <span class="muted">(${session.requestedSongs} added)</span>` : ''}</td>
<td class="num">${escapeHtml(formatFmDuration(session.listeningSeconds))}</td>
</tr>`,
    )
    .join('\n');

  return `
  <h2>HuddleFM</h2>
  <p class="note">${totals.sessionCount === 1 ? 'One HuddleFM session' : `${totals.sessionCount} HuddleFM sessions`} were recorded in this huddle's thread. The stats below are combined from every recap.</p>
  <dl class="facts hfm-facts">
    <div class="fact"><dt>Listening time</dt><dd>${escapeHtml(formatFmDuration(totals.listeningSeconds))}</dd></div>
    <div class="fact"><dt>Songs played</dt><dd>${totals.songsPlayed}</dd></div>
    <div class="fact"><dt>Songs added</dt><dd>${totals.requestedSongs}<small> ${totals.autoplaySongs} autoplay</small></dd></div>
    <div class="fact"><dt>Unique artists</dt><dd>${totals.uniqueArtists}</dd></div>
  </dl>
  <div class="hfm-grid">
    <div class="hfm-card">
      <h3>Most songs added</h3>
      ${requesterRows.length ? `<ul class="hfm-list">${requesterRows.join('\n')}</ul>` : '<p class="hfm-empty">No requested songs were recorded.</p>'}
    </div>
    <div class="hfm-card">
      <h3>Top artists</h3>
      ${artistRows.length ? `<ul class="hfm-list">${artistRows.join('\n')}</ul>` : '<p class="hfm-empty">No artists were recorded.</p>'}
    </div>
    <div class="hfm-card">
      <h3>Most played songs</h3>
      ${songRows.length ? `<ul class="hfm-list">${songRows.join('\n')}</ul>` : '<p class="hfm-empty">No songs were recorded.</p>'}
    </div>
    <div class="hfm-card">
      <h3>Session highlights</h3>
      ${highlightRows ? `<ul class="hfm-list">${highlightRows}</ul>` : '<p class="hfm-empty">No extra highlights were recorded.</p>'}
    </div>
  </div>
  ${
    sessions.length > 1
      ? `<h3 class="hfm-subhead">Sessions</h3>
  <div class="table-wrap"><table>
<thead><tr><th class="rank">#</th><th>Ended</th><th>Host</th><th class="num">Songs</th><th class="num">Listening</th></tr></thead>
<tbody>${sessionRows}</tbody>
</table></div>`
      : ''
  }`;
}

export function renderHuddlePage(view) {
  const {
    huddle,
    participants = [],
    channel = {},
    totalPoints = 0,
    startedLabel = 'unknown',
    endedLabel = '',
    durationSeconds = 0,
    isLive = false,
    reconstructed = false,
    attendancePartial = false,
    target = null,
    huddlefm = null,
  } = view;

  const targetWinners = Array.isArray(target?.winners)
    ? target.winners
        .map((userId) => participants.find((participant) => participant.userId === userId)?.name || userId)
        .join(', ')
    : '';

  // Naming the channel here is deliberate even when it is private. Reaching this
  // page already requires being the owner or a participant, and somebody who was
  // in a private channel already knows its name, so hiding it here would tell
  // them nothing. The surfaces that need hiding are the ones anyone can load.
  const channelLabel = channel.name
    ? `#${channel.name}`
    : huddle.channel_id
      ? huddle.channel_id.startsWith('D') || huddle.channel_id.startsWith('G')
        ? 'a DM'
        : 'a channel'
      : 'no channel';
  const startedBy = participants.find((participant) => participant.userId === huddle.created_by);
  const startedByName = startedBy?.name || 'someone';

  // `text: true` is a name rather than a figure, so it gets the smaller type.
  const facts = [
    // data-live marks the two numbers that move while the huddle is still going,
    // so the poller below can update them without reloading the page.
    { label: 'Points awarded', value: `${totalPoints}`, live: 'points' },
    { label: 'Length', value: formatHuddleLength(durationSeconds) },
    { label: 'People (ever)', value: `${participants.length}`, live: 'participants' },
    { label: 'Started by', value: startedByName, text: true },
  ];

  const longestStretch = Math.max(0, ...participants.map((participant) => participant.provableSeconds || 0));
  // The rows are sorted by points, so the medal cannot come from the row number.
  // Nobody set `longest` on this view, which left the highlight dead and gave the
  // medals to whoever happened to score highest.
  const longestId =
    longestStretch > 0
      ? participants.find((participant) => (participant.provableSeconds || 0) === longestStretch)?.userId
      : null;
  const isLongest = (participant) => Boolean(longestId) && participant.userId === longestId;
  const rows = participants
    .map((participant, index) => {
      const medal =
        participant.longest || isLongest(participant)
          ? 'var(--gold)'
          : index === 0
            ? 'var(--gold)'
            : index === 1
              ? 'var(--bronze)'
              : index === 2
                ? 'var(--silver)'
                : 'var(--ink-3)';
      const reasons = reasonChips(participant.reasons || []);
      return `<tr${participant.longest || isLongest(participant) ? ' class="longest"' : ''}>
<td data-label="#" class="rank" style="color:${medal}">${index + 1}</td>
<td data-label="Person">${personCell(participant.name, participant.avatarUrl)}${reasons ? `<div class="reasons">${reasons}</div>` : ''}${
        longestStretch > 0
          ? `<div class="bar"><i style="width:${Math.max(2, Math.round(((participant.provableSeconds || 0) / longestStretch) * 100))}%"></i></div>`
          : ''
      }</td>
<td data-label="In the call" class="num">${escapeHtml(timeLabel(participant))}</td>
<td data-label="Points" class="num">${participant.points ? `${participant.points}` : '<span class="muted">0</span>'}</td>
</tr>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>Huddle ${escapeHtml(huddle.call_id)} · Asteria</title>
<link rel="icon" href="/assets/asteria-logo.svg" type="image/svg+xml">
${THEME_BOOT}
<style>${FONT_FACES}${TOKENS}${BASE}${STYLES}</style>
</head>
<body>
<header class="topbar">
  <a class="brand" href="/">
    <span class="mark">${ORBIT_MARK_SVG}</span>
    <span class="brand-text">Asteria<em>huddle</em></span>
  </a>
  <span class="credit">${CREDIT_LINE}</span>
</header>

<main>
  <section class="stage">
  <p class="kicker">asteria · huddle</p>
  <h1>${escapeHtml(channelLabel)}<span class="status ${isLive ? 'live' : 'ended'}"><i></i>${isLive ? 'live now' : 'ended'}</span></h1>
  <p class="sub">Started ${escapeHtml(startedLabel)}${
    endedLabel ? ` · ended ${escapeHtml(endedLabel)}` : ''
  } · <span class="muted">${escapeHtml(huddle.call_id)}</span></p>

  ${
    reconstructed
      ? `<p class="note">This breakdown was rebuilt from the attendance Asteria recorded at the time. The longest
         and shortest message awards were never stored, so they are not included here. New huddles record every
         reason.</p>`
      : ''
  }
  ${
    attendancePartial
      ? `<p class="note">Some attendance could not be proven. Slack dropped a few join and leave events during
         this huddle, so the times below are the stretches Asteria can demonstrate and may undercount. Points are
         awarded on that same basis.</p>`
      : ''
  }
  ${
    target?.label
      ? `<p class="note target"><b>Huddle target:</b> ${escapeHtml(target.label)}${
          target.blurb ? ` · ${escapeHtml(target.blurb)}` : ''
        }${targetWinners ? ` · won by ${escapeHtml(targetWinners)}` : isLive ? ' · in play' : ' · nobody completed it'}</p>`
      : ''
  }
  ${
    totalPoints === 0
      ? `<p class="note">No points were awarded for this huddle. Asteria only awards points for huddles it can
         prove it was inside, and this one has no channel it was in.</p>`
      : ''
  }

  <dl class="facts">
${facts
  .map(
    ({ label, value, text, live }) =>
      `    <div class="fact"><dt>${escapeHtml(label)}</dt><dd${
        live ? ` data-live="${live}"` : ''
      }${text ? ' style="font-size:15px"' : ''}>${escapeHtml(value)}</dd></div>`,
  )
  .join('\n')}
  </dl>
  </section>

  <h2>Everyone in the huddle</h2>
  ${
    participants.length
      ? `<div class="table-wrap"><table>
<thead><tr><th class="rank">#</th><th>Person</th><th class="num">In the call</th><th class="num">Points</th></tr></thead>
<tbody>
${rows}
</tbody>
</table></div>`
      : '<div class="empty">Nobody was recorded in this huddle.</div>'
  }
  ${renderHuddleFmSection(huddlefm)}

  <p class="foot">This page is only visible to Asteria's owner and to people who were in this huddle. It is not
  listed anywhere. Huddle data is Asteria's own; where a channel is private, the numbers here are only ever shown
  here.<br>${CREDIT_LINE}</p>
</main>
${
  isLive
    ? `<script>
// Keeps a running huddle current without a reload. Same origin, no third party.
(async () => {
  const id = ${JSON.stringify(huddle.call_id)};
  while (document.visibilityState === 'visible') {
    try {
      const response = await fetch('/api/huddle/' + encodeURIComponent(id) + '/live', { headers: { accept: 'application/json' } });
      if (response.status === 401 || response.status === 403 || response.status === 404) return;
      if (!response.ok) break;
      const data = await response.json();
      if (!data.isLive) { location.reload(); return; }
      // Show the movement rather than only using the poll to notice the end.
      // A number that silently stays at its first value is worse than no
      // live view, because it looks like a huddle nobody is in.
      for (const [key, value] of [['participants', data.participants], ['points', data.totalPoints]]) {
        const node = document.querySelector('[data-live="' + key + '"]');
        if (node && Number.isFinite(value) && node.textContent !== String(value)) {
          node.textContent = String(value);
        }
      }
    } catch { break; }
    await new Promise((r) => setTimeout(r, 5000));
  }
})();
</script>`
    : ''
}
</body>
</html>`;
}
