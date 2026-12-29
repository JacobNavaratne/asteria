import { sendDailyQuestion, sendDirectMessage } from './services/slack.js';
import { getLocalDateKey, isDueAtClock } from './utils/time.js';

function buildQuestionJobKey(localDate) {
  return `daily-question:${localDate}`;
}

function buildReminderJobKey(localDate) {
  return `daily-reminder:${localDate}`;
}

export function createScheduler({ store, aiService, client, logger, environment }) {
  let timer = null;
  let isTickRunning = false;

  async function runDailyQuestion(settings, localDate) {
    if (!settings.daily_question_enabled || !settings.personal_channel_id || !aiService) {
      return;
    }

    const jobKey = buildQuestionJobKey(localDate);
    if (!store.claimScheduledJob(jobKey, localDate, { type: 'daily-question' })) {
      return;
    }

    try {
      const recentQuestions = store.getRecentDailyQuestionTexts(5);
      const aiResult = await aiService.generateDailyQuestion({
        prompt: settings.daily_question_prompt,
        recentQuestions,
      });

      const shouldPostSeparately = !settings.daily_question_include_in_daily_update;
      const response = shouldPostSeparately ? await sendDailyQuestion(client, settings, aiResult.questionText) : null;

      store.recordDailyQuestion({
        localDate,
        questionText: aiResult.questionText,
        topics: [],
        tone: '',
        customInstructions: '',
        questionHash: aiResult.questionHash,
        messageTs: response?.messageTs ?? null,
        sentAtUtc: response ? new Date().toISOString() : null,
      });

      store.completeScheduledJob(jobKey, localDate, {
        ...(response ? { messageTs: response.messageTs } : { skipped: true, reason: 'included-in-daily-update' }),
        questionText: aiResult.questionText,
      });
    } catch (error) {
      logger.error('Daily Question job failed', error);
      store.failScheduledJob(jobKey, localDate, error instanceof Error ? error.message : String(error), {});
    }
  }

  async function runDailyReminder(settings, localDate) {
    if (!settings.daily_update_reminder_enabled || !settings.personal_channel_owner_id) {
      return;
    }

    const jobKey = buildReminderJobKey(localDate);
    if (!store.claimScheduledJob(jobKey, localDate, { type: 'daily-reminder' })) {
      return;
    }

    if (store.hasDailyUpdateOnDate(localDate)) {
      store.completeScheduledJob(jobKey, localDate, {
        skipped: true,
        reason: 'daily-update-already-sent',
      });
      return;
    }

    try {
      await sendDirectMessage(
        client,
        settings.personal_channel_owner_id,
        "You have not sent your Daily Update yet today. Open Asteria's App Home to write and send it.",
        { kind: 'reminder', ownerUserId: settings.personal_channel_owner_id, logger },
      );
      store.completeScheduledJob(jobKey, localDate, { sent: true });
    } catch (error) {
      logger.error('Daily reminder job failed', error);
      store.failScheduledJob(jobKey, localDate, error instanceof Error ? error.message : String(error), {});
    }
  }

  function escapeStatusText(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * Watch the owner's Slack status and post to the personal channel when it
   * changes. The first poll records the current status silently so a restart
   * does not announce a status that was already set before the bot came up.
   */
  async function runStatusWatch(settings) {
    const ownerId = settings.personal_channel_owner_id;
    const channelId = settings.personal_channel_id;
    if (!ownerId || !channelId) {
      return;
    }
    if (typeof client?.users?.profile?.get !== 'function') {
      return;
    }
    let profile;
    try {
      const response = await client.users.profile.get({ user: ownerId });
      profile = response?.profile;
    } catch (error) {
      logger.warn?.('Could not read the owner Slack status', error);
      return;
    }
    if (!profile) {
      return;
    }
    const next = {
      statusText: String(profile.status_text ?? ''),
      statusEmoji: String(profile.status_emoji ?? ''),
      statusExpiration: Number(profile.status_expiration) || 0,
    };
    const previous = store.getOwnerStatusState?.(ownerId) ?? null;
    if (!previous) {
      store.saveOwnerStatusState?.({ ownerId, ...next });
      return;
    }
    const changed =
      previous.status_text !== next.statusText ||
      previous.status_emoji !== next.statusEmoji ||
      Number(previous.status_expiration) !== next.statusExpiration;
    if (!changed) {
      return;
    }
    const hasStatus = Boolean(next.statusText.trim() || next.statusEmoji.trim());
    const body = [next.statusEmoji.trim(), escapeStatusText(next.statusText.trim())].filter(Boolean).join(' ');
    const text = hasStatus
      ? `:speech_balloon: <@${ownerId}> updated their status: ${body}`
      : `:speech_balloon: <@${ownerId}> cleared their status.`;
    try {
      await client.chat.postMessage({ channel: channelId, text });
    } catch (error) {
      logger.error('Failed to post owner status update', error);
      return;
    }
    store.saveOwnerStatusState?.({ ownerId, ...next });
  }

  async function tick() {
    if (isTickRunning) {
      return;
    }

    isTickRunning = true;

    try {
      const settings = store.getSettings();
      const now = new Date();
      const localDate = getLocalDateKey(now, settings.timezone);

      if (isDueAtClock(now, settings.timezone, settings.daily_question_send_time)) {
        await runDailyQuestion(settings, localDate);
      }

      if (isDueAtClock(now, settings.timezone, settings.daily_update_reminder_time)) {
        await runDailyReminder(settings, localDate);
      }

      await runStatusWatch(settings);
    } catch (error) {
      logger.error('Scheduler tick failed', error);
    } finally {
      isTickRunning = false;
    }
  }

  function start() {
    if (timer) {
      return;
    }

    void tick();
    timer = setInterval(() => {
      void tick();
    }, environment.pollIntervalSeconds * 1000);
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  return {
    start,
    stop,
    tick,
  };
}
