/**
 * HuddleFM session recaps, parsed from the messages it leaves in a huddle thread.
 *
 * HuddleFM can join and leave several times during one huddle. Each time it
 * leaves it posts a recap with listening time, songs, requesters and artists.
 * Those messages are the only record of any of it, so this module concentrates
 * on reading them defensively: field names have changed across HuddleFM
 * versions, and the songs sometimes span more than one section block.
 */

function decodeSlackText(value) {
  return String(value ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function cleanText(value) {
  return decodeSlackText(value)
    .replace(/<([^|>]+)\|([^>]+)>/g, '$2')
    .replace(/<([^>]+)>/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Collect every mrkdwn/plain_text string inside a message's blocks and attachments. */
function collectTexts(node, out, meta) {
  if (Array.isArray(node)) {
    for (const item of node) {
      collectTexts(item, out, meta);
    }
    return;
  }
  if (!node || typeof node !== 'object') {
    return;
  }
  if (typeof node.block_id === 'string' && node.block_id.startsWith('recap_') && !meta.recapId) {
    meta.recapId = node.block_id.slice('recap_'.length);
  }
  if ((node.type === 'mrkdwn' || node.type === 'plain_text') && typeof node.text === 'string') {
    out.push(node.text);
  }
  for (const key of ['blocks', 'child_blocks', 'attachments', 'elements', 'fields', 'text']) {
    if (node[key] && typeof node[key] === 'object') {
      collectTexts(node[key], out, meta);
    }
  }
}

/** Parse "1h 30m 21s", "3m 23s", "45s", or blank into seconds. */
export function parseHuddleFmDuration(value) {
  const text = String(value ?? '');
  let seconds = 0;
  let matched = false;
  for (const match of text.matchAll(/(\d+)\s*([hms])/gi)) {
    matched = true;
    const amount = Number(match[1]) || 0;
    const unit = match[2].toLowerCase();
    seconds += unit === 'h' ? amount * 3600 : unit === 'm' ? amount * 60 : amount;
  }
  return matched ? seconds : 0;
}

function parseInteger(value) {
  const match = /-?\d+/.exec(String(value ?? ''));
  return match ? Math.max(0, Number(match[0])) : 0;
}

function parseMention(value) {
  const text = String(value ?? '');
  const match = /<@([A-Z0-9]+)(?:\|[^>]+)?>/.exec(text);
  if (!match) {
    return { userId: '', rest: text };
  }
  return { userId: match[1], rest: text.slice(match.index + match[0].length) };
}

function parseSongList(lines) {
  const songs = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const match = /^(\d+)\.\s+\*(.+?)\*\s+[—-]\s+(.+?)\s+·\s+(?:<@([A-Z0-9]+)(?:\|[^>]+)?>|Autoplay)\s*$/.exec(line);
    if (!match) {
      continue;
    }
    const requesterId = match[4] || '';
    songs.push({
      position: Number(match[1]) || songs.length + 1,
      title: cleanText(match[2]),
      artist: cleanText(match[3]),
      requesterId,
      autoplay: requesterId ? 0 : 1,
    });
  }
  return songs.filter((song) => song.title || song.artist);
}

/**
 * Read one HuddleFM recap message. Returns null for anything that is not a
 * recap, so the tracker can call this for every message in a huddle thread.
 *
 * The returned song list is the source of truth for requester counts. The
 * summary fields are kept too, both for display and as a fallback when a very
 * long recap truncated the song list.
 */
export function parseHuddleFmRecap(message) {
  if (!message || typeof message !== 'object') {
    return null;
  }
  const meta = { recapId: '' };
  const texts = [];
  collectTexts(message.blocks, texts, meta);
  collectTexts(message.attachments, texts, meta);
  if (texts.length === 0 && typeof message.text === 'string') {
    texts.push(message.text);
  }
  const fullText = texts.join('\n');
  if (!/listening time|songs played/i.test(fullText)) {
    return null;
  }

  const fields = new Map();
  for (const rawLine of fullText.split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = /^\*([^*]+?):\*\s*(.*)$/.exec(line);
    if (match) {
      fields.set(match[1].trim().toLowerCase(), match[2].trim());
    }
  }
  if (!fields.has('listening time') && !fields.has('songs played')) {
    return null;
  }

  const lines = fullText.split(/\r?\n/);
  const reasonMatch = /(?:^|\n)\s*(?:our\s+)?session ended:\s*([^\n*]+)/i.exec(fullText);
  const reason = reasonMatch ? cleanText(reasonMatch[1]) : '';
  const songs = parseSongList(lines);
  const fromListRequested = songs.filter((song) => !song.autoplay).length;
  const fromListAutoplay = songs.filter((song) => song.autoplay).length;

  const mix = fields.get('mix') || '';
  const mixRequested = /(\d+)\s+requested/i.exec(mix);
  const mixAutoplay = /(\d+)\s+autoplay/i.exec(mix);
  const requestedSongs = mixRequested ? Number(mixRequested[1]) : fromListRequested;
  const autoplaySongs = mixAutoplay ? Number(mixAutoplay[1]) : fromListAutoplay;
  const songsPlayed = fields.has('songs played')
    ? parseInteger(fields.get('songs played'))
    : songs.length || requestedSongs + autoplaySongs;

  const autoplayRaw = fields.get('autoplay') ?? fields.get('autoplay percentage') ?? '';
  const autoplayPercent = autoplayRaw
    ? parseInteger(autoplayRaw)
    : songsPlayed > 0
      ? Math.round((autoplaySongs / songsPlayed) * 100)
      : 0;

  const topRequesterRaw = fields.get('top requester') ?? fields.get('most frequent requester') ?? '';
  const topRequesterMention = parseMention(topRequesterRaw);
  const topRequesterCountMatch = /\((\d+)\s+songs?\)/i.exec(topRequesterRaw);
  const topRequesterCount = topRequesterCountMatch ? Number(topRequesterCountMatch[1]) : 0;

  const topArtistRaw = fields.get('top artist') ?? fields.get('most repeated artist') ?? '';
  const topArtistMatch = /^(.*)\s+\((\d+)\s+songs?\)\s*$/i.exec(topArtistRaw);
  const topArtist = cleanText(topArtistMatch ? topArtistMatch[1] : topArtistRaw);
  const topArtistCount = topArtistMatch ? Number(topArtistMatch[2]) : 0;

  const longestRaw = fields.get('longest song') || '';
  let longestSongTitle = '';
  let longestSongArtist = '';
  let longestSongSeconds = 0;
  if (longestRaw) {
    const splitAt = longestRaw.lastIndexOf(' · ');
    const titlePart = splitAt >= 0 ? longestRaw.slice(0, splitAt) : longestRaw;
    const durationPart = splitAt >= 0 ? longestRaw.slice(splitAt + 3) : '';
    longestSongSeconds = parseHuddleFmDuration(durationPart);
    const artistSplit = titlePart.lastIndexOf(' — ');
    if (artistSplit >= 0) {
      longestSongTitle = cleanText(titlePart.slice(0, artistSplit));
      longestSongArtist = cleanText(titlePart.slice(artistSplit + 3));
    } else {
      longestSongTitle = cleanText(titlePart);
    }
  }

  const hostRaw = fields.get('session host') || '';
  const hostMention = parseMention(hostRaw);
  const hostUserId = hostMention.userId;
  const hostLabel = cleanText(hostUserId ? hostMention.rest : hostRaw);

  const uniqueArtistsFromList = new Set(songs.map((song) => song.artist.toLowerCase()).filter(Boolean)).size;

  return {
    recapId: meta.recapId,
    messageTs: String(message.ts || ''),
    endedAt: Math.floor(Number.parseFloat(message.ts) || 0),
    reason,
    hostUserId,
    hostLabel,
    listeningSeconds: parseHuddleFmDuration(fields.get('listening time') || ''),
    watchingSeconds: parseHuddleFmDuration(fields.get('watching time') || ''),
    songsPlayed,
    requestedSongs,
    autoplaySongs,
    autoplayPercent,
    uniqueArtists: fields.has('unique artists') ? parseInteger(fields.get('unique artists')) : uniqueArtistsFromList,
    topRequesterId: topRequesterMention.userId,
    topRequesterCount,
    topArtist,
    topArtistCount,
    longestSongTitle,
    longestSongArtist,
    longestSongSeconds,
    averageSongSeconds: parseHuddleFmDuration(fields.get('average song length') || ''),
    songs,
  };
}

/** True when a Slack message looks like a HuddleFM session recap. */
export function isHuddleFmRecap(message) {
  return parseHuddleFmRecap(message) !== null;
}
