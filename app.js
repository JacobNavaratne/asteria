import { createAsteriaRuntime } from './src/asteria.js';
import { runStandby } from './src/standby.js';

async function main() {
  if ((process.env.ASTERIA_STANDBY || process.env.ORBIT_STANDBY) === '1') {
    await runStandby();
    return;
  }
  const { app, scheduler, store, syncPoller, webhookServer, dashboardServer, huddleTracker, housekeeping } =
    await createAsteriaRuntime();

  const dashboardPort = Number(process.env.ASTERIA_DASHBOARD_PORT || 8787);
  const dashboardHost = process.env.ASTERIA_DASHBOARD_HOST || '0.0.0.0';

  // Writes are batched for a couple of seconds. Whatever is still pending when
  // the process goes away, for any reason short of a hard kill, is written here.
  process.on('exit', () => {
    try {
      store.flush();
    } catch (error) {
      console.error('Could not save the database on exit:', error);
    }
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    // Stop making new work first, then stop hearing from Slack, and only then
    // close the database: a handler that is still running needs it open.
    scheduler.stop();
    syncPoller.stop();
    huddleTracker.stop();
    housekeeping.stop();
    webhookServer.stop();
    await app.stop().catch(() => {});
    await dashboardServer.close().catch(() => {});
    await store.close();
  };

  for (const signal of ['SIGINT', 'SIGTERM']) {
    // `on`, not `once`. With the handler gone, a second Ctrl-C during the
    // shutdown is Node's own immediate kill, and the unsaved writes with it.
    process.on(signal, () => {
      // If something hangs, leave anyway before the service manager kills us.
      setTimeout(() => process.exit(0), 8000).unref();
      void shutdown().finally(() => process.exit(0));
    });
  }

  // A stray rejection must not take the bot down with unsaved work. Log it and
  // carry on; a real fault will show up in the logs again.
  process.on('unhandledRejection', (reason) => {
    app.logger.error('Unhandled promise rejection', reason);
  });

  // The port is claimed before the bot connects. If it is taken, this fails
  // here with a clear message instead of after the bot is already live.
  try {
    await dashboardServer.listen(dashboardPort, dashboardHost);
  } catch (error) {
    if (error?.code === 'EADDRINUSE') {
      throw new Error(
        `Port ${dashboardPort} is already in use. Set ASTERIA_DASHBOARD_PORT to a free port, or stop whatever is on it.`,
      );
    }
    throw error;
  }
  webhookServer.start();
  await app.start();
  scheduler.start();
  syncPoller.start();
  housekeeping.start();
  app.logger.info('Asteria is running in Socket Mode.');
}

main().catch((error) => {
  console.error('Asteria failed to start:', error);
  process.exit(1);
});
