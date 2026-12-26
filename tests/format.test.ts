import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  escapeHtml,
  formatMarkdownInline,
  formatNoteBodyHtml,
} from '../src/format/format-markdown-html.ts';
import { splitSectionLabel, wrapPillLines } from '../src/format/format-pill-label.ts';

describe('format-markdown-html', () => {
  it('escapes HTML entities safely', () => {
    assert.equal(escapeHtml('<script>"a&b"</script>'), '&lt;script&gt;&quot;a&amp;b&quot;&lt;/script&gt;');
  });

  it('formats inline code, bold, and italic tokens after escaping', () => {
    const html = formatMarkdownInline('Use `429` for **rate** *limits* <ok>');
    assert.equal(
      html,
      'Use <code class="cr-code-pill">429</code> for <strong class="cr-strong">rate</strong> <em class="cr-em">limits</em> &lt;ok&gt;',
    );
  });

  it('formats underscore emphasis without mangling snake_case or inline code', () => {
    const html = formatMarkdownInline(
      'Handling money _(Frontend & JS)_ with `nice_to_have` and snake_case_id __bold__',
    );
    assert.equal(
      html,
      'Handling money <em class="cr-em">(Frontend &amp; JS)</em> with <code class="cr-code-pill">nice_to_have</code> and snake_case_id <strong class="cr-strong">bold</strong>',
    );
  });

  it('renders fenced code blocks, quotes, bullets, and paragraphs', () => {
    const body = [
      'Intro **line**',
      '> Quoted note',
      '- Bullet `one`',
      '```ts',
      'const a = 1 < 2;',
      '```',
    ].join('\n');

    const html = formatNoteBodyHtml(body);
    assert.ok(html.includes('<p class="cr-note-p">Intro <strong class="cr-strong">line</strong></p>'));
    assert.ok(html.includes('<blockquote class="cr-note-quote">Quoted note</blockquote>'));
    assert.ok(html.includes('<div class="cr-note-bullet">'));
    assert.ok(html.includes('<pre class="cr-note-pre"><code>const a = 1 &lt; 2;</code></pre>'));
  });
});

describe('format-pill-label', () => {
  it('extracts padded index prefix and strips review flags', () => {
    assert.deepEqual(splitSectionLabel('3. Rate Limiting (Review)'), {
      num: '03',
      title: 'Rate Limiting',
    });
    assert.deepEqual(splitSectionLabel('API Rate Limit (RR)'), {
      num: null,
      title: 'API Rate Limit',
    });
  });

  it('wraps long pill titles into at most two lines with ellipsis on overflow', () => {
    assert.deepEqual(wrapPillLines('Short Title', 28), ['Short Title']);

    const wrapped = wrapPillLines('Adaptive Concurrency & Priority Load Shedding in Production', 24);
    assert.equal(wrapped.length, 2);
    assert.ok(wrapped[0].length <= 24);
    assert.ok(wrapped[1].endsWith('…'));
  });
});
