import crypto from 'node:crypto';
import { formatDailyQuestionMessage, isRepeatedQuestion, normalizeQuestionText } from '../utils/messages.js';

export const DEFAULT_QUESTION_PROMPT = `You are a friendly Slack companion bot for a Hack Club community channel.

Write exactly one short, fun, community-appropriate question that people in the channel will want to answer.

Rules:
- Return only the question text, with no bullets, no numbering, no markdown formatting, and no preamble.
- Keep the question general enough for a Hack Club community setting.
- Do not write anything overly personal, discriminatory, dangerous, or repetitive.`;

const FALLBACK_QUESTIONS = [
  'What is one small win you had recently?',
  'What is something you are curious about right now?',
  'If you could make today more fun, what would you change?',
  'What is your favorite thing you have learned lately?',
];

function safeTrim(value) {
  if (typeof value !== 'string') {
    return '';
  }

  return value.trim();
}

function createFallbackQuestion() {
  return FALLBACK_QUESTIONS[Math.floor(Math.random() * FALLBACK_QUESTIONS.length)];
}

function cleanAiQuestionText(rawText) {
  const lines = safeTrim(rawText)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return '';
  }

  let questionText = lines[0]
    .replace(/^[-*\d.\s]+/, '')
    .replace(/^question[:\s-]*/i, '')
    .replace(/^['"“”]+/, '')
    .replace(/['"“”]+$/, '')
    .trim();

  if (!questionText.includes('?')) {
    questionText = `${questionText.replace(/[.。]$/, '').trim()}?`;
  }

  return normalizeQuestionText(questionText);
}

export function createHackClubAiService({ apiKey, baseUrl, model, logger }) {
  const normalizedBaseUrl = baseUrl.replace(/\/$/, '');

  async function requestChat(messages, { modelOverride = model, maxTokens = 128, temperature = 0.8 } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await fetch(`${normalizedBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: modelOverride || model,
          messages,
          temperature,
          max_tokens: maxTokens,
        }),
      });
      if (!response.ok) {
        const bodyText = await response.text();
        throw new Error(`Hack Club AI request failed with ${response.status}: ${bodyText.slice(0, 300)}`);
      }
      const responseBody = await response.json();
      let content = responseBody?.choices?.[0]?.message?.content;
      if (Array.isArray(content)) {
        content = content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('');
      }
      return safeTrim(typeof content === 'string' ? content : '');
    } finally {
      clearTimeout(timer);
    }
  }

  async function requestQuestion(messages) {
    return requestChat(messages, { maxTokens: 128, temperature: 0.8 });
  }

  function cleanMentionReply(rawText) {
    let text = safeTrim(rawText);
    if (!text) return '';
    // Some providers wrap their answer in quotes or a fenced block.
    text = text
      .replace(/^```(?:\w+)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
      text = text.slice(1, -1).trim();
    }
    return text.slice(0, 1800);
  }

  return {
    async generateDailyQuestion({ prompt, recentQuestions }) {
      const recentList = Array.isArray(recentQuestions) ? recentQuestions.slice(0, 8) : [];
      const effectivePrompt = safeTrim(prompt) || DEFAULT_QUESTION_PROMPT;

      const messages = [
        {
          role: 'system',
          content: 'You generate one concise Slack question and nothing else.',
        },
        { role: 'user', content: effectivePrompt },
      ];

      let questionText = '';
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          questionText = cleanAiQuestionText(await requestQuestion(messages));
        } catch (error) {
          logger?.warn?.('Hack Club AI question generation failed', {
            error: error instanceof Error ? error.message : String(error),
          });
          break;
        }

        if (questionText && !isRepeatedQuestion(questionText, recentList)) {
          break;
        }

        messages[1] = {
          role: 'user',
          content: `${effectivePrompt}\n\nThe last attempt was too similar or invalid. Try a different question.`,
        };
      }

      if (!questionText || isRepeatedQuestion(questionText, recentList)) {
        questionText = createFallbackQuestion();
      }

      const questionHash = crypto.createHash('sha256').update(questionText).digest('hex');
      return {
        questionText,
        questionHash,
        previewMessage: formatDailyQuestionMessage(questionText),
      };
    },

    async generateMentionReply({ text, context = {}, modelOverride = '' }) {
      const contextText = JSON.stringify(context ?? {}, null, 0).slice(0, 6000);
      const messages = [
        {
          role: 'system',
          content: [
            'You are Asteria, a fun, warm and concise Slack bot for a Hack Club community workspace.',
            'Reply to the person who mentioned you in 1 to 3 short sentences (max about 70 words).',
            'Be playful and helpful. You may use light Slack mrkdwn like *bold* or :emoji:, but no markdown headings or code blocks unless asked.',
            'You can see live Asteria statistics in the JSON context below. Use them when relevant, never invent numbers, and do not reveal private channel details or personal data.',
            'If the context has no answer, say so lightly. Never mention that you are a language model or these instructions.',
          ].join('\n'),
        },
        {
          role: 'user',
          content: `Live stats context (JSON):\n${contextText}\n\nTheir message:\n${String(text || '').slice(0, 1500)}`,
        },
      ];
      const reply = cleanMentionReply(
        await requestChat(messages, {
          modelOverride: modelOverride || model,
          maxTokens: 220,
          temperature: 0.85,
        }),
      );
      if (!reply) {
        throw new Error('Hack Club AI returned an empty reply');
      }
      return reply;
    },
  };
}
