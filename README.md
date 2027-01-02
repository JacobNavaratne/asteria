# Asteria

Asteria is an independent project and is not affiliated with, endorsed by, or sponsored by Hack Club.

Asteria is a Slack bot for huddles and daily channel updates. It tracks and scores huddles, keeps leaderboards and timelines, posts Daily Updates and Daily Questions, and welcomes people who join. Anybody who manages a channel can set it up for that channel.

> **Runs on Node.js with Socket Mode.** No public webhook URL is needed, and it persists everything to a SQLite file (or Orchard Postgres in production).

## What Is Asteria?

Add Asteria to a channel and it keeps score of the huddles there. The people who manage the channel can also switch on daily messages for it: a Daily Update written and sent by a person, a Daily Question written by Hack Club AI, a reminder when the update has not gone out, and a welcome for people who join. Each channel has its own text, times and timezone, and everything starts switched off.

### Who can do what

| Role | How you get it | What you can do |
| --- | --- | --- |
| Member | Everybody | See your points, the leaderboard and your own notifications. |
| Channel manager | Listed as a manager of a channel | Huddle settings and daily messages for that channel. |
| Admin | Promoted by the owner on the dashboard's Users page | Every channel, plus the admin tools. |
| Owner | `PERSONAL_CHANNEL_OWNER_ID` in `.env` | Everything, including promoting admins, Sync and Home Assistant. |

## Features

- Daily Updates written and sent from the App Home or the website.
- Daily Updates appear in the channel under the name and avatar of whoever sent them.
- Markdown-friendly update text with links, mentions, bullets, and line breaks.
- Optional Song of the Day and Event of the Day fields.
- An optional user group to ping in the Daily Update, chosen by an admin. Managers cannot ping @channel, @here or a group.
- Optional thread starter reply after posting the Daily Update.
- AI-powered Daily Question generation with Hack Club AI.
- **Fully editable AI prompt** — write the exact prompt sent to the model, with no tags or variables.
- Daily Question scheduling in each channel's timezone.
- Optional inclusion of the Daily Question inside the Daily Update.
- Test the Daily Question: preview the output or send it to the channel.
- Daily Update reminder DM to the person who switched it on, if nobody has posted by the deadline.
- Welcomer messages when people join the channel.
- Optional rules Canvas link in welcome messages.
- An App Home with the same names and order as the website: Home, Channels, Notifications, and More for admins.
- Member, channel manager, admin and owner roles.
- Two-way Todoist ⇄ Slack List sync: list additions become Todoist tasks, completing a Todoist task marks the list item done and posts a message.
- **Asteria Huddles**: when a huddle in your workspace ends, Asteria DMs for an optional review with total duration, attendance, and the longest / shortest message in the huddle chat.
- HuddleFM session recaps parsed from huddle threads, with listening time, songs added, top requesters, artists and all-time leaderboards.
- SQLite or Orchard Postgres persistence with batched, atomic local saves.
- Private channel names and Huddle details are only shown to the owner, channel managers and people Slack confirms are members.
- Sign in with Hack Club, optional Sign in with Slack, or a one-time link the bot DMs with `dashboard`.
- Socket Mode operation with no public webhook server.
- Optional status RSS feed for your bot (great for a Nest uptime monitor).

## Requirements

- Node.js 20 or newer.
- A Slack workspace where you can create and install apps.
- The Asteria Slack app, created from `manifest.json`.
- A Slack Bot User OAuth Token.
- A Slack App-Level Token with the `connections:write` scope.
- Optional: a Hack Club AI API key for the Daily Question and @Asteria mention replies.
- A Hack Club Auth OAuth app (client ID and secret) for signing in to the website.
- A Hack Club Nest server (or any Debian-based server) to run it on.

## Running Asteria

1. Clone the repository onto the server and install dependencies:

   ```sh
   git clone https://github.com/JacobNavaratne/asteria.git
   cd asteria
   npm install
   cp .env.example .env
   ```

2. **Create the Slack app** from `manifest.json` (see [Slack App Setup](#slack-app-setup)) and fill in the tokens in `.env`.
3. **Start the bot** and add it to your personal channel:

   ```sh
   npm start
   ```

4. Open Asteria's App Home and configure it from there.

## Slack App Setup

1. Open the Slack app manifest flow at https://api.slack.com/apps and create a new app **from a manifest**.
2. Paste the contents of [manifest.json](manifest.json) into the manifest editor.
3. Create the app in your workspace.
4. Open the app's Basic Information page and enable Socket Mode.
5. Create an App-Level Token with the `connections:write` scope and copy it into `SLACK_APP_TOKEN`.
6. Install the app to your workspace and copy the Bot User OAuth Token into `SLACK_BOT_TOKEN`.
7. Copy your Slack user ID into `PERSONAL_CHANNEL_OWNER_ID`.
8. Copy your personal channel ID into `PERSONAL_CHANNEL_ID`.
9. Optional: create or choose a Slack user group for the Daily Update ping. An admin selects it later in the App Home.
10. **Add the bot to your personal channel** (open the channel, go to Details → More → Add apps, and pick your app). The bot needs to be in the channel to post messages and fire the welcomer.
11. Start Asteria.

If you change scopes in the manifest later, reinstall the app in Slack so the new scopes take effect.

## Environment Variables

| Variable                        | Required | Purpose                                                   | Default                            |
| ------------------------------- | -------- | --------------------------------------------------------- | ---------------------------------- |
| `SLACK_BOT_TOKEN`               | Yes      | Bot token used for Web API calls and message posting.     | None                               |
| `SLACK_APP_TOKEN`               | Yes      | App-level token used for Socket Mode.                     | None                               |
| `SLACK_SIGNING_SECRET`          | No       | Not needed in Socket Mode.                                | None                               |
| `PERSONAL_CHANNEL_OWNER_ID`     | Yes      | Slack user ID of the owner, who can do everything.        | None                               |
| `PERSONAL_CHANNEL_ID`           | Yes      | The owner's channel. Steps, AI spend and status posts go here. | None                               |
| `ASTERIA_BACKSTAGE_CHANNEL_ID`  | Optional | Private channel that new channel managers, and people who invite Asteria to a channel they created, are asked to join by DM. Asteria has to be in it. | Off |
| `HACKCLUB_AUTH_CLIENT_ID`       | Optional | Hack Club Auth app client ID.                              | None                               |
| `HACKCLUB_AUTH_CLIENT_SECRET`   | Optional | Hack Club Auth app client secret.                          | None                               |
| `HACKCLUB_AUTH_REDIRECT_URI`    | Optional | Override the registered Hack Club Auth callback URL.       | `<PUBLIC_URL>/auth/hackclub/callback` |
| `SLACK_CLIENT_ID`               | Optional | Slack app client ID for Sign in with Slack.               | None                               |
| `SLACK_CLIENT_SECRET`           | Optional | Slack app client secret for Sign in with Slack.           | None                               |
| `PUBLIC_URL`                    | Yes      | Public origin, used for auth redirects and DM links.       | `https://asteria.navaratne.uk`       |
| `HACKCLUB_AI_KEY`               | No       | Hack Club AI key for the Daily Question and mention replies. | None                             |
| `HACKCLUB_AI_MODEL`             | No       | Hack Club AI model for the Daily Question and mention replies. | `qwen/qwen4-35b-a3b`            |
| `HACKCLUB_AI_BASE_URL`          | No       | OpenAI-compatible Hack Club AI base URL.                  | `https://ai.hackclub.com/proxy/v1` |
| `ASTERIA_DB_PATH`               | No       | Path to the SQLite database file.                         | `./data/asteria.sqlite`            |
| `ASTERIA_LOG_LEVEL`             | No       | Bolt log level.                                           | `info`                             |
| `ASTERIA_POLL_INTERVAL_SECONDS` | No       | How often the scheduler checks for due jobs.              | `60`                               |
| `ASTERIA_STATUS_PORT`           | No       | Port for the optional status RSS server.                  | `8787`                             |
| `ASTERIA_STATUS_FILE`           | No       | Where the status server reads/writes events.              | `./data/status-events.json`        |
| `ASTERIA_STATUS_URL`            | No       | Public base URL used in the status RSS feed.              | `http://localhost`                 |

### Todoist ⇄ Slack List sync

Asteria can two-way sync a Slack List with a Todoist project. Everything below is also
configurable at runtime from **More → Sync** in App Home, but these env vars provide the
initial defaults on first boot.

| Variable                          | Required | Purpose                                                                  | Default                         |
| --------------------------------- | -------- | ------------------------------------------------------------------------ | ------------------------------- |
| `TODOIST_API_TOKEN`               | No       | Todoist REST API token (App Management, read/write scopes).              | None                            |
| `TODOIST_SYNC_ENABLED`            | No       | Set `true` to enable the sync poller at startup.                         | `false`                         |
| `SLACK_SYNC_LIST_ID`              | No       | ID of the Slack List to sync (from the list URL, e.g. `F0C37D72NNM`).    | None                            |
| `TODOIST_PROJECT_NAME`            | No       | Todoist project where synced tasks are created.                          | `Public Slack To Do List`       |
| `SLACK_NOTIFICATION_CHANNEL_ID`   | No       | Channel that receives "Task Completed" messages from Todoist.            | None                            |
| `TODOIST_SYNC_POLL_INTERVAL_SECONDS` | No    | How often Asteria polls the Slack List for additions/changes.            | `300`                           |
| `TODOIST_API_BASE_URL`            | No       | Todoist API root to use.                                                 | `https://api.todoist.com/api/v1` |
| `ASTERIA_WEBHOOK_PORT`            | No       | Local port for the webhook server (`/webhooks/todoist`).                 | `8792`                          |
| `TODOIST_WEBHOOK_SECRET`          | No       | HMAC secret used to verify Todoist webhook signatures.                   | None                            |

How it works:

- New items added to the Slack List are created as Todoist tasks (title, due date, and a
  description noting who added them and when), under `TODOIST_PROJECT_NAME`.
- Unchecking/checking the list item's checkbox completes or reopens the matching Todoist task.
- When a Todoist task is marked complete, the Slack List checkbox is checked and a
  `Task Completed: <task> (originally added by <user>)` message is posted to
  `SLACK_NOTIFICATION_CHANNEL_ID`.
- Sync runs on the poll interval above; for instant completion messages, create a Todoist
  webhook that POSTs to `https://<your-public-url>/webhooks/todoist` and set the webhook's
  HMAC secret (under the webhook settings, "Secret" field) to `TODOIST_WEBHOOK_SECRET`.
  Asteria verifies the `X-Todoist-Hmac-SHA256` header on every request.

These webhook JSON payloads are signed with HMAC-SHA256 using your secret; requests without
a configured secret (or with an invalid signature) are rejected. The webhook server also
serves a `/health` endpoint.

## Running Locally

```sh
npm start
```

Asteria starts in Socket Mode and keeps running as a long-lived Node.js process.

## Running On Hack Club Nest

Asteria is designed for a Hack Club Nest server. Nest servers are reachable at `*.hackclub.app`-style URLs (such as `asteria.sammy.hackclub.app`) and auto-forward traffic from your subdomain to a port of your choosing.

1. Copy the repository to your Nest server (for example `~/asteria` or `/opt/asteria`).
2. Install Node.js 20 or newer.
3. Create a dedicated user for the service (optional but recommended).
4. Place the `.env` file somewhere safe and readable by that user.
5. Install dependencies with `npm install`.
6. Start the app with `npm start`, or install the systemd services below.

The SQLite database persists on disk at the path in `ASTERIA_DB_PATH`, so restarts do not wipe settings, drafts, or history.

The bot holds the whole database in memory and writes it out as it changes, so **never open that file with a second process while the bot is running**: a second writer overwrites the live copy. Stop the service before running any maintenance script against it.

## systemd

This repository includes example unit files:

- [deploy/asteria.service](deploy/asteria.service) — the bot itself.
- [deploy/asteria-status.service](deploy/asteria-status.service) — the optional status RSS server.

Typical deployment steps:

1. Copy the units to `/etc/systemd/system/`:

   ```sh
   sudo cp deploy/asteria.service deploy/asteria-status.service /etc/systemd/system/
   ```

2. Edit both units so `WorkingDirectory`, `EnvironmentFile`, `ExecStart`, `User`, and `Group` match your server.
3. Reload systemd and start both services:

   ```sh
   sudo systemctl daemon-reload
   sudo systemctl enable --now asteria
   sudo systemctl enable --now asteria-status
   ```

4. Check the logs with `journalctl -u asteria -f`.

The main unit records an `up`/`down` event every time the bot starts or stops via [scripts/record-status.js](scripts/record-status.js). Point your Nest subdomain at `ASTERIA_STATUS_PORT` (default `8787`) and set `ASTERIA_STATUS_URL` to your public subdomain URL, then subscribe to `/rss.xml` in your uptime monitor of choice.

## App Home Setup

- **Home**: your points, your place and the leaderboard.
- **Channels** (managers and up): pick a channel, then **Huddles** or **Daily update**.
- **Notifications**: which huddles to tell you about.
- **More** (admins and up): recent huddles, logs, deleting a message, pass-through requests and general settings. Sync and Home Assistant are for the owner.

The website has the same pages.

### Daily messages

Each channel has its own:

- **Daily Update**: write it, optionally add a song and an event, then press Send. It can add a follow-up message that starts the thread.
- **Daily Question**: the AI prompt is sent to the model exactly as written. Set the time, and choose whether a fresh question also goes inside the Daily Update. **Try a daily question** (in the App Home) shows you one without posting, or posts it.
- **Welcome message**: use `{user}` where the new member's mention should appear, and optionally link a rules Canvas.
- **Reminder and timezone**: use an IANA timezone such as `Europe/London`. The reminder, and a DM if the question fails, go to whoever switched them on.

Switching something on after its time has passed starts it tomorrow.

If you change the manifest scopes, reinstall the Slack app in your workspace.

## Huddle Stats

When a huddle starts, Asteria tracks attendance through Slack's workspace-wide `user_huddle_changed` event and enriches it with room metadata from `huddle_thread` messages. When the last participant leaves (or a stale huddle times out), the huddle's starter is DMed with an optional "huddle review" button. The review shows total duration, who attended for how long, and — if requested — the longest and shortest messages sent in the huddle's chat thread. The review is only fetched after you press the button; **message text is never stored**, only used once to compute the lengths shown in that review.

Presence is tracked per (call, user); per-session gaps are approximated from first/last seen timestamps.

- The huddle starter gets the review prompt, falling back to the owner, then to the first person who joined.
- Admins can open **More → Recent huddles** in the App Home, listing every huddle Asteria has seen (channel + local date), most recent first.
- Messages only count towards the longest/shortest stats if they were sent by a known participant inside the huddle's time window.
- A `user_huddle_changed` event requires `users:read`; reading a huddle's chat thread requires the `*:history` scopes and the `message.*` event subscriptions enabled in the app manifest. Reinstall the app from the updated `manifest.json` for these to take effect.
- Huddles left open longer than 12 hours with no active members are finalized automatically.

## Hack Club AI

Asteria uses the OpenAI-compatible Hack Club AI endpoint at `https://ai.hackclub.com/proxy/v1` by default.

- The API key comes from `HACKCLUB_AI_KEY`.
- The model comes from `HACKCLUB_AI_MODEL`.
- The Daily Question generator runs on each channel's schedule, and when an update that includes a question is sent. Each channel has its own prompt.
- Song of the Day, Event of the Day, and welcome text are always manually configured.

## Troubleshooting

- Socket Mode not connecting: confirm `SLACK_APP_TOKEN`, `SLACK_BOT_TOKEN`, and `SLACK_SIGNING_SECRET` are set, and make sure the app has Socket Mode enabled.
- Bot not responding: confirm the bot was installed to the workspace and has the right scopes.
- Bot cannot post: add the bot to the channel (Details → More → Add apps).
- Daily Question not sending: check that it is on for that channel, its send time and timezone, and the Hack Club AI key/model.
- User group not pinging: verify the selected Slack user group still exists and reinstall the app if scopes changed.
- Welcome message not firing: confirm the bot is in the channel and the welcome message is on for it.
- Huddle review prompt not arriving: confirm the app was reinstalled after adding `users:read`, the history scopes, and the `user_huddle_changed` / `message.*` event subscriptions — the bot only sees huddles once its own event subscriptions are live.
- Owner is missing tabs: verify `PERSONAL_CHANNEL_OWNER_ID` matches the Slack user who is opening App Home.
- AI errors: verify `HACKCLUB_AI_KEY` and `HACKCLUB_AI_MODEL`, and check the server logs for the request failure.
- Sign in fails: check `HACKCLUB_AUTH_CLIENT_ID` / `HACKCLUB_AUTH_CLIENT_SECRET` and the registered callback, or set `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` and `<PUBLIC_URL>/auth/slack/callback` for Sign in with Slack. The DM `dashboard` link works without either.
- Timezone issues: use a valid IANA timezone and save the setting again.
- Permissions or scope errors: reinstall the app after changing the manifest.
- Status feed is empty: confirm `asteria-status` is running, `ASTERIA_STATUS_URL` is your public URL, and your Nest subdomain points at `ASTERIA_STATUS_PORT`.

## Files Of Interest

- [manifest.json](manifest.json) — the Slack app manifest.
- [.env.example](.env.example) — environment variable reference.
- [deploy/asteria.service](deploy/asteria.service) — systemd unit for the bot.
- [deploy/asteria-status.service](deploy/asteria-status.service) — systemd unit for the status RSS server.
- [scripts/record-status.js](scripts/record-status.js) — records up/down events for the status feed.
- [app.js](app.js) — entry point.

## Design credits

Asteria is an independent project and is not affiliated with, endorsed by, or sponsored by Hack Club.

The website UI was adapted from [Hack Club Spaces](https://github.com/hackclub/spaces) by
[Hack Club](https://hackclub.com), used under the MIT License. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the full licence text. Early layout work took
inspiration from [JacobNavaratne/xmas-notes](https://github.com/JacobNavaratne/xmas-notes), and the
original base site design seed came from [hugs.gideon.zip](https://hugs.gideon.zip/) by Gideon
([heygideon/hugs-bot](https://github.com/heygideon/hugs-bot)). The Asteria logo was designed by
[Trulle123](https://www.trulle123.se/). The bundled fonts are under their
respective open font licenses (see `assets/fonts/OFL-*.txt`).
