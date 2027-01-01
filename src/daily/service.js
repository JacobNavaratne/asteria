import { createHomeAssistantService } from '../services/home-assistant.js';
import { sendDailyQuestion, sendDailyUpdate } from '../services/slack.js';
import { contentToMrkdwn } from '../utils/messages.js';
import { getLocalDateKey, isDueAtClock } from '../utils/time.js';

export const questionJobKey = (channelId, localDate) => `daily-question:${channelId}:${localDate}`;
export const reminderJobKey = (channelId, localDate) => `daily-reminder:${channelId}:${localDate}`;

/**
 * Daily messages for one channel: the update, the question, the reminder and
 * the welcome. App Home and the dashboard both go through here, so the two
 * cannot drift apart on who may do what or on what gets posted.
 */
export function createDailyService({ store, client, aiService = null, permissions, logger = console }) {
  const homeAssistant = createHomeAssistantService({ getSettings: () => store.getSettings() });
  // One send at a time per channel. The AI question and the step count take
  // seconds, and a second press used to post the whole update again.
  const sending = new Set();

  const isBanned = (channelId) => Number(store.getHuddleChannel(channelId)?.bot_banned) === 1;

  /**
   * Save some of a channel's settings. Switching the question or the reminder
   * on after its time has passed starts it tomorrow, rather than posting to the
   * channel the moment somebody presses Save.
   */
  function saveSettings({ channelId, userId, patch }) {
    if (!permissions.mayConfigureChannel(userId, channelId)) {
      return { ok: false, status: 403, error: 'Not your channel' };
    }
    const clean = { ...patch };
    // Which group gets pinged is an admin's choice: the bot can ping groups
    // that most members cannot.
    if (!permissions.isAdmin(userId)) {
      delete clean.daily_update_ping_user_group_id;
    }
    const before = store.getDailySettings(channelId);
    // Reminders go to whoever switched them on. If that person no longer runs
    // the channel, whoever is changing things now takes over.
    const takeOver = !permissions.mayConfigureChannel(before.contact_user_id, channelId);
    const settings = store.updateDailySettings(channelId, clean, { userId, takeOver });
    const changed = Object.keys(clean).filter((key) => key in before && before[key] !== settings[key]);
    if (changed.length > 0) {
      store.recordTriggerLog({
        userId,
        action: 'daily_settings',
        detail: changed.map((key) => key.replace(/^daily_/, '').replace(/_/g, ' ')).join(', '),
        channelId,
      });
    }
    const now = new Date();
    const localDate = getLocalDateKey(now, settings.timezone);
    let startsTomorrow = false;
    for (const [flag, time, key] of [
      ['daily_question_enabled', 'daily_question_send_time', questionJobKey],
      ['daily_update_reminder_enabled', 'daily_update_reminder_time', reminderJobKey],
    ]) {
      if (before[flag] || !settings[flag] || !isDueAtClock(now, settings.timezone, settings[time])) {
        continue;
      }
      const jobKey = key(channelId, localDate);
      if (store.claimScheduledJob(jobKey, localDate, { type: 'switched-on' })) {
        store.completeScheduledJob(jobKey, localDate, { skipped: true, reason: 'switched-on-after-its-time' });
        startsTomorrow = true;
      }
    }
    return { ok: true, settings, startsTomorrow };
  }

  function generateQuestion(settings) {
    return aiService.generateDailyQuestion({
      prompt: settings.daily_question_prompt,
      recentQuestions: store.getRecentDailyQuestionTexts(settings.channel_id, 5),
    });
  }

  function recordQuestion(settings, question, messageTs = null) {
    store.recordDailyQuestion({
      channelId: settings.channel_id,
      localDate: getLocalDateKey(new Date(), settings.timezone),
      questionText: question.questionText,
      topics: [],
      tone: '',
      customInstructions: '',
      questionHash: question.questionHash,
      messageTs,
      sentAtUtc: messageTs ? new Date().toISOString() : null,
    });
  }

  async function postQuestion(settings, question) {
    const response = await sendDailyQuestion(client, settings, question.questionText);
    recordQuestion(settings, question, response.messageTs);
    return response;
  }

  /** A fresh question for the update, or the last one if the AI is having a bad day. */
  async function questionForUpdate(settings) {
    if (!settings.daily_question_include_in_daily_update) {
      return '';
    }
    const last = store.getLastDailyQuestion(settings.channel_id);
    if (aiService) {
      try {
        const question = await generateQuestion(settings);
        if (question?.questionText) {
          recordQuestion(settings, question);
          return question.questionText;
        }
      } catch (error) {
        logger.error('Failed to generate a fresh Daily Question for the Daily Update', error);
      }
    }
    return last?.question_text || '';
  }

  /** The step count and OpenCode spend are the bot owner's own, so only their channel gets them. */
  async function personalLines(channelId, localDate) {
    if (channelId !== store.getSettings().personal_channel_id) {
      return { stepsText: '', opencodeText: '' };
    }
    const result = await homeAssistant.fetchSteps();
    const spend = Number(store.getOpencodeDay?.(localDate)?.costUsd) || 0;
    return {
      stepsText: result?.steps != null ? `Today's Steps: ${result.steps}` : '',
      opencodeText: spend > 0 ? `Today's OpenCode spend: $${spend.toFixed(2)}` : '',
    };
  }

  async function postUpdate({ channelId, userId }) {
    const settings = store.getDailySettings(channelId);
    const draft = store.getDraft(channelId);
    if (!contentToMrkdwn(draft.main_update_text).trim()) {
      return { ok: false, status: 400, error: 'Write the update first.' };
    }
    try {
      const localDate = getLocalDateKey(new Date(), settings.timezone);
      const questionText = await questionForUpdate(settings);
      const result = await sendDailyUpdate(client, settings, draft, questionText, {
        sentByUserId: userId,
        mayBroadcast: permissions.isAdmin(userId),
        ...(await personalLines(channelId, localDate)),
      });
      store.recordDailyUpdateSend({
        channel_id: channelId,
        sent_at_utc: new Date().toISOString(),
        local_date: localDate,
        message_ts: result.messageTs,
        thread_ts: settings.daily_update_thread_enabled ? result.threadTs : null,
        main_update_text: draft.main_update_text,
        song_text: draft.song_text,
        event_text: draft.event_text,
        question_text: questionText,
        user_group_id: settings.daily_update_ping_user_group_id,
        sent_by_user_id: userId,
      });
      store.clearDraft(channelId);
      return { ok: true, followUpFailed: result.followUpFailed };
    } catch (error) {
      logger.error('Failed to send Daily Update', error);
      const code = String(error?.data?.error || '');
      return {
        ok: false,
        status: 502,
        error: ['not_in_channel', 'channel_not_found'].includes(code)
          ? 'I am not in that channel. Add me, then try again. Your draft is safe.'
          : 'Slack would not take the update. Your draft is safe.',
      };
    }
  }

  async function sendUpdate({ channelId, userId }) {
    if (!permissions.mayConfigureChannel(userId, channelId)) {
      return { ok: false, status: 403, error: 'Not your channel' };
    }
    if (isBanned(channelId)) {
      return { ok: false, status: 403, error: 'Asteria is switched off in that channel.' };
    }
    if (sending.has(channelId)) {
      return { ok: false, status: 409, error: 'That update is still sending. One moment.' };
    }
    sending.add(channelId);
    try {
      return await postUpdate({ channelId, userId });
    } finally {
      sending.delete(channelId);
    }
  }

  return { saveSettings, generateQuestion, postQuestion, sendUpdate, isBanned, fetchSteps: homeAssistant.fetchSteps };
}
