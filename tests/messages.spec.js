import assert from 'node:assert';
import { describe, it } from 'node:test';
import {
  contentToMrkdwn,
  isRichTextContent,
  neutralizeMentions,
  toRichTextInitialValue,
} from '../src/utils/messages.js';

describe('Rich text helpers', () => {
  it('passes plain text through unchanged', () => {
    assert.equal(contentToMrkdwn('hello world'), 'hello world');
    assert.equal(contentToMrkdwn(''), '');
    assert.equal(isRichTextContent('plain text'), false);
  });

  it('converts bold, italic, code, links, mentions and channels to mrkdwn', () => {
    const richText = JSON.stringify([
      {
        type: 'rich_text_section',
        elements: [
          { type: 'text', text: 'Bold', bold: true },
          { type: 'text', text: ' and ' },
          { type: 'text', text: 'italic', italic: true },
          { type: 'text', text: ' and ' },
          { type: 'text', text: 'code', code: true },
          { type: 'text', text: ' link ' },
          { type: 'link', url: 'https://hackclub.com', text: 'Hack Club' },
          { type: 'text', text: ' for ' },
          { type: 'user', user_id: 'U123' },
          { type: 'text', text: ' in ' },
          { type: 'channel', channel_id: 'C456' },
        ],
      },
    ]);

    const output = contentToMrkdwn(richText);
    assert(output.includes('*Bold*'));
    assert(output.includes('_italic_'));
    assert(output.includes('`code`'));
    assert(output.includes('<https://hackclub.com|Hack Club>'));
    assert(output.includes('<@U123>'));
    assert(output.includes('<#C456>'));
  });

  it('converts lists, quotes and preformatted blocks', () => {
    const richText = JSON.stringify([
      {
        type: 'rich_text_list',
        style: 'bullet',
        elements: [
          { type: 'rich_text_section', elements: [{ type: 'text', text: 'one' }] },
          { type: 'rich_text_section', elements: [{ type: 'text', text: 'two' }] },
        ],
      },
      {
        type: 'rich_text_quote',
        elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text: 'quoted' }] }],
      },
      { type: 'rich_text_preformatted', elements: [{ type: 'text', text: 'const x = 1;' }] },
    ]);

    const output = contentToMrkdwn(richText);
    assert(output.includes('• one'));
    assert(output.includes('• two'));
    assert(output.includes('> quoted'));
    assert(output.includes('const x = 1;'));
  });

  it('indents nested lists and keeps one outline together', () => {
    const richText = JSON.stringify([
      { type: 'rich_text_section', elements: [{ type: 'text', text: 'Breakfast foods I enjoy:' }] },
      {
        type: 'rich_text_list',
        style: 'bullet',
        indent: 0,
        elements: [
          { type: 'rich_text_section', elements: [{ type: 'text', text: 'Hashbrowns' }] },
          { type: 'rich_text_section', elements: [{ type: 'text', text: 'Eggs' }] },
        ],
      },
      {
        type: 'rich_text_list',
        style: 'bullet',
        indent: 1,
        elements: [
          { type: 'rich_text_section', elements: [{ type: 'text', text: 'Scrambled' }] },
          { type: 'rich_text_section', elements: [{ type: 'text', text: 'Over easy' }] },
        ],
      },
      {
        type: 'rich_text_list',
        style: 'bullet',
        indent: 0,
        elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text: 'Pancakes' }] }],
      },
    ]);

    const output = contentToMrkdwn(richText);
    assert.equal(
      output,
      'Breakfast foods I enjoy:\n\n' +
        '• Hashbrowns\n• Eggs\n' +
        '\u00A0\u00A0◦ Scrambled\n\u00A0\u00A0◦ Over easy\n' +
        '• Pancakes',
    );
    assert(!output.includes('\n\n◦'), 'sub-list stays attached to the outline, not split by a blank line');
  });

  it('continues ordered list numbering with offset and indents sub-lists', () => {
    const richText = JSON.stringify([
      {
        type: 'rich_text_list',
        style: 'ordered',
        indent: 0,
        elements: [
          { type: 'rich_text_section', elements: [{ type: 'text', text: 'Install the app' }] },
          { type: 'rich_text_section', elements: [{ type: 'text', text: 'Connect your calendar' }] },
        ],
      },
      {
        type: 'rich_text_list',
        style: 'ordered',
        indent: 1,
        elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text: 'Choose a provider' }] }],
      },
      {
        type: 'rich_text_list',
        style: 'ordered',
        indent: 0,
        offset: 2,
        elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text: 'Invite your team' }] }],
      },
    ]);

    const output = contentToMrkdwn(richText);
    assert.equal(
      output,
      '1. Install the app\n2. Connect your calendar\n\u00A0\u00A01. Choose a provider\n3. Invite your team',
    );
  });

  it('hangs continuation lines of a list item under its marker', () => {
    const richText = JSON.stringify([
      {
        type: 'rich_text_list',
        style: 'bullet',
        indent: 1,
        elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text: 'line A\ncont' }] }],
      },
    ]);

    assert.equal(contentToMrkdwn(richText), '\u00A0\u00A0◦ line A\n\u00A0\u00A0\u00A0\u00A0cont');
  });

  it('renders block elements nested inside a section instead of dropping them', () => {
    const richText = JSON.stringify([
      {
        type: 'rich_text_section',
        elements: [
          { type: 'text', text: 'Top level' },
          {
            type: 'rich_text_list',
            style: 'bullet',
            elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text: 'child' }] }],
          },
        ],
      },
    ]);

    assert.equal(contentToMrkdwn(richText), 'Top level\n• child');
  });

  it('wraps plain text for the rich text editor and passes rich text through', () => {
    const initial = toRichTextInitialValue('hello world');
    assert.equal(initial.type, 'rich_text');
    assert.equal(initial.elements[0].type, 'rich_text_section');
    assert.equal(initial.elements[0].elements[0].text, 'hello world');

    const jsonValue = '[{"type":"rich_text_section","elements":[{"type":"text","text":"hi"}]}]';
    assert.equal(isRichTextContent(jsonValue), true);
    const passedThrough = toRichTextInitialValue(jsonValue);
    assert.equal(passedThrough.type, 'rich_text');
    assert.equal(passedThrough.elements.length, 1);
    assert.equal(toRichTextInitialValue(''), undefined);
  });
});

describe('neutralizeMentions', () => {
  it('turns pings into plain words and leaves links alone', () => {
    const out = neutralizeMentions(
      'hi <!channel> <!here> <@U123ABC> <!subteam^S0123ABC|@team> see <#C123|general> <https://hackclub.com|Hack Club>',
    );
    assert.doesNotMatch(out, /<[!@]/);
    assert(out.includes('<#C123|general>'), 'a channel link notifies nobody');
    assert(out.includes('<https://hackclub.com|Hack Club>'));
  });

  it('cannot be talked into building a mention out of the pieces it leaves behind', () => {
    // Each of these came out as a live broadcast or group ping: a label kept
    // by one step closed up with the text after it.
    const attacks = [
      '<!x|<!chan>nel>',
      '<!x|<!sub>team^S0123ABC>',
      '<!a|<!x>|<!b|<!sub>>team^S0123ABC> go',
      '<!x|<@U0>VICTIM1>',
      '<<!x>!channel>',
    ];
    for (const attack of attacks) {
      const once = neutralizeMentions(attack);
      assert.doesNotMatch(once, /<[!@]/, `one pass: ${attack}`);
      // The notification line is cleaned when saved and again when posted.
      assert.doesNotMatch(neutralizeMentions(once), /<[!@]/, `two passes: ${attack}`);
    }
  });
});
