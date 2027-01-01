import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import initSqlJs from 'sql.js';
import { createStore } from '../src/database/store.js';
import { DEFAULT_QUESTION_PROMPT } from '../src/services/ai.js';

let createdPaths = [];

afterEach(() => {
  for (const databasePath of createdPaths) {
    fs.rmSync(path.dirname(databasePath), { recursive: true, force: true });
  }
  createdPaths = [];
});

describe('Asteria store', () => {
  async function open(options) {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    return { databasePath, store: await createStore(databasePath, options) };
  }

  it('keeps the join and leave trail when old log rows are cleared out', async () => {
    const { store } = await open();
    const old = '2020-01-01 10:00:00';
    store.recordTriggerLog({ userId: 'U1', action: 'huddle_join', detail: 'R1', channelId: 'C1', createdAt: old });
    store.recordTriggerLog({ userId: 'U1', action: 'huddle_leave', detail: 'R1', channelId: 'C1', createdAt: old });
    store.recordTriggerLog({ userId: 'U1', action: 'bot_mentioned', detail: 'x', channelId: 'C1', createdAt: old });

    assert.equal(store.pruneStaleRows(), 1, 'only the ordinary row goes');
    // Attendance is rebuilt from these two, and the rebuild rewrites every
    // huddle: without them an old huddle rebuilds to nothing.
    assert.equal(store.listHuddleTrailEvents().length, 2);
    store.close();
  });

  it('puts the end of a huddle on disk at once, not after the write window', async () => {
    const { store, databasePath } = await open({ persistDelayMs: 60_000 });
    store.upsertHuddle({ callId: 'Rend', channelId: 'C1', startedAt: 100, status: 'active' });
    store.flush();

    assert.equal(store.setHuddleStatus('Rend', 'ended', 200), true);
    // A second process reading the file is what a restart after a hard kill
    // sees. If it still says "active", the summary is posted a second time.
    const reopened = await createStore(databasePath);
    assert.equal(reopened.getHuddle('Rend').status, 'ended');
    reopened.close();
    store.close();
  });

  it('keeps the permissions of a database somebody had locked down', {
    skip: process.platform === 'win32',
  }, async () => {
    const { store, databasePath } = await open();
    store.updateSettings({ timezone: 'UTC' });
    fs.chmodSync(databasePath, 0o600);
    store.updateSettings({ timezone: 'Europe/London' });
    assert.equal(fs.statSync(databasePath).mode & 0o777, 0o600, 'it holds tokens: a save must not reopen it');
    store.close();
  });

  it('writes through a symlink and leaves the link in place', { skip: process.platform === 'win32' }, async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-link-'));
    const real = path.join(tempDir, 'real.sqlite');
    const link = path.join(tempDir, 'link.sqlite');
    createdPaths.push(real);
    const first = await createStore(real);
    first.updateSettings({ timezone: 'UTC' });
    first.close();
    fs.symlinkSync(real, link);

    const store = await createStore(link);
    store.updateSettings({ timezone: 'Europe/London' });
    store.close();
    assert(fs.lstatSync(link).isSymbolicLink(), 'still a link');
    const target = await createStore(real);
    assert.equal(target.getSettings().timezone, 'Europe/London', 'and the real file got the write');
    target.close();
  });

  it('persists settings and drafts across restarts', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    let store = await createStore(databasePath);
    store.updateSettings({
      personal_channel_owner_id: 'UOWNER',
      personal_channel_id: 'C123',
      timezone: 'Europe/London',
    });
    store.updateDailySettings('C123', { daily_update_ping_user_group_id: 'S123' });
    store.saveDraft('C123', {
      mainUpdateText: 'Hello world',
      songText: 'Song',
      eventText: 'Event',
    });
    store.recordDailyUpdateSend({
      channel_id: 'C123',
      sent_at_utc: '2026-08-03T12:00:00Z',
      local_date: '2026-08-03',
      message_ts: '111.222',
      thread_ts: '111.222',
      main_update_text: 'Hello world',
      song_text: 'Song',
      event_text: 'Event',
      question_text: '',
      user_group_id: 'S123',
      sent_by_user_id: 'UOWNER',
    });
    store.close();

    store = await createStore(databasePath);
    const settings = store.getSettings();
    const draft = store.getDraft('C123');

    assert.equal(settings.personal_channel_owner_id, 'UOWNER');
    assert.equal(settings.personal_channel_id, 'C123');
    assert.equal(settings.timezone, 'Europe/London');
    assert.equal(store.getDailySettings('C123').daily_update_ping_user_group_id, 'S123');
    assert.equal(draft.main_update_text, 'Hello world');
    assert.equal(store.hasDailyUpdateOnDate('C123', '2026-08-03'), true);
    store.close();
  });

  it('moves one-channel daily messages to their channel once, and drops the old view-only role', async () => {
    const seed = { ownerId: 'UOWNER', channelId: 'CHOME' };
    const { store: first, databasePath } = await open(seed);
    first.close();
    // Put the file back to how it looked before each channel had its own.
    const SQL = await initSqlJs();
    const old = new SQL.Database(fs.readFileSync(databasePath));
    old.run(`
      DELETE FROM channel_daily_settings;
      DELETE FROM channel_daily_drafts;
      ALTER TABLE app_settings DROP COLUMN daily_moved;
      ALTER TABLE app_settings ADD COLUMN fake_admin_ids TEXT NOT NULL DEFAULT '["UFAKE"]';
      UPDATE app_settings SET timezone = 'Europe/London', daily_question_enabled = 1,
        daily_question_prompt = 'Old prompt', daily_update_ping_user_group_id = 'S1';
      INSERT INTO scheduled_job_runs (job_name, local_date, status, claimed_at_utc)
        VALUES ('daily-question:2026-12-31', '2026-12-31', 'completed', '2026-12-31T09:00:00Z');
    `);
    fs.writeFileSync(databasePath, Buffer.from(old.export()));
    old.close();

    let store = await createStore(databasePath, seed);
    const moved = store.getDailySettings('CHOME');
    assert.equal(moved.daily_question_enabled, true);
    assert.equal(moved.daily_question_prompt, 'Old prompt');
    assert.equal(moved.daily_update_ping_user_group_id, 'S1');
    assert.equal(moved.timezone, 'Europe/London');
    assert.equal(store.claimScheduledJob('daily-question:CHOME:2026-12-31', '2026-12-31', {}), false, 'no second post');
    assert.equal(store.getDailySettings('COTHER').daily_question_enabled, false, 'every other channel starts off');
    assert.deepEqual(store.getAdminIds(), [], 'nobody is promoted by the move');
    assert.equal('fake_admin_ids' in store.getSettings(), false);
    store.updateDailySettings('CHOME', { daily_question_prompt: 'Changed since' });
    store.updateSettings({ personal_channel_id: 'CNEW' });
    store.close();

    store = await createStore(databasePath, seed);
    assert.equal(store.getDailySettings('CHOME').daily_question_prompt, 'Changed since', 'a restart does not redo it');
    assert.deepEqual(
      store.listDailySettings().map((row) => row.channel_id),
      ['CHOME'],
    );
    store.close();
  });

  it('defaults, persists, and falls back the configured bot name', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    let store = await createStore(databasePath);
    assert.equal(store.getSettings().bot_display_name, 'Asteria');
    store.updateSettings({ bot_display_name: 'Star' });
    assert.equal(store.getSettings().bot_display_name, 'Star');
    store.close();

    store = await createStore(databasePath);
    assert.equal(store.getSettings().bot_display_name, 'Star');
    store.updateSettings({ bot_display_name: '   ' });
    assert.equal(store.getSettings().bot_display_name, 'Asteria');
    store.close();
  });

  it('defaults, persists, and falls back the Daily Question prompt', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    let store = await createStore(databasePath);
    assert.equal(store.getDailySettings('C1').daily_question_prompt, DEFAULT_QUESTION_PROMPT);
    store.updateDailySettings('C1', { daily_question_prompt: 'Ask about robotics in one sentence.' });
    assert.equal(store.getDailySettings('C1').daily_question_prompt, 'Ask about robotics in one sentence.');
    store.close();

    store = await createStore(databasePath);
    assert.equal(store.getDailySettings('C1').daily_question_prompt, 'Ask about robotics in one sentence.');
    store.updateDailySettings('C1', { daily_question_prompt: '   ' });
    assert.equal(store.getDailySettings('C1').daily_question_prompt, DEFAULT_QUESTION_PROMPT);
    store.close();
  });

  it('seeds the personal channel owner and channel from environment on first run', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath, {
      ownerId: 'UOWNER',
      channelId: 'C123',
    });
    const settings = store.getSettings();

    assert.equal(settings.personal_channel_owner_id, 'UOWNER');
    assert.equal(settings.personal_channel_id, 'C123');
    store.close();
  });

  it('takes the owner from the environment on every start, but keeps the chosen channel', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    let store = await createStore(databasePath, {
      ownerId: 'UOWNER',
      channelId: 'C123',
    });
    store.updateSettings({ personal_channel_id: 'CRUNTIME' });
    store.close();

    store = await createStore(databasePath, {
      ownerId: 'UOTHER',
      channelId: 'COTHER',
    });
    const settings = store.getSettings();

    assert.equal(settings.personal_channel_owner_id, 'UOTHER');
    assert.equal(settings.personal_channel_id, 'CRUNTIME');
    store.close();
  });

  it('does not re-claim a completed scheduled job for the same day', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    assert.equal(
      store.claimScheduledJob('daily-reminder', '2026-08-03', {
        kind: 'reminder',
      }),
      true,
    );
    store.completeScheduledJob('daily-reminder', '2026-08-03', {
      sent: true,
    });
    assert.equal(
      store.claimScheduledJob('daily-reminder', '2026-08-03', {
        kind: 'reminder',
      }),
      false,
    );
    store.close();
  });

  it('allows re-claiming a failed or in-flight scheduled job so it can retry', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    assert.equal(store.claimScheduledJob('daily-reminder', '2026-08-04'), true);
    assert.equal(store.claimScheduledJob('daily-reminder', '2026-08-04'), true);
    store.failScheduledJob('daily-reminder', '2026-08-04', 'DM failed');
    assert.equal(store.claimScheduledJob('daily-reminder', '2026-08-04'), true);
    store.completeScheduledJob('daily-reminder', '2026-08-04', {
      sent: true,
    });
    assert.equal(store.claimScheduledJob('daily-reminder', '2026-08-04'), false);
    store.close();
  });

  it('replaces a huddle award and moves the totals by the difference', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);
    const store = await createStore(databasePath);

    store.awardHuddlePoints('U1', 100, 'C1');
    store.awardHuddlePoints('U2', 50, 'C1');
    store.saveHuddleAwards(
      'R1',
      'C1',
      new Map([
        ['U1', { points: 100, reasons: ['100m'] }],
        ['U2', { points: 50, reasons: ['50m'] }],
      ]),
    );

    const result = store.replaceHuddleAwards(
      'R1',
      'C1',
      new Map([
        ['U1', { points: 140, reasons: ['140m'] }],
        ['U3', { points: 30, reasons: ['30m'] }],
      ]),
    );
    assert.equal(result.total, 170);
    assert.equal(result.users, 2);
    const lifetime = Object.fromEntries(store.listHuddleLeaderboard().map((row) => [row.user_id, row.points]));
    const scoped = Object.fromEntries(store.listHuddleLeaderboard(10, ['C1']).map((row) => [row.user_id, row.points]));
    assert.equal(lifetime.U1, 140, 'the increase is applied');
    assert.equal(lifetime.U3, 30, 'a new person is added');
    assert.equal(lifetime.U2, 0, 'the removed person loses their points, never goes negative');
    assert.equal(scoped.U1, 140, 'the channel copy moves too');
    assert.equal(store.listHuddleAwards('R1').length, 2, 'the rows are replaced');
    store.close();
  });

  it('clears closed huddles that were never in a channel', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asteria-store-'));
    const databasePath = path.join(tempDir, 'asteria.sqlite');
    createdPaths.push(databasePath);

    const store = await createStore(databasePath);
    const now = Math.floor(Date.now() / 1000);
    store.upsertHuddle({ callId: 'Rgone', startedAt: now - 600, endedAt: now - 60 });
    store.setHuddleStatus('Rgone', 'ended', now - 60);
    store.upsertHuddleMember({
      callId: 'Rgone',
      userId: 'U1',
      firstSeenAt: now - 600,
      lastSeenAt: now - 60,
      isIn: false,
    });
    store.upsertHuddle({ callId: 'Rkept', startedAt: now - 600, channelId: 'C1', threadRootTs: '1.1' });
    store.upsertHuddle({ callId: 'Rlive', startedAt: now - 60 });

    assert.equal(store.purgeOrphanHuddles(), 1, 'only the closed, channel-less huddle goes');
    assert.equal(store.getHuddle('Rgone'), null);
    assert.equal(store.listHuddleMembers('Rgone').length, 0, 'its members go with it');
    assert(store.getHuddle('Rkept'), 'a huddle with a channel is kept');
    assert(store.getHuddle('Rlive'), 'a placeholder the reconciler may still promote is kept');
    assert.equal(store.purgeOrphanHuddles(), 0, 'a second run is a no-op');
    store.close();
  });
});
