import { App, LogLevel } from '@slack/bolt';
import { createHomeHandlers } from './app-home/handlers.js';
import { createChannelPermissions } from './app-home/permissions.js';
import { loadEnvironment } from './config/env.js';
import { createDailyService } from './daily/service.js';
import { createDashboardServer } from './dashboard/server.js';
import { backfillChannelPoints } from './database/backfill-channel-points.js';
import { repairPlaceholderDurations } from './database/repair-placeholder-durations.js';
import { createStore } from './database/store.js';
import { registerDmDashboardLink } from './dm/dashboard-link.js';
import { registerDmDeleteByLink } from './dm/delete-by-link.js';
import { createHuddleTracker } from './huddles/tracker.js';
import { registerPassthrough } from './passthrough/requests.js';
import { createScheduler } from './scheduler.js';
import { createHackClubAiService } from './services/ai.js';
import { createBackstage } from './services/backstage.js';
import { createBotChannelDirectory } from './services/bot-channels.js';
import { createChannelMembers } from './services/channel-members.js';
import { createTodoistSync } from './sync/todoist-sync.js';
import { createWebhookServer } from './sync/webhook-server.js';

function getLogLevel(logLevel) {
  const normalizedLevel = (logLevel || 'info').toLowerCase();
  if (normalizedLevel === 'debug') return LogLevel.DEBUG;
  if (normalizedLevel === 'warn') return LogLevel.WARN;
  if (normalizedLevel === 'error') return LogLevel.ERROR;
  return LogLevel.INFO;
}

export async function createAsteriaRuntime() {
  const environment = loadEnvironment();
  const store = await createStore(environment.databasePath, {
    ownerId: environment.personalChannelOwnerId,
    channelId: environment.personalChannelId,
    todoistApiToken: environment.todoistApiToken,
    slackListId: environment.slackListId,
    todoistProjectName: environment.todoistProjectName,
    notificationChannelId: environment.notificationChannelId,
    todoistWebhookSecret: environment.todoistWebhookSecret,
    syncEnabled: environment.syncEnabled,
    syncPollIntervalSeconds: environment.syncPollIntervalSeconds,
    // One save covers everything written inside this window. app.js flushes
    // on the way out, so only a hard kill can lose the last couple of seconds.
    persistDelayMs: 2000,
  });

  const app = new App({
    token: environment.slackBotToken,
    appToken: environment.slackAppToken,
    signingSecret: environment.slackSigningSecret || undefined,
    socketMode: true,
    logLevel: getLogLevel(environment.logLevel),
  });

  const logger = app.logger;
  // No key, no Daily Question. The service would otherwise answer every
  // request with one of four stock questions, and the scheduler would post
  // one of those to the channel every day.
  const aiService = environment.hackClubAiKey
    ? createHackClubAiService({
        apiKey: environment.hackClubAiKey,
        baseUrl: environment.hackClubAiBaseUrl,
        model: environment.hackClubAiModel,
        logger,
      })
    : null;
  if (!aiService) {
    logger.warn('HACKCLUB_AI_KEY is not set, so the Daily Question is off.');
  }

  const scheduler = createScheduler({
    store,
    aiService,
    client: app.client,
    logger,
    environment,
  });

  const botChannels = createBotChannelDirectory({ client: app.client, logger });
  // One member list per channel, shared by everything that asks who is in a
  // private channel. Somebody who has just joined one is seen straight away.
  const channelMembers = createChannelMembers({ client: app.client, logger });
  app.event('member_joined_channel', async ({ event }) => {
    channelMembers.invalidate(event?.channel);
  });
  const permissions = createChannelPermissions({ store });
  const daily = createDailyService({ store, client: app.client, aiService, permissions, logger });

  const backstage = createBackstage({
    app,
    client: app.client,
    store,
    permissions,
    channelMembers,
    channelId: environment.backstageChannelId,
    logger,
  });

  // Attribute the per-huddle points that predate huddle_channel_points before
  // anything can read a channel-scoped leaderboard. Cheap and self-healing: it
  // is a no-op once the attributed copy has rows. A failure here must not stop
  // the bot from starting, it just leaves the board short until the next boot.
  try {
    backfillChannelPoints(store, { logger });
  } catch (error) {
    logger.error(`Could not attribute historical huddle points: ${error?.message || error}`);
  }

  // The old stale sweep ended a huddle at start-plus-twelve-hours whenever it
  // gave up waiting for a leave event, so a great many stored durations are that
  // placeholder rather than a measurement. It runs here, inside the bot process,
  // because the database lives in memory and a second process opening the file
  // would overwrite live data. Afterwards it is a no-op, so this costs one
  // indexed query per boot.
  try {
    repairPlaceholderDurations(store, { logger });
  } catch (error) {
    logger.error(`Could not repair placeholder huddle durations: ${error?.message || error}`);
  }

  // Closed huddles with no channel are unreadable everywhere: no page, no score,
  // no review. They accumulated before channel attribution existed, so clear
  // them out on boot. A second run finds nothing.
  try {
    const purged = store.purgeOrphanHuddles();
    if (purged > 0) {
      logger.info(`Removed ${purged} closed huddle(s) that were never in a channel`);
    }
  } catch (error) {
    logger.error(`Could not clear channel-less huddles: ${error?.message || error}`);
  }

  createHomeHandlers({
    app,
    store,
    aiService,
    environment,
    botChannels,
    permissions,
    channelMembers,
    daily,
    backstage,
  });

  registerDmDeleteByLink({
    app,
    store,
    client: app.client,
    logger,
    permissions,
  });

  // Pass-through channels: the entry form button, the vote, and the
  // approve/deny buttons all live outside App Home, so they are registered
  // separately from the home handlers.
  registerPassthrough({
    app,
    store,
    client: app.client,
    logger,
    ownerId: store.getSettings().personal_channel_owner_id || environment.personalChannelOwnerId,
    environment,
  });

  const huddleTracker = createHuddleTracker({
    app,
    store,
    client: app.client,
    logger,
    botChannels,
    channelMembers,
    ownerId: store.getSettings().personal_channel_owner_id || environment.personalChannelOwnerId,
    aiService,
    // Every huddle gets a link in its channel. Without this the link would be
    // built from a guess, and a wrong host in a public channel is not a small bug.
    baseUrl: environment.publicUrl,
    // A huddle that starts during a deploy is invisible otherwise: no thread
    // message, no announcement, and the presence events that follow cannot even
    // be filed until they know the channel, so they land on a placeholder that
    // is discarded an hour later.
    bootBackfill: true,
  });

  const todoistSync = createTodoistSync({
    store,
    client: app.client,
    logger,
    environment,
  });

  const webhookServer = createWebhookServer({
    sync: todoistSync,
    getSettings: () => store.getSyncSettings(),
    logger,
    port: environment.todoistWebhookPort,
  });

  let syncTimer = null;
  let syncStopped = true;

  async function runSyncTick() {
    try {
      const syncSettings = store.getSyncSettings();
      if (syncSettings.enabled) {
        await todoistSync.syncOnce(syncSettings);
      }
    } catch (error) {
      logger.error('Todoist sync failed', error);
    }
  }

  // Each run schedules the next one from the setting as it stands then. The
  // interval used to be read once at boot, so changing "Poll interval" in the
  // Sync tab did nothing until a restart. Chaining also means a slow run can
  // never overlap the next.
  function scheduleSync(delayMs) {
    if (syncStopped) {
      return;
    }
    syncTimer = setTimeout(async () => {
      await runSyncTick();
      scheduleSync(Math.max(15, Number(store.getSyncSettings().poll_interval_seconds) || 300) * 1000);
    }, delayMs);
  }

  const syncPoller = {
    start() {
      if (!syncStopped) {
        return;
      }
      syncStopped = false;
      scheduleSync(0);
    },
    stop() {
      syncStopped = true;
      if (syncTimer) {
        clearTimeout(syncTimer);
        syncTimer = null;
      }
    },
  };

  // The tables that only ever grew: the trigger log, presence rows for people
  // long gone from a huddle, and expired dashboard sessions.
  let housekeepingTimer = null;
  const runHousekeeping = () => {
    try {
      const removed = store.pruneStaleRows();
      if (removed > 0) {
        logger.info(`Housekeeping removed ${removed} stale row(s)`);
      }
    } catch (error) {
      logger.error('Housekeeping failed', error);
    }
  };
  const housekeeping = {
    start() {
      if (housekeepingTimer) {
        return;
      }
      runHousekeeping();
      housekeepingTimer = setInterval(runHousekeeping, 24 * 60 * 60 * 1000);
      housekeepingTimer.unref?.();
    },
    stop() {
      if (housekeepingTimer) {
        clearInterval(housekeepingTimer);
        housekeepingTimer = null;
      }
    },
  };

  app.error(async (error) => {
    logger.error('Unhandled Bolt error', error);
  });

  // The dashboard shares this process so it reads the same in-memory database as the
  // bot. A second process opening the same sql.js file would overwrite live state.
  const dashboardServer = createDashboardServer({
    store,
    client: app.client,
    botChannels,
    logger,
    // The Sync tab tells people to point Todoist at <public url>/webhooks/todoist,
    // and the public url is this server, so it has to answer there too.
    todoistWebhook: webhookServer.handleTodoistWebhook,
    channelMembers,
    daily,
    backstage,
  });

  // "dashboard" in a DM gets a one-time sign in link back in the same DM. Slack's
  // OAuth button is the front door, but it needs app config applied by hand, so
  // this is the way in that cannot be left half configured.
  registerDmDashboardLink({
    app,
    client: app.client,
    auth: dashboardServer.auth,
    store,
    logger,
    baseUrl: environment.publicUrl,
  });

  return {
    app,
    environment,
    store,
    scheduler,
    todoistSync,
    webhookServer,
    syncPoller,
    huddleTracker,
    dashboardServer,
    housekeeping,
  };
}
