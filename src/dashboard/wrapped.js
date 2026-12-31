/**
 * Asteria Wrapped: the story page.
 *
 * A single server-rendered document with no build step, because the rest of the
 * dashboard works that way and a second toolchain for one page would be a
 * liability. Every slide is real HTML in the response, so the page is readable
 * with JavaScript off and can be inspected without executing anything; the
 * script only moves between slides, draws the share card and plays the music.
 *
 * The look is a risograph print on dark paper: two ink plates (mauve and peach)
 * deliberately out of register, a third pink for highlights, cream text and a
 * grain overlay. Fonts are Archivo, bundled as a variable woff2, because the
 * system stack cannot do the condensed display weights this page leans on.
 */

import { ORBIT_FAVICON, ORBIT_MARK_SVG, THEME_TOKENS } from './theme.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Safe to drop inside a <script type="application/json"> block. */
function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shortDate(epochSeconds, zone) {
  const date = new Date((Number(epochSeconds) || 0) * 1000);
  if (!Number.isFinite(date.getTime())) {
    return '';
  }
  // Intl rather than the server's zone libraries: this is a label, and the
  // report already decided which zone it wants.
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: zone }).format(date);
  } catch {
    return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
  }
}

function weekdayName(index, names) {
  return names[index] || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][index] || '';
}

/** "10 Mar" from an ISO date, for streak ranges. */
function shortIsoDate(iso) {
  const parts = String(iso || '').split('-');
  const day = Number(parts[2]);
  const month = Number(parts[1]);
  if (!day || !month || month > 12) {
    return '';
  }
  return `${day} ${MONTHS[month - 1]}`;
}

/** A label for prose: "27h 40m", "8m", "45s". */
function plainDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total < 60) {
    return `${total}s`;
  }
  let hours = Math.floor(total / 3600);
  let minutes = Math.round((total % 3600) / 60);
  if (minutes === 60) {
    hours += 1;
    minutes = 0;
  }
  if (hours === 0) {
    return `${Math.max(1, minutes)}m`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

/**
 * The display-size form: whole hours once past the hour, so the digit count
 * stays small enough to set huge. The exact minutes go in the sentence
 * underneath, which is where they read better anyway.
 */
function splitDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total < 60) {
    return { value: String(total), unit: 'seconds' };
  }
  if (total < 3600) {
    return { value: String(Math.max(1, Math.round(total / 60))), unit: 'minutes' };
  }
  const hours = Math.floor(total / 3600);
  return { value: String(hours), unit: hours === 1 ? 'hour' : 'hours' };
}

/**
 * A big number that cannot overflow the frame.
 *
 * The type is set from the digit count rather than by measuring: 43cqw is right
 * for two characters and far too wide for five, and a story slide that clips
 * its own headline is the one thing the eye goes straight to.
 */
function bigRow(value, unit, index = 1) {
  const text = String(value);
  return `<div class="big-row anim" style="--i:${index}"><span class="big" style="--n:${text.length}">${escapeHtml(text)}</span><span class="unit">${escapeHtml(unit)}</span></div>`;
}

function numberLabel(value) {
  return new Intl.NumberFormat('en-GB').format(Math.max(0, Math.round(Number(value) || 0)));
}

function channelLabel(name) {
  const text = String(name || '').trim();
  if (!text) {
    return 'a channel';
  }
  return text.startsWith('#') ? text : `#${text}`;
}

function avatarMarkup(person, size = 'md') {
  const label = escapeHtml(person?.initial || '?');
  if (person?.avatarUrl) {
    return `<span class="duo ${size}"><img src="${escapeHtml(person.avatarUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('fallback');this.remove()"></span>`;
  }
  return `<span class="duo ${size} fallback"><b>${label}</b></span>`;
}

/** A compact "27h" / "45m" for cards and tiles. */
function compactDuration(seconds) {
  const total = Math.max(0, Number(seconds) || 0);
  return total >= 3600 ? `${Math.floor(total / 3600)}h` : `${Math.max(1, Math.round(total / 60))}m`;
}

/** The share card's payload, kept to plain strings and numbers. */
/**
 * The averages slide used to read its own four numbers back as a sentence. This
 * says the thing the numbers alone do not: whether the hours were sane.
 */
function averageSentence(report) {
  const late =
    report.lateNight > 0 ? `${numberLabel(report.lateNight)} late night${report.lateNight === 1 ? '' : 's'}` : '';
  const early =
    report.earlyBird > 0 ? `${numberLabel(report.earlyBird)} early start${report.earlyBird === 1 ? '' : 's'}` : '';
  const total = numberLabel(report.totals.huddles);
  const bits = [late, early].filter(Boolean);
  if (bits.length === 2) return `Of ${total} huddles, ${bits.join(' and ')}. Not that anybody is judging.`;
  if (bits.length === 1) return `Of ${total} huddles, ${bits[0]}. The rest kept ordinary hours.`;
  return `Of ${total} huddles, none before 9am and none after 10pm. Sensible lot.`;
}

function buildCardModel({ report, viewer }) {
  const buddy = report.buddies[0] || null;
  return {
    name: viewer.name || 'Asteria member',
    year: report.year,
    kicker: 'Asteria Wrapped',
    stats: [
      { label: 'Huddles', value: numberLabel(report.totals.huddles) },
      { label: 'Time in them', value: compactDuration(report.totals.seconds) },
      { label: 'People', value: numberLabel(report.totals.people) },
      { label: 'Rooms', value: numberLabel(report.totals.channels) },
      { label: 'Points', value: numberLabel(report.points.total) },
      {
        label: 'Rank',
        value: report.rank ? `#${numberLabel(report.rank.rank)}` : 'hidden',
      },
    ],
    buddy: buddy ? `Most huddles with ${buddy.name}` : '',
    footer: 'asteria.navaratne.uk/wrapped',
  };
}

function renderSlides({ report, viewer }) {
  const slides = [];
  const duration = splitDuration(report.totals.seconds);
  const firstName = String(viewer.name || '').split(/\s+/)[0] || 'you';

  if (report.empty) {
    slides.push({
      id: 'empty',
      ms: 12000,
      html: `
  <p class="kicker anim" style="--i:0">Asteria Wrapped ${escapeHtml(report.year)}</p>
  <h1 class="headline anim" style="--i:1">Nothing to<br>wrap. Yet.</h1>
  <p class="lede anim" style="--i:2">Asteria has no finished huddle with you in it for ${escapeHtml(String(report.year))}. Join one and this page fills itself in.</p>
  <div class="spacer"></div>
  <div class="cta-row anim" style="--i:3">
    <a class="cta primary" href="/dashboard">Back to Asteria</a>
  </div>
  <p class="fine anim" style="--i:4">Huddles count once they end and Asteria knows which channel they were in.</p>`,
    });
    return slides;
  }

  // 1. Cover
  slides.push({
    id: 'cover',
    ms: 6500,
    html: `
  <div class="rings" aria-hidden="true"></div>
  <p class="kicker anim" style="--i:0">Asteria Wrapped</p>
  <h1 class="cover-name anim" style="--i:1;--n:${String(viewer.name || 'You').length}">${escapeHtml(viewer.name || 'You')}</h1>
  <p class="cover-sub anim" style="--i:2">${escapeHtml(String(report.year))} · your year in huddles</p>
  <div class="spacer"></div>
  <button class="start anim" type="button" data-act="start" style="--i:3">
    <span class="play" aria-hidden="true"></span>
    <span>Tap to start</span>
  </button>
  <p class="fine anim" style="--i:4">Sound on. M mutes it, space pauses.</p>`,
  });

  // 2. Time in huddles
  const hours = report.totals.seconds / 3600;
  const dotCount = Math.min(60, Math.max(1, Math.ceil(hours)));
  const dots = Array.from({ length: dotCount }, (_, index) => {
    const filled = Math.min(1, Math.max(0, hours - index));
    if (filled >= 0.999) {
      return '<i class="dot"></i>';
    }
    if (filled <= 0.02) {
      return '<i class="dot empty"></i>';
    }
    return `<i class="dot partial" style="--p:${Math.round(filled * 100)}%"></i>`;
  }).join('');
  slides.push({
    id: 'time',
    ms: 9000,
    html: `
  <p class="kicker anim" style="--i:0">Time in huddles</p>
  ${bigRow(duration.value, duration.unit)}
  <div class="dots" aria-hidden="true">${dots}</div>
  <p class="lede anim" style="--i:2">${escapeHtml(plainDuration(report.totals.seconds))} of your ${escapeHtml(String(report.year))}, one dot an hour. From your first huddle to your last.</p>
  <div class="spacer"></div>
  <div class="fact-row anim" style="--i:3">
    <div class="fact"><span class="fk">First huddle</span><span class="fv">${escapeHtml(shortDate(report.firstHuddle?.at, report.timezone))}</span></div>
    <div class="fact"><span class="fk">Last huddle</span><span class="fv">${escapeHtml(shortDate(report.lastHuddle?.at, report.timezone))}</span></div>
  </div>
  <p class="fine anim" style="--i:4">Only the time Asteria can prove you were in the room.</p>`,
  });

  // 3. Huddles attended
  slides.push({
    id: 'huddles',
    ms: 7500,
    html: `
  <p class="kicker anim" style="--i:0">Huddles you were in</p>
  ${bigRow(numberLabel(report.totals.huddles), 'huddles')}
  <p class="lede anim" style="--i:2">Across ${escapeHtml(numberLabel(report.totals.channels))} ${report.totals.channels === 1 ? 'channel' : 'channels'}, from your first on ${escapeHtml(shortDate(report.firstHuddle?.at, report.timezone))} to your last on ${escapeHtml(shortDate(report.lastHuddle?.at, report.timezone))}.</p>
  <div class="spacer"></div>
  <div class="rows anim" style="--i:3">
    <div class="row"><span class="rk">First</span><span class="rn">${escapeHtml(channelLabel(report.firstHuddle?.channelName))}</span><span class="rm">${escapeHtml(shortDate(report.firstHuddle?.at, report.timezone))}</span></div>
    <div class="row"><span class="rk">Last</span><span class="rn">${escapeHtml(channelLabel(report.lastHuddle?.channelName))}</span><span class="rm">${escapeHtml(shortDate(report.lastHuddle?.at, report.timezone))}</span></div>
  </div>`,
  });

  // HuddleFM: songs you added through the music bot.
  if (report.huddlefm?.requestedSongs > 0) {
    const fm = report.huddlefm;
    slides.push({
      id: 'huddlefm',
      ms: 9000,
      html: `
  <p class="kicker anim" style="--i:0">HuddleFM</p>
  ${bigRow(numberLabel(fm.requestedSongs), fm.requestedSongs === 1 ? 'song added' : 'songs added')}
  <p class="lede anim" style="--i:2">You added ${escapeHtml(numberLabel(fm.requestedSongs))} ${fm.requestedSongs === 1 ? 'song' : 'songs'} across ${escapeHtml(numberLabel(fm.huddles))} ${fm.huddles === 1 ? 'huddle' : 'huddles'}, with ${escapeHtml(numberLabel(fm.uniqueArtists))} different ${fm.uniqueArtists === 1 ? 'artist' : 'artists'}.</p>
  <div class="spacer"></div>
  <div class="fact-row anim" style="--i:3">
    <div class="fact"><span class="fk">Top artist you added</span><span class="fv">${escapeHtml(fm.topArtist?.name || 'unknown')}</span></div>
    <div class="fact"><span class="fk">Most played pick</span><span class="fv">${escapeHtml(fm.topSong?.title || 'unknown')}</span></div>
  </div>
  <p class="fine anim" style="--i:4">From HuddleFM's session recaps in your huddles.</p>`,
    });
  }

  // 4. Huddles started
  if (report.totals.started > 0) {
    const startedRows = report.started
      .map(
        (entry) => `<div class="row">
      <span class="rn">${escapeHtml(channelLabel(entry.channelName))}</span>
      <span class="rm">${escapeHtml(shortDate(entry.at, report.timezone))}${entry.people ? ` · ${entry.people} ${entry.people === 1 ? 'person' : 'people'}` : ''}</span>
    </div>`,
      )
      .join('');
    const sameStarts =
      report.sameStarts?.name && report.sameStarts.count >= 2
        ? `<p class="fine anim" style="--i:4">Most often joined by ${escapeHtml(report.sameStarts.name)}, ${escapeHtml(numberLabel(report.sameStarts.count))} of them.</p>`
        : '';
    slides.push({
      id: 'started',
      ms: 8000,
      html: `
  <p class="kicker anim" style="--i:0">You opened the call</p>
  ${bigRow(numberLabel(report.totals.started), `${report.totals.started === 1 ? 'huddle' : 'huddles'} started`)}
  <p class="lede anim" style="--i:2">Not just turning up. ${report.totals.started === 1 ? 'One huddle began' : `${numberLabel(report.totals.started)} huddles began`} because you started them.</p>
  <div class="spacer"></div>
  <div class="rows anim" style="--i:3">${startedRows}</div>${sameStarts}`,
    });
  }

  // 5. Clock
  const maxHour = Math.max(1, ...report.clock.hours);
  const hourBars = report.clock.hours
    .map((seconds, hour) => {
      const height = Math.max(0, Math.round((seconds / maxHour) * 100));
      return `<span class="bar-col${hour === report.clock.peakHour ? ' peak' : ''}" title="${String(hour).padStart(2, '0')}:00"><i style="height:${height}%"></i></span>`;
    })
    .join('');
  slides.push({
    id: 'clock',
    ms: 9000,
    html: `
  <p class="kicker anim" style="--i:0">Your clock</p>
  <h1 class="headline tight anim" style="--i:1">Peak hour<br><span class="plate">${String(report.clock.peakHour).padStart(2, '0')}:00</span></h1>
  <div class="clockbars anim" style="--i:2">
    <div class="bars">${hourBars}</div>
    <div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
  </div>
  <p class="lede anim" style="--i:3">You were in huddles at ${escapeHtml(numberLabel(report.clock.activeHours))} different hours of the day.${report.lateNight > 0 ? ` ${escapeHtml(numberLabel(report.lateNight))} of them started after 22:00.` : ''} Times are ${escapeHtml(report.timezone.replace('_', ' '))}.</p>`,
  });

  // 6. Week
  const maxDay = Math.max(1, ...report.clock.weekdays);
  const shared = report.clock.weekdays.reduce((sum, value) => sum + value, 0) || 1;
  const peakShare = Math.round((report.clock.weekdays[report.clock.peakWeekday] / shared) * 100);
  const weekBars = report.clock.weekdays
    .map((seconds, index) => {
      const height = Math.max(2, Math.round((seconds / maxDay) * 100));
      return `<span class="bar-col wide${index === report.clock.peakWeekday ? ' peak' : ''}"><i style="height:${height}%"></i><b>${escapeHtml(weekdayName(index, report.weekdayNames).slice(0, 1))}</b></span>`;
    })
    .join('');
  slides.push({
    id: 'week',
    ms: 8500,
    html: `
  <p class="kicker anim" style="--i:0">Your week</p>
  <h1 class="headline tight anim" style="--i:1"><span class="plate">${escapeHtml(weekdayName(report.clock.peakWeekday, report.weekdayNames))}s</span><br>were yours.</h1>
  <div class="weekbars anim" style="--i:2"><div class="bars">${weekBars}</div></div>
  <p class="lede anim" style="--i:3">${peakShare}% of your huddle time landed on a ${escapeHtml(weekdayName(report.clock.peakWeekday, report.weekdayNames))}.${
    report.clock.busiestDay
      ? ` Busiest single day: <b>${escapeHtml(report.clock.busiestDay.label)}</b>, ${escapeHtml(plainDuration(report.clock.busiestDay.seconds))}.`
      : ''
  }</p>`,
  });

  // 7. Months
  const monthSeconds = report.months?.seconds || new Array(12).fill(0);
  const activeMonths = report.months?.active || 0;
  if (activeMonths > 0) {
    const maxMonth = Math.max(1, ...monthSeconds);
    const monthBars = monthSeconds
      .map((seconds, index) => {
        const height = seconds > 0 ? Math.max(5, Math.round((seconds / maxMonth) * 100)) : 2;
        const name = report.months.names[index] || MONTHS[index];
        return `<span class="bar-col${index === report.months.peakMonth ? ' peak' : ''}" title="${escapeHtml(name)}"><i style="height:${height}%"></i><b>${escapeHtml(MONTHS[index].slice(0, 1))}</b></span>`;
      })
      .join('');
    slides.push({
      id: 'months',
      ms: 9000,
      html: `
  <p class="kicker anim" style="--i:0">Across the year</p>
  <h1 class="headline tight anim" style="--i:1"><span class="plate">${escapeHtml(report.months.peakMonthName)}</span><br>was your month.</h1>
  <div class="yearbars anim" style="--i:2"><div class="bars">${monthBars}</div></div>
  <p class="lede anim" style="--i:3">${activeMonths === 1 ? '1 of 12 months had a huddle in it.' : `${escapeHtml(numberLabel(activeMonths))} of 12 months had a huddle in them.`} ${escapeHtml(report.months.peakMonthName)} alone held ${escapeHtml(plainDuration(monthSeconds[report.months.peakMonth]))}.</p>`,
    });
  }

  // 8. Streak
  const streak = report.clock.streak;
  if (streak.length >= 2) {
    slides.push({
      id: 'streak',
      ms: 8500,
      html: `
  <p class="kicker anim" style="--i:0">You kept turning up</p>
  ${bigRow(numberLabel(streak.length), 'days in a row')}
  <p class="lede anim" style="--i:2">From ${escapeHtml(shortIsoDate(streak.from))} to ${escapeHtml(shortIsoDate(streak.to))}, there was a huddle every single day. That is your longest run without a gap.</p>
  <div class="spacer"></div>
  <div class="fact-row anim" style="--i:3">
    <div class="fact"><span class="fk">Average huddle</span><span class="fv">${escapeHtml(plainDuration(report.average.seconds))}</span></div>
    <div class="fact"><span class="fk">Late nights</span><span class="fv">${escapeHtml(numberLabel(report.lateNight))}</span></div>
  </div>`,
    });
  }

  // 9. Averages
  const averageValue = compactDuration(report.average.seconds);
  slides.push({
    id: 'averages',
    ms: 9500,
    html: `
  <p class="kicker anim" style="--i:0">The averages</p>
  <h1 class="headline tight anim" style="--i:1">A typical<br><span class="plate">huddle.</span></h1>
  <div class="stats anim" style="--i:2">
    <div class="stat"><span class="sv">${escapeHtml(averageValue)}</span><span class="sl">Average huddle</span></div>
    <div class="stat"><span class="sv">${escapeHtml(numberLabel(report.average.people))}</span><span class="sl">People per room</span></div>
  </div>
  <div class="spacer"></div>
  <p class="lede anim" style="--i:3">${escapeHtml(averageSentence(report))}</p>
  ${report.points.messageAwards ? `<p class="fine anim" style="--i:4">${escapeHtml(numberLabel(report.points.messageAwards))} best-message awards.</p>` : ''}`,
  });

  // 10. Longest
  if (report.longest) {
    const longest = splitDuration(report.longest.seconds);
    slides.push({
      id: 'longest',
      ms: 8000,
      html: `
  <p class="kicker anim" style="--i:0">The long haul</p>
  ${bigRow(longest.value, longest.unit)}
  <p class="lede anim" style="--i:2">Your longest single huddle, in ${escapeHtml(channelLabel(report.longest.channelName))}. ${escapeHtml(shortDate(report.longest.at, report.timezone))}, with ${escapeHtml(numberLabel(report.longest.people))} ${report.longest.people === 1 ? 'person' : 'people'} in the room.</p>
  <div class="spacer"></div>
  <p class="fine anim" style="--i:3">Not the longest call in the channel. The longest one you were actually in.</p>`,
    });
  }

  // 11. People
  if (report.buddies.length > 0) {
    const top = report.buddies[0];
    const rest = report.buddies.slice(1, 5);
    slides.push({
      id: 'people',
      ms: 9000,
      html: `
  <p class="kicker anim" style="--i:0">Your people</p>
  <div class="buddy-top anim" style="--i:1">
    ${avatarMarkup(top, 'xl')}
    <div class="buddy-copy">
      <span class="buddy-name">${escapeHtml(top.name)}</span>
      <span class="buddy-meta">${escapeHtml(numberLabel(top.huddles))} huddles together${top.seconds >= 60 ? ` · ${escapeHtml(plainDuration(top.seconds))}` : ''}</span>
    </div>
  </div>
  <div class="rows people anim" style="--i:2">
    ${rest
      .map(
        (person) => `<div class="row person">
      ${avatarMarkup(person, 'sm')}
      <span class="rn">${escapeHtml(person.name)}</span>
      <span class="rm">${escapeHtml(numberLabel(person.huddles))} together</span>
    </div>`,
      )
      .join('')}
  </div>
  <div class="spacer"></div>
  <p class="lede anim" style="--i:3">${escapeHtml(numberLabel(report.totals.people))} ${report.totals.people === 1 ? 'person shared' : 'people shared'} a huddle with you this year.</p>`,
    });
  }

  // 12. Channels
  const maxChannel = Math.max(1, ...report.channels.map((channel) => channel.huddles));
  const channelSeconds = report.totals.seconds || 1;
  slides.push({
    id: 'channels',
    ms: 8500,
    html: `
  <p class="kicker anim" style="--i:0">Your rooms</p>
  <h1 class="headline tight anim" style="--i:1">${escapeHtml(channelLabel(report.channels[0]?.name))}</h1>
  <p class="lede anim" style="--i:2">${escapeHtml(numberLabel(report.channels[0]?.huddles || 0))} huddles, ${escapeHtml(plainDuration(report.channels[0]?.seconds || 0))} of your time, ${Math.round(((report.channels[0]?.seconds || 0) / channelSeconds) * 100)}% of the year. Your home base.</p>
  <div class="spacer"></div>
  <div class="channel-list anim" style="--i:3">
    ${report.channels
      // The channel above is already the headline, so it is not listed twice.
      .slice(1)
      .map(
        (channel) => `<div class="channel-row">
      <div class="channel-head"><span class="cn">${escapeHtml(channelLabel(channel.name))}</span><span class="cm">${escapeHtml(numberLabel(channel.huddles))} · ${Math.round((channel.seconds / channelSeconds) * 100)}%</span></div>
      <div class="meter"><i style="width:${Math.max(3, Math.round((channel.huddles / maxChannel) * 100))}%"></i></div>
    </div>`,
      )
      .join('')}
  </div>`,
  });

  // 13. Points
  const breakdown = report.points.breakdown.slice(0, 4);
  const breakdownTotal = breakdown.reduce((sum, group) => sum + Math.max(0, group.points), 0) || 1;
  slides.push({
    id: 'points',
    ms: 9000,
    html: `
  <p class="kicker anim" style="--i:0">Points</p>
  ${bigRow(numberLabel(report.points.total), 'points')}
  ${
    report.rank
      ? `<p class="lede anim" style="--i:2">That put you <b>#${escapeHtml(numberLabel(report.rank.rank))}</b> of ${escapeHtml(numberLabel(report.rank.ranked))} on the leaderboard.</p>`
      : '<p class="lede anim" style="--i:2">You keep your leaderboard position private, so no rank here. The points are still yours.</p>'
  }
  <div class="spacer"></div>
  <div class="stack anim" style="--i:3" aria-hidden="true">
    ${breakdown
      .map(
        (group, index) =>
          `<i class="p${index}" style="width:${Math.max(2, Math.round((group.points / breakdownTotal) * 100))}%"></i>`,
      )
      .join('')}
  </div>
  <div class="legend anim" style="--i:4">
    ${breakdown
      .map(
        (group, index) =>
          `<div class="leg"><i class="p${index}"></i><span class="ln">${escapeHtml(group.label)}</span><span class="lv">${escapeHtml(numberLabel(group.points))}</span></div>`,
      )
      .join('')}
  </div>`,
  });

  // 14. Share
  const cards = [
    report.totals.huddles && { label: 'Huddles', value: numberLabel(report.totals.huddles) },
    { label: 'Time', value: compactDuration(report.totals.seconds) },
    report.totals.people && { label: 'People', value: numberLabel(report.totals.people) },
    report.totals.started && { label: 'Started', value: numberLabel(report.totals.started) },
    report.huddlefm?.requestedSongs && {
      label: 'Songs added',
      value: numberLabel(report.huddlefm.requestedSongs),
    },
    report.average.seconds && { label: 'Average', value: compactDuration(report.average.seconds) },
    report.clock.streak.length >= 2 && { label: 'Streak', value: `${report.clock.streak.length}d` },
  ].filter(Boolean);
  slides.push({
    id: 'share',
    ms: 16000,
    html: `
  <p class="kicker anim" style="--i:0">That was your year</p>
  <h1 class="headline tight anim" style="--i:1">${escapeHtml(firstName)}<br><span class="plate">wrapped.</span></h1>
  <div class="stats anim" style="--i:2">
    ${cards
      .map(
        (card) =>
          `<div class="stat"><span class="sv">${escapeHtml(card.value)}</span><span class="sl">${escapeHtml(card.label)}</span></div>`,
      )
      .join('')}
  </div>
  <div class="spacer"></div>
  <div class="cta-row anim" style="--i:3">
    <button class="cta primary" type="button" data-act="save">Save image</button>
    <button class="cta" type="button" data-act="copy">Copy link</button>
  </div>
  <button class="replay anim" type="button" data-act="replay" style="--i:4">Start over</button>
  <p class="fine credit anim" style="--i:5">Music: Sumner, Good Light.</p>`,
  });

  return slides;
}

const STYLES = `
${THEME_TOKENS}
@font-face{
  font-family:Archivo;
  src:url('/assets/archivo.woff2') format('woff2');
  font-weight:100 900;
  font-stretch:62% 125%;
  font-style:normal;
  font-display:swap;
}
:root{
  --paper:#101017;--paper-2:#16161f;
  --ink:#f4efe9;--ink-dim:rgba(244,239,233,.7);--ink-faint:rgba(244,239,233,.56);
  --plate-1:#cba6f7;--plate-2:#fab387;--plate-3:#f5c2e7;
  --line:rgba(244,239,233,.24);--line-strong:rgba(244,239,233,.34);
  --font:Archivo,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
}
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--font);
  -webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow:hidden}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
a{color:inherit;text-decoration:none}
:focus-visible{outline:2px solid var(--plate-3);outline-offset:3px;border-radius:4px}

/* ---------- stage ---------- */
.stage{min-height:100dvh;display:grid;place-items:center;gap:26px;padding:24px;
  background:
    radial-gradient(60vw 60vw at 18% 8%,rgba(203,166,247,.10),transparent 60%),
    radial-gradient(50vw 50vw at 86% 92%,rgba(250,179,135,.08),transparent 60%),
    var(--paper);}
/* The frame is always 9:16. It used to fill the viewport on narrow windows,
   which stretched it wide and pushed the bottom of every slide out of view. */
.frame{position:relative;width:min(430px,100%,calc((100dvh - 48px) * 9 / 16));aspect-ratio:9/16;
  container-type:size;overflow:hidden;border-radius:24px;isolation:isolate;
  background:
    radial-gradient(90% 60% at 50% -10%,rgba(203,166,247,.12),transparent 60%),
    radial-gradient(70% 50% at 80% 100%,rgba(250,179,135,.07),transparent 60%),
    var(--paper);
  box-shadow:0 30px 70px -45px rgba(0,0,0,.9),0 0 0 1px rgba(244,239,233,.07);}
.grain{position:absolute;inset:-10%;z-index:4;pointer-events:none;opacity:.14;mix-blend-mode:soft-light;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='.7'/%3E%3C/svg%3E");}
.vignette{position:absolute;inset:0;z-index:3;pointer-events:none;
  background:radial-gradient(130% 100% at 50% 40%,transparent 58%,rgba(0,0,0,.28) 100%)}

/* ---------- chrome ---------- */
.chrome{position:absolute;inset:0 0 auto;z-index:6;padding:4.4cqw 5cqw 0;pointer-events:none}
.chrome .tools,.chrome .mark,.chrome .y{pointer-events:auto}
.prog{display:flex;gap:1.1cqw}
.prog span{flex:1;height:.85cqw;border-radius:99px;background:rgba(244,239,233,.26);overflow:hidden}
.prog span b{display:block;height:100%;width:0;background:var(--ink);border-radius:99px}
.prog span.done b{width:100%}
.bar{display:flex;align-items:center;gap:2.4cqw;margin-top:2.6cqw;font-size:2.7cqw;font-weight:700;
  letter-spacing:.18em;text-transform:uppercase;color:var(--ink-dim)}
.bar .mark{display:grid;place-items:center;width:6.2cqw;height:6.2cqw;border-radius:1.6cqw;color:var(--plate-1);
  box-shadow:inset 0 0 0 1px var(--line);background:rgba(244,239,233,.03)}
.bar .mark svg{width:3.8cqw;height:3.8cqw}
.bar .y{color:var(--ink);letter-spacing:.14em}
.bar .tools{margin-left:auto;display:flex;gap:1.6cqw}
.icon{width:7.4cqw;height:7.4cqw;border-radius:50%;display:grid;place-items:center;
  box-shadow:inset 0 0 0 1px var(--line);color:var(--ink-dim);background:rgba(16,16,23,.68);
  transition:color .2s,background .2s}
.icon:hover{color:var(--ink);background:rgba(244,239,233,.06)}
.icon svg{width:3.4cqw;height:3.4cqw;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.icon .off{display:none}
.icon[aria-pressed="true"] .on{display:none}
.icon[aria-pressed="true"] .off{display:block}

/* ---------- slides ---------- */
.slide{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;overflow:hidden;
  padding:16.5cqw 7.4cqw 8cqw;opacity:0;visibility:hidden;isolation:isolate;
  transition:opacity .45s ease,transform .45s ease;transform:scale(.995)}
.slide::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:
    radial-gradient(72% 52% at 84% -8%,rgba(var(--accent,203,166,247),.18),transparent 66%),
    radial-gradient(60% 45% at 8% 106%,rgba(var(--accent,203,166,247),.08),transparent 72%)}
.slide[data-id="huddles"],.slide[data-id="week"],.slide[data-id="longest"],.slide[data-id="share"]{--accent:250,179,135}
.slide[data-id="started"],.slide[data-id="people"],.slide[data-id="averages"]{--accent:245,194,231}
.slide[data-id="months"],.slide[data-id="huddlefm"]{--accent:166,227,161}
.slide[data-id="streak"],.slide[data-id="points"]{--accent:249,226,175}
.slide.on{opacity:1;visibility:visible;transform:none;z-index:3}
.slide.out{transform:scale(1.006)}
.spacer{flex:1;min-height:2cqw}
.anim{opacity:1}
.slide.on .anim{animation:rise .7s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--i,0) * 80ms)}
@keyframes rise{from{opacity:0;transform:translateY(2.6cqw)}to{opacity:1;transform:none}}

.kicker{margin:0 0 1.8cqw;font-size:2.7cqw;font-weight:800;letter-spacing:.24em;text-transform:uppercase;color:var(--plate-1)}
.plate{color:var(--plate-2)}
.cover-name{margin:0;font-weight:900;font-stretch:78%;font-size:clamp(9cqw,calc(160cqw / var(--n,6)),26cqw);line-height:.84;letter-spacing:-.045em;
  text-wrap:balance;color:var(--ink);text-shadow:.45cqw .45cqw 0 rgba(250,179,135,.55)}
.cover-sub{margin:3cqw 0 0;font-size:4.1cqw;font-weight:600;color:var(--ink-dim);letter-spacing:-.01em}
.rings{position:absolute;inset:-10% -30% auto;height:78cqw;z-index:-1;opacity:.7;transform:rotate(-14deg) scaleY(.62);
  background:
    radial-gradient(circle at 50% 50%,transparent 44.4%,rgba(203,166,247,.6) 44.8%,transparent 45.3%),
    radial-gradient(circle at 50% 50%,transparent 57.4%,rgba(250,179,135,.45) 57.8%,transparent 58.3%),
    radial-gradient(circle at 50% 50%,transparent 71.4%,rgba(245,194,231,.28) 71.8%,transparent 72.3%);
  animation:spin 40s linear infinite}
@keyframes spin{to{transform:rotate(346deg) scaleY(.62)}}

.headline{margin:0;font-weight:900;font-stretch:72%;font-size:14.6cqw;line-height:.92;letter-spacing:-.035em;text-wrap:balance}
.headline.tight{font-size:15.4cqw;margin-bottom:4cqw}
.lede{margin:3cqw 0 0;font-size:3.9cqw;line-height:1.42;color:var(--ink-dim);max-width:34ch}
.lede b{color:var(--ink);font-weight:800}
.fine{margin:2.4cqw 0 0;font-size:2.7cqw;line-height:1.35;color:var(--ink-faint)}

.big-row{display:flex;align-items:flex-end;gap:2.4cqw;flex-wrap:wrap}
.big{font-weight:900;font-stretch:62%;font-size:min(42cqw,calc(120cqw / var(--n,2)));line-height:.78;letter-spacing:-.05em;
  color:var(--plate-1);text-shadow:.45cqw .45cqw 0 rgba(250,179,135,.52)}
.unit{font-size:7.4cqw;font-weight:800;font-stretch:80%;line-height:1;color:var(--ink);margin-bottom:1.4cqw}

.dots{display:grid;grid-template-columns:repeat(10,1fr);gap:2.1cqw;margin:6.5cqw 0 0;width:78%}
.dot{aspect-ratio:1;border-radius:50%;background:var(--plate-1);opacity:.9}
.dot.empty{background:rgba(244,239,233,.22)}
.dot.partial{background:conic-gradient(var(--plate-1) var(--p),rgba(244,239,233,.22) 0)}

.fact-row{display:flex;gap:4cqw;border-top:1px solid var(--line);padding-top:3cqw}
.fact{display:flex;flex-direction:column;gap:.6cqw}
.fk{font-size:2.5cqw;letter-spacing:.16em;text-transform:uppercase;color:var(--ink-faint)}
.fv{font-size:4.2cqw;font-weight:800;letter-spacing:-.01em}

.rows{display:flex;flex-direction:column}
.row{display:flex;align-items:baseline;gap:2.4cqw;padding:2.6cqw 0;border-top:1px solid var(--line)}
.row:last-child{border-bottom:1px solid var(--line)}
.rk{font-size:2.4cqw;letter-spacing:.16em;text-transform:uppercase;color:var(--ink-faint);width:9cqw;flex:none}
.rn{font-size:4.1cqw;font-weight:750;letter-spacing:-.01em;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rm{margin-left:auto;font-size:3cqw;color:var(--ink-dim);white-space:nowrap}

/* clock + week charts */
.bars{display:grid;grid-auto-flow:column;gap:1.05cqw;align-items:end;height:30cqw}
.bars .bar-col{display:flex;flex-direction:column;justify-content:flex-end;height:100%;gap:1.2cqw;min-width:0}
.bars .bar-col i{display:block;min-height:.9cqw;background:rgba(244,239,233,.32);border-radius:.4cqw}
.bars .bar-col.peak i{background:var(--plate-2);box-shadow:0 0 .8cqw rgba(250,179,135,.35)}
.bars .bar-col b{font-size:2.6cqw;font-weight:700;color:var(--ink-faint);text-align:center;letter-spacing:.06em}
.bars .bar-col.peak b{color:var(--plate-2)}
.axis{display:flex;justify-content:space-between;margin-top:1.6cqw;font-size:2.4cqw;color:var(--ink-faint);
  letter-spacing:.08em}
.clockbars{margin-top:2cqw}
.weekbars{margin-top:3cqw}
.weekbars .bars{height:34cqw;gap:2.4cqw}
.yearbars{margin-top:3cqw}
.yearbars .bars{height:34cqw;gap:1.1cqw}
.yearbars .bar-col b{font-size:2.2cqw}
.yearbars .bar-col.peak i{background:linear-gradient(180deg,var(--plate-2),rgba(250,179,135,.55))}

/* people */
.buddy-top{display:flex;align-items:center;gap:4cqw;padding:3cqw 0 4cqw;border-bottom:1px solid var(--line)}
.buddy-copy{display:flex;flex-direction:column;gap:1cqw;min-width:0}
.buddy-name{font-size:7.4cqw;font-weight:850;font-stretch:82%;letter-spacing:-.03em;line-height:1}
.buddy-meta{font-size:3cqw;color:var(--ink-dim)}
.people{margin-top:1cqw}
.row.person{align-items:center;padding:2.2cqw 0}
.row.person .rn{font-size:3.7cqw;font-weight:700}
.row.person .rm{font-size:2.8cqw}

.duo{position:relative;display:grid;place-items:center;border-radius:50%;overflow:hidden;flex:none;
  background:var(--paper-2);box-shadow:inset 0 0 0 1px rgba(244,239,233,.2)}
.duo img{width:100%;height:100%;object-fit:cover;display:block;filter:grayscale(1) contrast(1.18) brightness(.92)}
.duo::after{content:"";position:absolute;inset:0;background:linear-gradient(150deg,var(--plate-1),var(--plate-2));
  mix-blend-mode:color;opacity:.85;pointer-events:none}
.duo.fallback{background-color:var(--plate-1);background-image:linear-gradient(150deg,var(--plate-1),var(--plate-3))}
.duo.fallback::after{display:none}
.duo.fallback b{color:#1a1a24;font-weight:900;font-stretch:70%}
.duo.sm{width:8cqw;height:8cqw;font-size:3.4cqw}
.duo.md{width:14cqw;height:14cqw;font-size:5.4cqw}
.duo.xl{width:24cqw;height:24cqw;font-size:9cqw}

/* channels */
.channel-list{display:flex;flex-direction:column;gap:3.2cqw}
.channel-row{display:flex;flex-direction:column;gap:1.2cqw}
.channel-head{display:flex;align-items:baseline;gap:3cqw}
.cn{font-size:3.6cqw;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cm{margin-left:auto;font-size:3cqw;color:var(--ink-dim);font-variant-numeric:tabular-nums}
.meter{height:1.1cqw;border-radius:99px;background:rgba(244,239,233,.18);overflow:hidden}
.meter i{display:block;height:100%;border-radius:99px;background:var(--plate-1)}
.channel-row:nth-child(2) .meter i{background:var(--plate-2)}
.channel-row:nth-child(3) .meter i{background:var(--plate-3)}
.channel-row:nth-child(n + 4) .meter i{background:rgba(244,239,233,.42)}

/* points */
.stack{display:flex;height:2.6cqw;border-radius:99px;overflow:hidden;margin-top:2cqw;background:rgba(244,239,233,.14)}
.stack i{display:block;height:100%}
.stack .p0,.leg .p0{background:var(--plate-1)}
.stack .p1,.leg .p1{background:var(--plate-2)}
.stack .p2,.leg .p2{background:var(--plate-3)}
.stack .p3,.leg .p3{background:rgba(244,239,233,.45)}
.legend{display:grid;grid-template-columns:1fr 1fr;gap:1.8cqw 3cqw;margin-top:3.4cqw}
.leg{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:1.6cqw;min-width:0}
.leg i{width:1.6cqw;height:1.6cqw;border-radius:50%}
.ln{font-size:2.7cqw;color:var(--ink-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lv{font-size:2.9cqw;font-weight:750;font-variant-numeric:tabular-nums}

/* quote */
.quote{margin:2cqw 0 0;font-size:6.6cqw;line-height:1.14;font-weight:800;letter-spacing:-.025em;text-wrap:balance}
.quote::before{content:"“";display:block;font-size:14cqw;line-height:.6;color:var(--plate-2);margin-bottom:1.6cqw}
.attrib{margin:3cqw 0 0;font-size:2.8cqw;letter-spacing:.16em;text-transform:uppercase;color:var(--ink-faint)}

/* cover button */
.start{display:inline-flex;align-items:center;gap:3cqw;align-self:flex-start;
  padding:3.2cqw 5.4cqw 3.2cqw 4cqw;border-radius:999px;background:var(--ink);color:#14141c;
  font-weight:850;font-size:4.1cqw;letter-spacing:-.01em;box-shadow:0 1.2cqw 3cqw -1cqw rgba(0,0,0,.6);
  transition:transform .2s,box-shadow .2s}
.start:hover{transform:translateY(-.4cqw);box-shadow:0 1.8cqw 4cqw -1cqw rgba(0,0,0,.7)}
.start .play{width:0;height:0;border-left:2.6cqw solid #14141c;border-top:1.7cqw solid transparent;
  border-bottom:1.7cqw solid transparent;margin-left:.6cqw}

/* cta + stats */
.cta-row{display:flex;gap:2.4cqw}
.cta{flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:11.6cqw;
  padding:0 3cqw;border-radius:999px;font-weight:800;font-size:3.6cqw;box-shadow:inset 0 0 0 1px var(--line);
  color:var(--ink);transition:background .2s,transform .2s}
.cta:hover{background:rgba(244,239,233,.06);transform:translateY(-.3cqw)}
.cta.primary{background:var(--ink);color:#14141c;box-shadow:none}
.cta.primary:hover{background:#fff}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:3cqw 4cqw;margin-top:4cqw}
.stat{display:flex;flex-direction:column;gap:.4cqw;border-top:1px solid var(--line);padding-top:2.2cqw}
.sv{font-size:9.6cqw;font-weight:900;font-stretch:64%;letter-spacing:-.04em;line-height:.9;color:var(--plate-1)}
.stat:nth-child(2) .sv{color:var(--plate-2)}
.stat:nth-child(3) .sv{color:var(--plate-3)}
.stat:nth-child(4) .sv{color:var(--ink)}
.sl{font-size:2.5cqw;letter-spacing:.18em;text-transform:uppercase;color:var(--ink-faint)}
.replay{align-self:flex-start;margin-top:3.4cqw;font-size:2.9cqw;color:var(--ink-dim);
  text-decoration:underline;text-underline-offset:.6cqw}
.replay:hover{color:var(--ink)}

/* toast */
.toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,20px);z-index:20;
  background:var(--ink);color:#14141c;font-size:13px;font-weight:700;padding:10px 16px;border-radius:999px;
  opacity:0;pointer-events:none;transition:opacity .25s,transform .25s}
.toast.on{opacity:1;transform:translate(-50%,0)}

/* desktop hint rail */
.hints{width:min(430px,calc(100dvh * 9 / 16 - 40px));display:flex;justify-content:space-between;
  gap:12px;font-size:11px;letter-spacing:.13em;text-transform:uppercase;color:var(--ink-faint)}
.hints b{color:var(--ink-dim);font-weight:700}
.hints .keys{display:flex;gap:14px}

/* edge taps: real buttons so keyboards and screen readers get the same moves */
.edge{position:absolute;top:14cqw;bottom:0;width:30%;z-index:5;border:0;background:transparent;cursor:pointer}
.edge.prev{left:0}
.edge.next{right:0}
.edge span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}

@media (max-width:640px){
  body{overflow:hidden}
  .stage{padding:0;gap:0;place-items:center}
  .frame{width:min(100%,calc(100dvh * 9 / 16));border-radius:0;box-shadow:none}
  .hints{display:none}
  .slide{padding-top:19cqw}
}
@media (max-height:700px) and (min-width:641px){
  .stage{padding:12px;gap:12px}
  .hints{display:none}
}
@media (prefers-reduced-motion:reduce){
  .grain,.rings{animation:none}
  .slide,.slide.on .anim{transition:none;animation:none}
  .start,.cta{transition:none}
}
@media print{
  body{overflow:visible}
  .stage{display:block;padding:0}
  .frame{box-shadow:none}
  .chrome,.edge,.hints,.toast{display:none}
}
`;

const SCRIPT = `
(() => {
  const frame = document.querySelector('.frame');
  if (!frame) return;
  const slides = [...frame.querySelectorAll('.slide')];
  const segs = [...frame.querySelectorAll('.prog span')];
  const params = new URLSearchParams(location.search);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = params.has('still') || location.hash === '#still';
  const card = JSON.parse(document.getElementById('wrapped-card').textContent || '{}');

  let index = 0;
  // Wait on the cover until the story is actually started: the tap is the
  // gesture browsers require before audio, so it is also the cue to begin.
  let paused = still || Boolean(slides[0]?.querySelector('[data-act="start"]'));
  let elapsed = 0;
  let last = 0;
  let raf = 0;
  let atEnd = false;

  const segFill = (i) => segs[i] && segs[i].querySelector('b');

  function duration(i) {
    return Number(slides[i] && slides[i].dataset.ms) || 8000;
  }

  function paintProgress() {
    segs.forEach((seg, i) => {
      const fill = segFill(i);
      if (!fill) return;
      if (i < index) { seg.classList.add('done'); fill.style.width = '100%'; }
      else if (i === index) { seg.classList.remove('done'); fill.style.width = (Math.min(1, elapsed / duration(i)) * 100) + '%'; }
      else { seg.classList.remove('done'); fill.style.width = '0%'; }
    });
  }

  function show(i, restart) {
    index = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((slide, n) => {
      slide.classList.toggle('on', n === index);
      slide.classList.toggle('out', n < index);
      slide.setAttribute('aria-hidden', n === index ? 'false' : 'true');
    });
    if (restart !== false) { elapsed = 0; last = 0; atEnd = false; }
    paintProgress();
  }

  function advance(dir) {
    if (dir > 0 && index >= slides.length - 1) {
      atEnd = true;
      paused = true;
      music.end();
      syncPause();
      return;
    }
    if (atEnd) {
      atEnd = false;
      music.start();
    }
    paused = still ? paused : false;
    show(index + dir);
    if (!paused && !atEnd) music.start();
  }

  function tick(now) {
    if (!still && !paused && !atEnd) {
      if (!last) last = now;
      elapsed += now - last;
      if (elapsed >= duration(index)) {
        if (index >= slides.length - 1) {
          atEnd = true;
          music.end();
          syncPause();
        } else {
          show(index + 1);
        }
      }
    }
    last = now;
    paintProgress();
    raf = requestAnimationFrame(tick);
  }

  const pauseBtn = frame.querySelector('[data-act="pause"]');
  const muteBtn = frame.querySelector('[data-act="mute"]');
  const muted = () => { try { return localStorage.getItem('asteria-wrapped-muted') === '1'; } catch { return false; } };

  function syncPause() {
    if (!pauseBtn) return;
    const p = paused || atEnd;
    pauseBtn.setAttribute('aria-pressed', p ? 'true' : 'false');
    pauseBtn.setAttribute('aria-label', p ? 'Resume' : 'Pause');
  }

  function togglePause() {
    if (atEnd) {
      atEnd = false;
      show(0);
      paused = false;
      music.start();
      syncPause();
      return;
    }
    paused = !paused;
    if (paused) music.pause();
    else music.start();
    last = 0;
    syncPause();
  }

  pauseBtn?.addEventListener('click', (event) => { event.stopPropagation(); togglePause(); });

  // ---- music -------------------------------------------------------------
  // One real track, served from this origin behind the same session gate as the
  // story. The tap on the cover is the gesture browsers need before audio, so
  // that is when it starts. If the file is missing the story still runs, quiet.
  const audio = frame.querySelector('#wrapped-audio');
  const music = (() => {
    let isMuted = muted();
    let started = false;
    let fade = 0;
    let stopTimer = 0;
    // Deliberately quiet: this plays on a phone speaker straight after a
    // countdown, so it should sit under the story rather than announce it.
    const level = 0.26;

    function save() {
      try { localStorage.setItem('asteria-wrapped-muted', isMuted ? '1' : '0'); } catch {}
    }

    function paint() {
      if (!muteBtn) return;
      muteBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
      muteBtn.setAttribute('aria-label', isMuted ? 'Turn sound on' : 'Turn sound off');
    }

    function fadeTo(target, ms) {
      if (!audio) return;
      cancelAnimationFrame(fade);
      const from = audio.volume;
      const at = performance.now();
      const step = (now) => {
        // The first frame can be stamped a hair before the start, which made t
        // negative and the volume a number the browser throws on.
        const t = Math.max(0, Math.min(1, (now - at) / Math.max(1, ms)));
        audio.volume = Math.max(0, Math.min(1, from + (target - from) * t));
        if (t < 1) fade = requestAnimationFrame(step);
      };
      fade = requestAnimationFrame(step);
    }

    function start() {
      if (!audio) return;
      window.clearTimeout(stopTimer);
      if (!started) {
        started = true;
        audio.volume = 0;
        try { audio.currentTime = 0; } catch {}
      }
      audio.muted = isMuted;
      const played = audio.play();
      if (played && typeof played.catch === 'function') played.catch(() => {});
      if (!isMuted) fadeTo(level, 1800);
      paint();
    }

    function pause() {
      if (!audio) return;
      cancelAnimationFrame(fade);
      window.clearTimeout(stopTimer);
      audio.pause();
    }

    function end() {
      if (!audio) return;
      fadeTo(0, 1200);
      window.clearTimeout(stopTimer);
      stopTimer = window.setTimeout(() => { if (audio) audio.pause(); }, 1250);
    }

    function toggle() {
      isMuted = !isMuted;
      save();
      if (audio) audio.muted = isMuted;
      if (!started) start();
      paint();
    }

    paint();
    return {
      start,
      pause,
      end,
      toggle,
      get muted() { return isMuted; },
      get running() { return Boolean(started && audio && !audio.paused); },
    };
  })();

  muteBtn?.addEventListener('click', (event) => { event.stopPropagation(); music.toggle(); });

  // ---- navigation --------------------------------------------------------
  const rect = () => frame.getBoundingClientRect();
  // The two edge buttons are the same tap zones for a keyboard or a screen
  // reader. They were in the page with nothing attached, and because the tap
  // handler below skips buttons, they also swallowed taps on both edges.
  for (const edge of frame.querySelectorAll('[data-nav]')) {
    edge.addEventListener('click', (event) => {
      event.stopPropagation();
      advance(Number(edge.dataset.nav) < 0 ? -1 : 1);
      if (!music.running) music.start();
    });
  }

  frame.addEventListener('click', (event) => {
    if (event.target.closest('button,a')) return;
    const x = event.clientX - rect().left;
    advance(x > rect().width * 0.4 ? 1 : -1);
    if (!music.running) music.start();
  });

  // Swipes, without stealing vertical scrolling on the (rare) overflow.
  let pointer = null;
  frame.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button,a')) return;
    pointer = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });
  frame.addEventListener('pointerup', (event) => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) advance(dx < 0 ? 1 : -1);
  });

  window.addEventListener('keydown', (event) => {
    if (event.target.closest('input,textarea')) return;
    // Space is pause, arrows move: the two things everybody tries first. A
    // focused button keeps its own space behaviour so it does not fire twice.
    if (event.key === ' ' || event.key === 'Spacebar') {
      if (event.target.closest('button,a')) return;
      event.preventDefault(); togglePause();
    } else if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === 'ArrowDown') {
      event.preventDefault(); advance(1);
    } else if (event.key === 'ArrowLeft' || event.key === 'PageUp' || event.key === 'ArrowUp') {
      event.preventDefault(); advance(-1);
    } else if (event.key === 'Home') {
      event.preventDefault(); show(0);
    } else if (event.key === 'End') {
      event.preventDefault(); show(slides.length - 1);
    } else if (event.key.toLowerCase() === 'm') {
      event.preventDefault(); music.toggle();
    } else if (event.key === 'Enter' && slides[index]?.querySelector('[data-act="start"]')) {
      event.preventDefault(); startStory();
    }
  });

  frame.querySelectorAll('[data-act="start"]').forEach((button) => {
    button.addEventListener('click', (event) => { event.stopPropagation(); startStory(); });
  });

  function startStory() {
    music.start();
    paused = false;
    atEnd = false;
    last = 0;
    elapsed = 0;
    show(Math.min(index + 1, slides.length - 1), false);
    syncPause();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      paused = true;
      music.pause();
    } else if (!paused && !atEnd) {
      music.start();
    }
    last = 0;
    syncPause();
  });

  syncPause();
  if (music.muted) muteBtn?.setAttribute('aria-pressed', 'true');

  // ---- share card --------------------------------------------------------
  const toast = document.querySelector('.toast');
  let toastTimer = 0;
  function say(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('on'), 1900);
  }

  async function faceReady() {
    try { await document.fonts.load('900 120px Archivo'); } catch {}
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function drawCard() {
    await faceReady();
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const paper = '#101017';
    const ink = '#f4efe9';
    const plate1 = '#cba6f7';
    const plate2 = '#fab387';
    const plate3 = '#f5c2e7';
    const dim = 'rgba(244,239,233,.55)';

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);
    // two soft plate washes
    const wash = ctx.createRadialGradient(140, 120, 0, 140, 120, 900);
    wash.addColorStop(0, 'rgba(203,166,247,.16)');
    wash.addColorStop(1, 'rgba(203,166,247,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, W, H);
    const wash2 = ctx.createRadialGradient(980, 1800, 0, 980, 1800, 760);
    wash2.addColorStop(0, 'rgba(250,179,135,.13)');
    wash2.addColorStop(1, 'rgba(250,179,135,0)');
    ctx.fillStyle = wash2;
    ctx.fillRect(0, 0, W, H);

    // grain
    ctx.save();
    for (let i = 0; i < 3200; i += 1) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)';
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    ctx.restore();

    // hairline frame
    ctx.strokeStyle = 'rgba(244,239,233,.16)';
    ctx.lineWidth = 2;
    roundRect(ctx, 36, 36, W - 72, H - 72, 40);
    ctx.stroke();

    // masthead
    ctx.fillStyle = plate1;
    ctx.beginPath();
    ctx.arc(96, 118, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = plate1;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(96, 118, 30, 12, -0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = '800 26px Archivo, sans-serif';
    ctx.letterSpacing = '7px';
    ctx.fillText('ASTERIA WRAPPED', 142, 127);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = dim;
    ctx.font = '700 26px Archivo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(card.year || ''), W - 96, 127);
    ctx.textAlign = 'left';

    // name, fitted
    const maxWidth = W - 192;
    let size = 190;
    ctx.font = '900 ' + size + 'px Archivo, sans-serif';
    while (ctx.measureText(card.name || '').width > maxWidth && size > 64) {
      size -= 4;
      ctx.font = '900 ' + size + 'px Archivo, sans-serif';
    }
    ctx.fillStyle = plate2;
    ctx.fillText(card.name || '', 100 + 6, 400 + 6);
    ctx.fillStyle = ink;
    ctx.fillText(card.name || '', 100, 400);
    ctx.fillStyle = dim;
    ctx.font = '600 32px Archivo, sans-serif';
    ctx.fillText('Your year in huddles', 100, 456);

    // stats, two columns
    const stats = (card.stats || []).slice(0, 6);
    let x = 100;
    let y = 600;
    const colW = (W - 200) / 2;
    stats.forEach((stat, i) => {
      if (i === 2) { y = 900; x = 100; }
      if (i === 4) { y = 1200; x = 100; }
      const col = i % 2;
      const px = 100 + col * colW;
      ctx.strokeStyle = 'rgba(244,239,233,.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, y - 62);
      ctx.lineTo(px + colW - 56, y - 62);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.font = '900 92px Archivo, sans-serif';
      ctx.fillText(String(stat.value), px, y + 18);
      ctx.fillStyle = dim;
      ctx.font = '700 24px Archivo, sans-serif';
      ctx.letterSpacing = '5px';
      ctx.fillText(String(stat.label).toUpperCase(), px, y + 58);
      ctx.letterSpacing = '0px';
    });

    // buddy line
    if (card.buddy) {
      ctx.fillStyle = plate3;
      ctx.font = '700 30px Archivo, sans-serif';
      ctx.fillText(card.buddy, 100, 1430);
    }

    // footer
    ctx.strokeStyle = 'rgba(244,239,233,.14)';
    ctx.beginPath();
    ctx.moveTo(100, 1640);
    ctx.lineTo(W - 100, 1640);
    ctx.stroke();
    ctx.fillStyle = dim;
    ctx.font = '600 26px Archivo, sans-serif';
    ctx.fillText(card.footer || 'asteria.navaratne.uk/wrapped', 100, 1710);
    ctx.textAlign = 'right';
    ctx.fillText('made with Asteria', W - 100, 1710);
    ctx.textAlign = 'left';

    return canvas;
  }

  async function saveImage() {
    const button = frame.querySelector('[data-act="save"]');
    if (button) { button.disabled = true; button.textContent = 'Drawing…'; }
    try {
      const canvas = await drawCard();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      let handedOver = false;
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'asteria-wrapped-' + (card.year || '') + '.png';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        handedOver = true;
      }
      if (!handedOver) {
        // A couple of browsers refuse a blob download outright. Opening the
        // image still lets the person keep it.
        window.open(canvas.toDataURL('image/png'), '_blank', 'noopener');
        say('Opened the card. Long press or right click to save it.');
      } else {
        say('Saved to your downloads');
      }
    } catch (error) {
      console.error('[wrapped] could not draw the share card', error);
      say('Could not draw the card. Try Safari or Chrome.');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Save image'; }
    }
  }

  async function copyLink() {
    const url = location.origin + '/wrapped';
    try {
      await navigator.clipboard.writeText(url);
      say('Link copied');
    } catch {
      window.prompt('Copy this link', url);
    }
  }

  frame.querySelectorAll('[data-act="save"]').forEach((button) => {
    button.addEventListener('click', (event) => { event.stopPropagation(); saveImage(); });
  });
  frame.querySelectorAll('[data-act="copy"]').forEach((button) => {
    button.addEventListener('click', (event) => { event.stopPropagation(); copyLink(); });
  });
  frame.querySelectorAll('[data-act="replay"]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      atEnd = false;
      paused = false;
      show(0);
      music.start();
      syncPause();
    });
  });

  // ---- go ----------------------------------------------------------------
  show(0);
  syncPause();
  // The loop always runs; it simply does nothing while paused. That keeps the
  // pause button able to resume a '#still' render, which has no autoplay.
  raf = requestAnimationFrame(tick);
  window.addEventListener('pagehide', () => cancelAnimationFrame(raf), { once: true });
})();
`;

function slideChrome({ report, slides }) {
  return `<div class="chrome">
  <div class="prog" aria-hidden="true">${slides.map(() => '<span><b></b></span>').join('')}</div>
  <div class="bar">
    <span class="mark">${ORBIT_MARK_SVG}</span>
    <span class="y">Wrapped ${escapeHtml(String(report.year))}</span>
    <div class="tools">
      <button class="icon" type="button" data-act="mute" aria-label="Turn sound off" aria-pressed="false">
        <svg class="on" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M17 8.5a5 5 0 0 1 0 7"/></svg>
        <svg class="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="m17 9 4 6m0-6-4 6"/></svg>
      </button>
      <button class="icon" type="button" data-act="pause" aria-label="Pause" aria-pressed="false">
        <svg class="on" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7v10M15 7v10"/></svg>
        <svg class="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5-10-6.5Z"/></svg>
      </button>
      <a class="icon" href="/dashboard" aria-label="Close Wrapped">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>
      </a>
    </div>
  </div>
</div>`;
}

/**
 * @param {object} input
 * @param {object} input.report  buildWrappedReport output, with names and avatars attached
 * @param {object} input.viewer  { name, avatarUrl }
 * @param {string} input.timezoneFallback
 */
export function renderWrappedPage({ report, viewer }) {
  const slides = renderSlides({ report, viewer });
  const card = buildCardModel({
    report,
    viewer: { name: viewer.name, ...viewer },
  });

  const body = slides
    .map(
      (slide, index) => `<section class="slide${index === 0 ? ' on' : ''}" data-slide="${index}" data-id="${escapeHtml(
        slide.id,
      )}" data-ms="${Number(slide.ms) || 8000}" aria-hidden="${index === 0 ? 'false' : 'true'}" aria-label="${index + 1} of ${
        slides.length
      }">
${slide.html}
  </section>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="color-scheme" content="dark">
<title>${escapeHtml(viewer.name || 'Your')} · Asteria Wrapped ${escapeHtml(String(report.year))}</title>
<link rel="icon" href="/assets/asteria-logo.svg" type="image/svg+xml">
<style>${STYLES}</style>
</head>
<body>
<div class="stage">
  <main class="frame" aria-roledescription="story">
    <div class="grain" aria-hidden="true"></div>
    <div class="vignette" aria-hidden="true"></div>
    <audio id="wrapped-audio" src="/assets/wrapped.mp3" loop preload="none" playsinline></audio>
    ${slideChrome({ report, slides })}
${body}
    <button class="edge prev" type="button" data-nav="-1"><span>Previous slide</span></button>
    <button class="edge next" type="button" data-nav="1"><span>Next slide</span></button>
  </main>
  <div class="hints">
    <span><b>Asteria Wrapped</b> · ${escapeHtml(String(report.year))} · <a href="https://hugs.gideon.zip/" target="_blank" rel="noopener" style="color:inherit">design base</a></span>
    <span class="keys"><span>← →</span><span>Space pause</span><span>M mute</span></span>
  </div>
</div>
<div class="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="wrapped-card">${jsonForScript(card)}</script>
<script>${SCRIPT}</script>
</body>
</html>`;
}
