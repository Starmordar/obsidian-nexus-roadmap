import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  escapeHtml,
  formatMarkdownInline,
  formatNoteBodyHtml,
  renderObsidianNoteHtml,
  tokenizeMarkdownInline,
} from '../src/format/format-markdown-html.ts';
import { splitSectionLabel, wrapPillLines } from '../src/format/format-pill-label.ts';

describe('format-markdown-html', () => {
  it('escapes HTML entities and formats inline code, emphasis, and nested italic inside bold', () => {
    assert.equal(escapeHtml('<script>"a&b"</script>'), '&lt;script&gt;&quot;a&amp;b&quot;&lt;/script&gt;');
    assert.equal(
      formatMarkdownInline('Use `429` for **rate** *limits* <ok>'),
      'Use <code class="cr-code-pill">429</code> for <strong class="cr-strong">rate</strong> <em class="cr-em">limits</em> &lt;ok&gt;',
    );
    assert.equal(
      formatMarkdownInline('Handling money _(Frontend & JS)_ with `nice_to_have` and snake_case_id __bold__'),
      'Handling money <em class="cr-em">(Frontend &amp; JS)</em> with <code class="cr-code-pill">nice_to_have</code> and snake_case_id <strong class="cr-strong">bold</strong>',
    );
    assert.equal(
      formatMarkdownInline('**Clock skew *(not quizzed)*:** and \\*literal\\*'),
      '<strong class="cr-strong">Clock skew <em class="cr-em">(not quizzed)</em>:</strong> and *literal*',
    );
  });

  it('tokenizes inline Markdown cleanly for Svelte UI rendering', () => {
    assert.deepEqual(tokenizeMarkdownInline('Use `429 <x>` with **bold** and \\*esc\\*'), [
      { kind: 'text', text: 'Use ' },
      { kind: 'code', text: '429 <x>' },
      { kind: 'text', text: ' with ' },
      { kind: 'strong', text: 'bold' },
      { kind: 'text', text: ' and *esc*' },
    ]);
  });

  it('renders code blocks, quotes, flat & nested lists, wrapped tables, and neutralizes XSS', () => {
    const body = [
      'Intro **line** <script>alert(1)</script>',
      '> Quoted note',
      '',
      '- Bullet `one`',
      '',
      '```ts',
      'const a = 1 < 2;',
      '```',
      '',
      '| Key | Value |',
      '| --- | ----- |',
      '| A   | [bad](javascript:alert(1)) |',
      '',
      '![bad](javascript:alert(1)) ![data](data:text/html,boom) ![ref][x]',
      '',
      '[x]: javascript:alert(1)',
    ].join('\n');

    const html = formatNoteBodyHtml(body);
    assert.ok(html.includes('<p class="cr-note-p">Intro <strong class="cr-strong">line</strong> &lt;script&gt;alert(1)&lt;/script&gt;</p>'));
    assert.ok(html.includes('<blockquote class="cr-note-quote">Quoted note</blockquote>'));
    assert.ok(html.includes('<div class="cr-note-bullet">'));
    assert.ok(html.includes('<pre class="cr-note-pre"><code>const a = 1 &lt; 2;</code></pre>'));
    assert.ok(html.includes('<div class="cr-md-table-wrap"><table>'));
    assert.ok(!html.includes('javascript:') && !html.includes('data:text/html') && !html.includes('<img'));

    assert.equal(
      formatNoteBodyHtml('> line 1\n>\n> line 2'),
      '<blockquote class="cr-note-quote"><p class="cr-note-p">line 1</p><p class="cr-note-p">line 2</p></blockquote>',
    );
    assert.equal(
      formatNoteBodyHtml('- item 1\n  - nested 1\n- item 2').replace(/\n/g, ''),
      '<ul class="cr-note-list"><li>item 1<ul class="cr-note-list"><li>nested 1</li></ul></li><li>item 2</li></ul>',
    );
  });

  it('renders Obsidian callouts, math, Mermaid cards, nested bold/italic, tables, wikilinks, and safe links', () => {
    const markdown = [
      '> [!summary] TL;DR',
      '> - **Clock skew *(not quizzed)*:** costs $4^3 = 64$ and $T_i$ with $N\\times$ load.',
      '',
      '> [!question]- Expandable?',
      '> Hidden answer.',
      '',
      '## Rate Limiting *(Prod)*',
      '- [x] Check [[API Rate Limiting#Retry|Retries]] and `[[literal]]` with `$RAW$`',
      '- [ ] Open [Docs](https://example.com) and ![ok](https://example.com/a.png)',
      '```mermaid',
      'flowchart LR',
      '  A["Client"] --> B["Server"]',
      '```',
      '![xss](javascript:alert(1)) ![data](data:text/html,hi) <img src=x onerror=alert(1)>',
    ].join('\n');

    const html = renderObsidianNoteHtml(markdown);
    assert.ok(html.includes('class="cr-callout cr-callout-summary"'));
    assert.ok(html.includes('<details class="cr-callout cr-callout-question"'));
    assert.ok(html.includes('<strong class="cr-strong">Clock skew <em class="cr-em">(not quizzed)</em>:</strong>'));
    assert.ok(html.includes('<span class="cr-math-inline">4<sup>3</sup> = 64</span>'));
    assert.ok(html.includes('<span class="cr-math-inline">T<sub>i</sub></span>'));
    assert.ok(html.includes('<span class="cr-math-inline">N×</span>'));
    assert.ok(html.includes('<code class="cr-code-pill">$RAW$</code>'));
    assert.ok(html.includes('class="cr-mermaid-card" data-mermaid-kind="FLOWCHART"'));
    assert.ok(html.includes('data-heading="Rate Limiting *(Prod)*"'));
    assert.ok(html.includes('<a class="internal-link" data-href="API Rate Limiting#Retry" href="#API Rate Limiting#Retry">Retries</a>'));
    assert.ok(html.includes('<input type="checkbox" disabled checked />'));
    assert.ok(html.includes('<img src="https://example.com/a.png" alt="ok" />'));
    assert.ok(!html.includes('javascript:') && !html.includes('data:text/html'));
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  });
});

describe('format-pill-label', () => {
  it('extracts padded index prefix, strips review flags, and wraps long labels', () => {
    assert.deepEqual(splitSectionLabel('3. Rate Limiting (Review)'), { num: '03', title: 'Rate Limiting' });
    assert.deepEqual(splitSectionLabel('API Rate Limit (RR)'), { num: null, title: 'API Rate Limit' });
    assert.deepEqual(wrapPillLines('Short Title', 28), ['Short Title']);

    const wrapped = wrapPillLines('Adaptive Concurrency & Priority Load Shedding in Production', 24);
    assert.equal(wrapped.length, 2);
    assert.ok(wrapped[0].length <= 24 && wrapped[1].endsWith('…'));
  });
});
