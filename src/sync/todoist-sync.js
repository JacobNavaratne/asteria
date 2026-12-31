/**
 * Orchestrates two-way sync between a Slack List and Todoist.
 * @typedef {import('./types.js').SyncServiceDeps} SyncServiceDeps
 * @typedef {import('./types.js').SyncSettings} SyncSettings
 */
import { neutralizeMentions } from '../utils/messages.js';
import { createSlackListClient } from './slack-lists.js';
import { createTodoistClient } from './todoist-client.js';

/**
 * @param {SyncServiceDeps} deps
 */
export function createTodoistSync({ store, client, logger, environment, todoistClientFactory }) {
  const syncListClient = createSlackListClient({ client, logger });

  const todoistClientsByToken = new Map();

  /**
   * @param {string} apiToken
   */
  function todoistClient(apiToken) {
    let instance = todoistClientsByToken.get(apiToken);
    if (!instance) {
      const createClient = todoistClientFactory ?? createTodoistClient;
      instance = createClient({
        apiToken,
        baseUrl: environment.todoistApiBaseUrl ?? 'https://api.todoist.com/api/v1',
        logger,
      });
      todoistClientsByToken.set(apiToken, instance);
    }
    return instance;
  }

  /**
   * @param {string} addedBy
   * @param {string|null|undefined} dueDate
   * @param {string} [createdAt] when the item was first synced. Without it an
   *   edit stamped "Created" with the time of the edit.
   */
  function buildDescription(addedBy, dueDate, createdAt = '') {
    const nowIso = new Date().toISOString();
    const dueDateLine = dueDate ? `Due: ${dueDate}` : '';
    const addedByText = addedBy ? `<@${addedBy}>` : 'Unknown';
    return [`Added by: ${addedByText}`, `Created: ${createdAt || nowIso}`, dueDateLine, `Last Updated: ${nowIso}`]
      .filter(Boolean)
      .join('\n');
  }

  /** The stored fingerprint is `name|completed|due`, and a name may hold a bar. */
  function withCompletion(fingerprint, completed) {
    const parts = String(fingerprint || '').split('|');
    if (parts.length < 3) {
      return null;
    }
    const due = parts.pop();
    parts.pop();
    return `${parts.join('|')}|${completed}|${due}`;
  }

  /**
   * @param {SyncSettings} settings
   */
  async function syncFromSlack(settings) {
    if (!settings.todoist_api_token || !settings.slack_list_id) {
      return;
    }

    const client = todoistClient(settings.todoist_api_token);
    const projectName = settings.todoist_project_name || 'Public Slack To Do List';

    const readAt = new Date().toISOString();
    const { items, columnMap } = await syncListClient.listItems(settings.slack_list_id);

    let failed = 0;
    for (const item of items) {
      // One at a time, each on its own. One task Todoist refuses used to stop
      // the loop there, so nothing after it in the list was ever synced.
      try {
        await syncItem({ item, columnMap, client, projectName, readAt });
      } catch (error) {
        failed += 1;
        logger?.error?.(`Todoist sync failed for list item ${item?.id}`, error);
      }
    }
    if (failed > 0) {
      logger?.warn?.(`Todoist sync: ${failed} of ${items.length} list items failed this round`);
    }
  }

  async function syncItem({ item, columnMap, client, projectName, readAt }) {
    const slackItemId = item.id;
    const name = syncListClient.extractItemName(item, columnMap);
    const isCompleted = syncListClient.extractCompletion(item, columnMap);
    const dueDate = syncListClient.extractDueDate(item, columnMap);
    const addedBy = syncListClient.extractAddedBy(item);
    const fingerprint = `${name}|${isCompleted}|${dueDate ?? ''}`;

    if (!name) {
      return;
    }

    const existingSyncItem = store.getSyncItemBySlackItemId(slackItemId);

    if (!existingSyncItem) {
      const task = await client.addTask({
        content: name,
        description: buildDescription(addedBy, dueDate),
        dueDate,
        projectName,
      });

      // Written down the moment the task exists. It used to be recorded only
      // after the task was also marked done, so a failure there left a task
      // with no record of it, and every poll after that made another copy.
      store.upsertSyncItem({
        slackItemId,
        todoistTaskId: task.id,
        addedBy,
        isCompleted: false,
        nameHash: `${name}|false|${dueDate ?? ''}`,
      });

      if (isCompleted) {
        await client.completeTask(task.id);
        store.updateSyncItemCompletion(task.id, true, fingerprint);
      }
      return;
    }

    // Changed since the list was read, which means a Todoist webhook got
    // there first. What we hold is the list from before that, and acting on
    // it reopened a task that had just been completed. The next round sees
    // the list as it now is.
    if (String(existingSyncItem.last_synced_at || '') > readAt) {
      return;
    }

    if (Boolean(existingSyncItem.is_completed) === isCompleted && existingSyncItem.name_hash === fingerprint) {
      return;
    }

    // Only when the words or the date changed. A box being ticked is not an
    // edit, and does not need the task rewritten first.
    if (withCompletion(existingSyncItem.name_hash, isCompleted) !== fingerprint) {
      await client.updateTask({
        taskId: existingSyncItem.todoist_task_id,
        content: name,
        description: buildDescription(addedBy, dueDate, existingSyncItem.created_at),
        dueDate,
      });
    }

    if (!existingSyncItem.is_completed && isCompleted) {
      await client.completeTask(existingSyncItem.todoist_task_id);
    } else if (existingSyncItem.is_completed && !isCompleted) {
      await client.reopenTask(existingSyncItem.todoist_task_id);
    }

    store.updateSyncItemCompletion(existingSyncItem.todoist_task_id, isCompleted, fingerprint);
  }

  /**
   * Handle a Todoist webhook event.
   * @param {{ event_name: string, event_data?: { id?: string, content?: string } }} event
   * @param {SyncSettings} settings
   */
  async function handleTodoistEvent(event, settings) {
    if (!settings.slack_list_id) {
      return;
    }

    const todoistTaskId = event.event_data?.id;
    if (!todoistTaskId) {
      return;
    }

    const existingSyncItem = store.getSyncItemByTodoistTaskId(String(todoistTaskId));
    if (!existingSyncItem) {
      return;
    }

    if (event.event_name === 'item:completed') {
      const name = event.event_data?.content ?? String(existingSyncItem.name_hash.split('|')[0] || 'Task');
      await syncListClient.setItemCompletion({
        listId: settings.slack_list_id,
        itemId: existingSyncItem.slack_item_id,
        completed: true,
        columnMap: await loadColumnMap(settings.slack_list_id),
      });
      store.updateSyncItemCompletion(
        String(todoistTaskId),
        true,
        withCompletion(existingSyncItem.name_hash, true) ?? undefined,
      );
      await postCompletionMessage(settings, name, existingSyncItem.added_by);
    }
  }

  /**
   * @param {string} listId
   */
  async function loadColumnMap(listId) {
    const { columnMap } = await syncListClient.listItems(listId, 1);
    return columnMap;
  }

  /**
   * @param {SyncSettings} settings
   * @param {string} taskName
   * @param {string} addedBy
   */
  async function postCompletionMessage(settings, taskName, addedBy) {
    if (!settings.notification_channel_id) {
      return;
    }
    const addedByText = addedBy ? `<@${addedBy}>` : 'someone';
    try {
      await client.chat.postMessage({
        channel: settings.notification_channel_id,
        // The task name is whatever somebody typed into a shared list.
        text: `Task Completed: ${neutralizeMentions(taskName)} (originally added by ${addedByText})`,
      });
    } catch (error) {
      logger?.error?.('Failed to post sync completion message', error);
    }
  }

  return {
    /** @param {SyncSettings} settings */
    syncOnce: async (settings) => {
      try {
        await syncFromSlack(settings);
      } catch (error) {
        logger?.error?.('Todoist sync tick failed', error);
      }
    },
    handleTodoistEvent,
    loadColumnMap,
  };
}
