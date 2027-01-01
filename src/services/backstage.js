/**
 * Asking new channel managers whether they want to join the backstage channel.
 *
 * That is somebody who was just made a manager, or who invited Asteria to a
 * channel they created.
 *
 * It is a question and not an automatic invite: nobody is added to a channel
 * without pressing the button, and each person is asked once, ever.
 */

/**
 * @param {object} options
 * @param {any} [options.app]     Bolt app, for the two buttons
 * @param {any} options.client
 * @param {any} options.store
 * @param {any} options.permissions
 * @param {any} options.channelMembers
 * @param {string} options.channelId  the backstage channel, or '' to switch this off
 * @param {any} [options.logger]
 */
export function createBackstage({ app, client, store, permissions, channelMembers, channelId, logger = console }) {
  /** DM one new manager. Never throws: adding a manager must not fail because of this. */
  async function ask({ userId, managedChannelId, addedBy = '', invitedAsteria = false }) {
    try {
      if (!channelId || !userId || store.wasAskedBackstage(userId)) {
        return false;
      }
      const inside = await channelMembers.check(channelId, userId);
      if (inside === null) {
        // Asteria cannot see the channel, so it could not invite anybody either.
        logger.warn?.('[backstage] could not read the backstage channel. Is Asteria in it?');
        return false;
      }
      if (inside || !store.claimBackstageAsk(userId)) {
        return false;
      }
      let intro = `Hi! You are now a manager of <#${managedChannelId}> in Asteria.`;
      if (invitedAsteria) {
        intro = `Hi! Thanks for adding me to <#${managedChannelId}>. You can manage it in Asteria.`;
      } else if (addedBy && addedBy !== userId) {
        intro = `Hi! <@${addedBy}> made you a manager of <#${managedChannelId}> in Asteria.`;
      }
      const question =
        'There is also a private backstage channel. It is only for people who manage a channel with Asteria. Would you like to join it?';
      try {
        await client.chat.postMessage({
          channel: userId,
          text: `${intro} ${question}`,
          blocks: [
            { type: 'section', text: { type: 'mrkdwn', text: `${intro}\n\n${question}` } },
            {
              type: 'actions',
              block_id: 'backstage_choice',
              elements: [
                {
                  type: 'button',
                  action_id: 'backstage_join',
                  style: 'primary',
                  text: { type: 'plain_text', text: 'Join backstage' },
                },
                { type: 'button', action_id: 'backstage_decline', text: { type: 'plain_text', text: 'No thanks' } },
              ],
            },
            {
              type: 'context',
              elements: [{ type: 'mrkdwn', text: 'It is optional, and I will only ask once.' }],
            },
          ],
        });
      } catch (error) {
        // It never arrived, so they can be asked the next time.
        store.releaseBackstageAsk(userId);
        throw error;
      }
      return true;
    } catch (error) {
      logger.warn?.(`[backstage] could not ask ${userId}: ${error?.data?.error || error?.message || error}`);
      return false;
    }
  }

  /**
   * Asteria was invited somewhere. If the person who did it created the channel
   * they become its manager now, instead of whenever the dashboard next loads,
   * and are asked. Anybody else inviting Asteria gets nothing.
   */
  async function handleJoinedChannel({ event, context }) {
    const { channel, user, inviter } = event || {};
    if (!channelId || !channel || !inviter || channel === channelId || user !== context?.botUserId) {
      return;
    }
    try {
      if (!permissions.channelOwners(channel).includes(inviter)) {
        const info = await client.conversations.info({ channel });
        // The seed refuses a channel whose managers were already chosen by hand.
        if (info?.channel?.creator !== inviter || !store.seedHuddleChannelOwner(channel, inviter)) {
          return;
        }
      }
      await ask({ userId: inviter, managedChannelId: channel, invitedAsteria: true });
    } catch (error) {
      logger.warn?.(
        `[backstage] could not check who owns ${channel}: ${error?.data?.error || error?.message || error}`,
      );
    }
  }

  /** Replace the question with its answer, so the buttons go away. */
  async function answer(body, text) {
    await client.chat.update({
      channel: body.channel?.id || body.container?.channel_id,
      ts: body.message?.ts || body.container?.message_ts,
      text,
      blocks: [{ type: 'section', text: { type: 'mrkdwn', text } }],
    });
  }

  async function handleJoin({ ack, body }) {
    await ack();
    const userId = body.user.id;
    if (!channelId) {
      await answer(body, 'The backstage channel is not open right now.');
      return;
    }
    // The button can be pressed long after it was sent.
    if (!permissions.isAdmin(userId) && !permissions.isChannelOwner(userId)) {
      await answer(body, 'Backstage is only for people who manage a channel, and you do not manage one any more.');
      return;
    }
    try {
      await client.conversations.invite({ channel: channelId, users: userId });
    } catch (error) {
      const code = error?.data?.error || error?.message || '';
      if (code !== 'already_in_channel') {
        logger.warn?.(`[backstage] could not invite ${userId}: ${code}`);
        // The buttons stay, so they can press Join again.
        await client.chat.postMessage({
          channel: userId,
          text: 'I could not add you just now. Press Join again later, or ask an Asteria admin to add you.',
        });
        return;
      }
    }
    channelMembers.invalidate(channelId);
    await answer(body, `:white_check_mark: You are in. Come say hi in <#${channelId}>.`);
  }

  async function handleDecline({ ack, body }) {
    await ack();
    await answer(body, 'No problem. An Asteria admin can add you later if you change your mind.');
  }

  app?.event('member_joined_channel', handleJoinedChannel);
  app?.action('backstage_join', handleJoin);
  app?.action('backstage_decline', handleDecline);

  return { ask };
}
