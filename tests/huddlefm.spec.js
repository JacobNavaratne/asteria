import assert from 'node:assert';
import { describe, it } from 'node:test';

import { isHuddleFmRecap, parseHuddleFmDuration, parseHuddleFmRecap } from '../src/huddles/huddlefm.js';

function recapMessage({
  summary,
  songs,
  ts = '1798000000.100000',
  reason = 'paused timeout',
  title = 'Session recap',
}) {
  return {
    ts,
    user: 'U0HUDDLEFM',
    bot_id: 'B0HUDDLEFM',
    text: `Session ended: ${reason}`,
    blocks: [
      {
        type: 'section',
        text: { type: 'mrkdwn', text: `Our session ended: ${reason}` },
      },
      {
        type: 'container',
        block_id: 'recap_11111111-2222-3333-4444-555555555555',
        title: { type: 'plain_text', text: title },
        child_blocks: [
          { type: 'section', text: { type: 'mrkdwn', text: summary } },
          { type: 'section', text: { type: 'mrkdwn', text: `*Songs*\n${songs.join('\n')}` } },
        ],
      },
    ],
  };
}

describe('HuddleFM recap parser', () => {
  it('parses durations with hours, minutes and seconds', () => {
    assert.equal(parseHuddleFmDuration('1h 30m 21s'), 5421);
    assert.equal(parseHuddleFmDuration('3m 23s'), 203);
    assert.equal(parseHuddleFmDuration('45s'), 45);
    assert.equal(parseHuddleFmDuration(''), 0);
  });

  it('parses the current recap format, including requesters and autoplay', () => {
    const message = recapMessage({
      summary: [
        '*Listening time:* 1h 2m 3s',
        '*Watching time:* 5m 0s',
        '*Songs played:* 4',
        '*Mix:* 3 requested · 1 autoplay',
        '*Autoplay:* 25%',
        '*Unique artists:* 3',
        '*Top requester:* <@U0ALICE> (2 songs)',
        '*Top artist:* The Example Band (2 songs)',
        '*Longest song:* A Very Long Song · 5m 19s',
        '*Average song length:* 3m 20s',
        '*Session host:* <@U0BOB>',
      ].join('\n'),
      songs: [
        '1. *First Song* — The Example Band · <@U0ALICE>',
        '2. *Second Song* — Another Artist · <@U0ALICE>',
        '3. *Third Song* — The Example Band · <@U0BOB>',
        '4. *Bedtime Song* — Sleepy Artist · Autoplay',
      ],
    });

    const parsed = parseHuddleFmRecap(message);
    assert(parsed);
    assert.equal(parsed.recapId, '11111111-2222-3333-4444-555555555555');
    assert.equal(parsed.messageTs, '1798000000.100000');
    assert.equal(parsed.endedAt, 1798000000);
    assert.equal(parsed.reason, 'paused timeout');
    assert.equal(parsed.listeningSeconds, 3723);
    assert.equal(parsed.watchingSeconds, 300);
    assert.equal(parsed.songsPlayed, 4);
    assert.equal(parsed.requestedSongs, 3);
    assert.equal(parsed.autoplaySongs, 1);
    assert.equal(parsed.autoplayPercent, 25);
    assert.equal(parsed.uniqueArtists, 3);
    assert.equal(parsed.topRequesterId, 'U0ALICE');
    assert.equal(parsed.topRequesterCount, 2);
    assert.equal(parsed.topArtist, 'The Example Band');
    assert.equal(parsed.topArtistCount, 2);
    assert.equal(parsed.longestSongTitle, 'A Very Long Song');
    assert.equal(parsed.longestSongSeconds, 319);
    assert.equal(parsed.averageSongSeconds, 200);
    assert.equal(parsed.hostUserId, 'U0BOB');
    assert.deepEqual(parsed.songs, [
      { position: 1, title: 'First Song', artist: 'The Example Band', requesterId: 'U0ALICE', autoplay: 0 },
      { position: 2, title: 'Second Song', artist: 'Another Artist', requesterId: 'U0ALICE', autoplay: 0 },
      { position: 3, title: 'Third Song', artist: 'The Example Band', requesterId: 'U0BOB', autoplay: 0 },
      { position: 4, title: 'Bedtime Song', artist: 'Sleepy Artist', requesterId: '', autoplay: 1 },
    ]);
  });

  it('understands older field names and a host with no mention', () => {
    const message = recapMessage({
      reason: 'idle timeout',
      title: 'Our session recap',
      summary: [
        '*Listening time:* 42m 7s',
        '*Songs played:* 2',
        '*Mix:* 1 requested · 1 autoplay',
        '*Autoplay percentage:* 50%',
        '*Unique artists:* 2',
        '*Most frequent requester:* <@U0ALICE> (1 song)',
        '*Most repeated artist:* Some Band (1 song)',
        '*Longest song:* A Song · 3m 2s',
        '*Average song length:* 2m 0s',
        '*Session host:* Nobody (Communism mode)',
      ].join('\n'),
      songs: ['1. *Rock &amp; Roll* — Some Band · <@U0ALICE>', '2. *Quiet* — Other Band · Autoplay'],
    });

    const parsed = parseHuddleFmRecap(message);
    assert(parsed);
    assert.equal(parsed.reason, 'idle timeout');
    assert.equal(parsed.autoplayPercent, 50);
    assert.equal(parsed.topRequesterId, 'U0ALICE');
    assert.equal(parsed.topRequesterCount, 1);
    assert.equal(parsed.topArtist, 'Some Band');
    assert.equal(parsed.hostUserId, '');
    assert.equal(parsed.hostLabel, 'Nobody (Communism mode)');
    assert.equal(parsed.songs[0].title, 'Rock & Roll');
    assert.equal(parsed.songs[1].autoplay, 1);
  });

  it('falls back to the song list when Mix is missing', () => {
    const message = recapMessage({
      summary: [
        '*Listening time:* 10m',
        '*Songs played:* 2',
        '*Unique artists:* 1',
        '*Top requester:* <@U0ALICE> (1 song)',
      ].join('\n'),
      songs: ['1. *One* — Band · <@U0ALICE>', '2. *Two* — Band · Autoplay'],
    });
    const parsed = parseHuddleFmRecap(message);
    assert(parsed);
    assert.equal(parsed.requestedSongs, 1);
    assert.equal(parsed.autoplaySongs, 1);
    assert.equal(parsed.autoplayPercent, 50);
  });

  it('ignores ordinary messages and bot chatter', () => {
    assert.equal(parseHuddleFmRecap({ text: 'hello' }), null);
    assert.equal(
      parseHuddleFmRecap({
        text: 'Playback paused. I’ll leave in 2 minutes.',
        blocks: [{ type: 'rich_text', elements: [{ type: 'rich_text_section', elements: [] }] }],
      }),
      null,
    );
    assert.equal(isHuddleFmRecap({ text: 'Session ended: paused timeout' }), false);
  });
});
