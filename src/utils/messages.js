/**
 * Text a member typed, made safe for the bot to post under its own name.
 *
 * The bot can ping @channel and user groups; most members cannot. Anything a
 * member writes that the bot later posts (a custom notification line, an
 * answer on a form) would otherwise borrow that reach: one line saying
 * `<!channel>` and the bot pings a whole channel every time a huddle starts.
 * Mentions are turned back into plain words. Channel links and URLs are left
 * alone, since neither notifies anybody.
 */
export function neutralizeMentions(value) {
  return (
    String(value ?? '')
      .replace(
        /<!subteam\^[A-Z0-9]+(?:\|([^>]*))?>/gi,
        (_match, label) => `@\u200b${String(label || 'group').replace(/^@/, '')}`,
      )
      .replace(/<!(channel|here|everyone)(?:\|[^>]*)?>/gi, '@\u200b$1')
      // Any other <!…> is a Slack control sequence (dates and the like).
      .replace(/<![^>|]*(?:\|([^>]*))?>/g, (_match, label) => label || '')
      .replace(/<@([UW][A-Z0-9]+)(?:\|([^>]*))?>/gi, (_match, id, label) => `@\u200b${label || id}`)
      // Not parsed as a ping when a bot posts it, unless link_names is on. It
      // costs nothing to make sure.
      .replace(/@(channel|here|everyone)\b/gi, '@\u200b$1')
      // Last, and this is the one that actually holds. The steps above take
      // pieces out, and what is left can close up into a new mention: a label
      // kept from one step, joined to the text after it, read `<!channel>`.
      // No amount of re-running them fixes that. A mention has to start with
      // `<!` or `<@`, so no such opening is allowed to survive.
      .replace(/<(?=[!@])/g, '&lt;')
  );
}

/**
 * Take out anything that pings a crowd, and leave mentions of one person alone.
 *
 * For text a channel manager wrote that the bot posts in their channel. Which
 * group a Daily Update pings is an admin's choice, so the text around it must
 * not be another way to ping one.
 */
export function neutralizeBroadcasts(value) {
  return (
    String(value ?? '')
      .replace(
        /<!subteam\^[A-Z0-9]+(?:\|([^>]*))?>/gi,
        (_match, label) => `@\u200b${String(label || 'group').replace(/^@/, '')}`,
      )
      .replace(/<!(channel|here|everyone)(?:\|[^>]*)?>/gi, '@\u200b$1')
      .replace(/@(channel|here|everyone)\b/gi, '@\u200b$1')
      // Whatever the steps above left behind, no `<!` may survive.
      .replace(/<(?=!)/g, '&lt;')
  );
}

export function formatUserGroupMention(userGroupId) {
  if (!userGroupId) {
    return '';
  }

  return `<!subteam^${userGroupId}>`;
}

function trimOrEmpty(value) {
  if (typeof value !== 'string') {
    return '';
  }

  return value.trim();
}

export function formatDailyUpdateMessage({
  userGroupId,
  mainUpdateText,
  songText,
  eventText,
  questionText,
  stepsText,
  opencodeText = '',
  includeQuestion = false,
}) {
  const messageSections = [];
  const groupMention = formatUserGroupMention(userGroupId);

  if (groupMention) {
    messageSections.push(groupMention);
  }

  messageSections.push('*DAILY UPDATE*');

  const updateBody = trimOrEmpty(contentToMrkdwn(mainUpdateText));
  if (updateBody) {
    messageSections.push(updateBody);
  }

  if (includeQuestion && trimOrEmpty(questionText)) {
    messageSections.push(`*Daily Question*\n${trimOrEmpty(questionText)}`);
  }

  const footerLines = [];
  const songLine = trimOrEmpty(songText);
  const eventLine = trimOrEmpty(eventText);
  const stepsLine = trimOrEmpty(stepsText);

  if (songLine) {
    footerLines.push(`Song of the Day: ${songLine}`);
  }

  if (eventLine) {
    footerLines.push(`Event of the Day: ${eventLine}`);
  }

  if (stepsLine) {
    footerLines.push(stepsLine);
  }

  const opencodeLine = trimOrEmpty(opencodeText);
  if (opencodeLine) {
    footerLines.push(opencodeLine);
  }

  if (footerLines.length > 0) {
    messageSections.push('----------');
    messageSections.push(...footerLines);
  }

  return messageSections.join('\n\n');
}

export function formatDailyQuestionMessage(questionText, introText = 'Reply to this message in a thread!') {
  return ['❓ Daily Question', trimOrEmpty(questionText), trimOrEmpty(introText)].filter(Boolean).join('\n\n');
}

export function replaceWelcomePlaceholders(templateText, { userId }) {
  const template = trimOrEmpty(templateText) || 'Welcome {user}! 🎉';
  return template.replaceAll('{user}', `<@${userId}>`);
}

export function normalizeQuestionText(questionText) {
  return trimOrEmpty(questionText)
    .replace(/^[-*\d.\s]+/, '')
    .replace(/\s+/g, ' ')
    .replace(/["“”]+$/g, '')
    .replace(/^['"“”]+/g, '')
    .trim();
}

export function isRepeatedQuestion(questionText, recentQuestions) {
  const candidate = normalizeQuestionText(questionText).toLowerCase();
  if (!candidate) {
    return true;
  }

  return recentQuestions.some(
    (previousQuestion) => normalizeQuestionText(previousQuestion).toLowerCase() === candidate,
  );
}

function richTextElementToMrkdwn(element) {
  if (!element) {
    return '';
  }

  let text = '';
  switch (element.type) {
    case 'text':
      text = element.text ?? '';
      break;
    case 'link':
      text = element.url
        ? element.text
          ? `<${element.url}|${element.text}>`
          : `<${element.url}>`
        : (element.text ?? '');
      break;
    case 'user':
      text = `<@${element.user_id}>`;
      break;
    case 'usergroup':
      text = `<!subteam^${element.usergroup_id}>`;
      break;
    case 'channel':
      text = `<#${element.channel_id}>`;
      break;
    case 'emoji':
      text = element.name ? `:${element.name}:` : (element.unicode ?? '');
      break;
    case 'broadcast':
      text = element.range === 'here' ? '<!here>' : element.range === 'everyone' ? '<!everyone>' : '<!channel>';
      break;
    case 'date':
      text = element.timestamp
        ? `<!date^${element.timestamp}^${element.format || '{date}'}|${element.fallback || ''}>`
        : (element.fallback ?? '');
      break;
    default:
      text = '';
  }

  if (element.code) {
    text = `\`${text}\``;
  }
  if (element.italic) {
    text = `_${text}_`;
  }
  if (element.bold) {
    text = `*${text}*`;
  }
  if (element.strike) {
    text = `~${text}~`;
  }

  return text;
}

// Slack collapses leading regular spaces in rendered messages, so indented
// sub-lists are padded with non-breaking spaces instead.
const LIST_INDENT_UNIT = '\u00A0\u00A0';
const BULLET_STYLES = ['•', '◦', '▪'];
const BLOCK_ELEMENT_TYPES = new Set(['rich_text_list', 'rich_text_quote', 'rich_text_preformatted']);

function isBlockElement(element) {
  return Boolean(element) && BLOCK_ELEMENT_TYPES.has(element.type);
}

function listIndentPrefix(indentLevel) {
  return LIST_INDENT_UNIT.repeat(indentLevel);
}

function normalizeListIndent(value) {
  const level = Number.parseInt(value, 10);
  if (Number.isNaN(level)) {
    return 0;
  }

  return Math.min(Math.max(level, 0), 8);
}

function richTextSectionToMrkdwn(section) {
  if (!section) {
    return '';
  }

  if (section.type === 'rich_text_list') {
    const isOrdered = section.style === 'ordered';
    const indentLevel = normalizeListIndent(section.indent);
    const offset = Number.isInteger(section.offset) && section.offset > 0 ? section.offset : 0;

    return (section.elements || [])
      .map((item, index) => {
        const marker = isOrdered ? `${offset + index + 1}.` : BULLET_STYLES[indentLevel % BULLET_STYLES.length];
        const linePrefix = `${listIndentPrefix(indentLevel)}${marker} `;
        // Continuation lines inside one list item hang under the marker.
        const continuationPrefix = `${listIndentPrefix(indentLevel)}${'\u00A0'.repeat(marker.length + 1)}`;

        return richTextSectionToMrkdwn(item)
          .split('\n')
          .map((line, lineIndex) => `${lineIndex === 0 ? linePrefix : continuationPrefix}${line}`)
          .join('\n');
      })
      .join('\n');
  }

  if (section.type === 'rich_text_quote') {
    return (section.elements || [])
      .map((line) =>
        richTextSectionToMrkdwn(line)
          .split('\n')
          .map((text) => `> ${text}`)
          .join('\n'),
      )
      .join('\n');
  }

  if (section.type === 'rich_text_preformatted') {
    return `\`\`\`\n${(section.elements || []).map(richTextElementToMrkdwn).join('')}\n\`\`\``;
  }

  // Block elements (lists, quotes, code) can also arrive nested inside a
  // section; render them on their own lines instead of dropping them.
  const inlineParts = [];
  const blockParts = [];
  for (const element of section.elements || []) {
    if (isBlockElement(element)) {
      blockParts.push(richTextSectionToMrkdwn(element));
    } else {
      inlineParts.push(richTextElementToMrkdwn(element));
    }
  }

  const inlineText = inlineParts.join('');
  if (blockParts.length === 0) {
    return inlineText;
  }

  return [inlineText, ...blockParts].filter((part) => part !== '').join('\n');
}

export function isRichTextContent(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return false;
  }

  try {
    const parsedValue = JSON.parse(value);
    return (
      Array.isArray(parsedValue) &&
      parsedValue.length > 0 &&
      parsedValue.every(
        (section) => section && typeof section.type === 'string' && section.type.startsWith('rich_text_'),
      )
    );
  } catch {
    return false;
  }
}

export function contentToMrkdwn(value) {
  if (!isRichTextContent(value)) {
    return typeof value === 'string' ? value : '';
  }

  try {
    const sections = JSON.parse(value);
    let output = '';
    sections.forEach((section, index) => {
      const previous = index > 0 ? sections[index - 1] : null;
      // Consecutive lists are one outline in Slack (a deeper indent nests
      // under the previous item), so they must not be split by blank lines.
      const continuesOutline = previous?.type === 'rich_text_list' && section?.type === 'rich_text_list';
      const separator = index === 0 ? '' : continuesOutline ? '\n' : '\n\n';
      output += separator + richTextSectionToMrkdwn(section);
    });
    return output;
  } catch {
    return typeof value === 'string' ? value : '';
  }
}

export function toRichTextInitialValue(value) {
  let elements;
  if (isRichTextContent(value)) {
    elements = JSON.parse(value);
  } else {
    const text = trimOrEmpty(value);
    if (!text) {
      return undefined;
    }
    elements = [{ type: 'rich_text_section', elements: [{ type: 'text', text }] }];
  }

  return { type: 'rich_text', elements };
}

export function parseMessageLink(link) {
  const match = String(link || '').match(/\/archives\/([A-Z0-9]+)\/p([0-9]{13,18})/);
  if (!match) {
    return null;
  }
  const [, channel, digits] = match;
  if (digits.length < 7) {
    return null;
  }
  return { channel, ts: `${digits.slice(0, -6)}.${digits.slice(-6)}` };
}
