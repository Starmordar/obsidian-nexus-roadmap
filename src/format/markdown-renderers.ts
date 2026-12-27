import { Marked } from 'marked';
import type { Token, Tokens } from 'marked';

import {
  escapeHtml,
  obsidianWikilinkExtension,
  sharedSafeRenderer,
  strongNestedEmExtension,
} from './markdown-safe-helpers.ts';
import { renderObsidianCallout } from './obsidian-callout.ts';
import { obsidianMathExtensions } from './obsidian-math.ts';

function createNoteBodyMarkdown(): Marked {
  let listDepth = 0;

  return new Marked({
    gfm: true,
    extensions: [strongNestedEmExtension],
    renderer: {
      ...sharedSafeRenderer,
      paragraph({ tokens }) {
        return `<p class="cr-note-p">${this.parser.parseInline(tokens)}</p>`;
      },
      blockquote({ tokens }) {
        if (tokens.length === 1 && tokens[0].type === 'paragraph') {
          const single = tokens[0] as Tokens.Paragraph;
          return `<blockquote class="cr-note-quote">${this.parser.parseInline(single.tokens)}</blockquote>`;
        }

        return `<blockquote class="cr-note-quote">${this.parser.parse(tokens).trim()}</blockquote>`;
      },
      code({ text, escaped }) {
        return `<pre class="cr-note-pre"><code>${escaped ? text : escapeHtml(text)}</code></pre>`;
      },
      list(token) {
        const isTopLevelFlatUnordered =
          listDepth === 0 &&
          !token.ordered &&
          token.items.every(item => !item.task && isSingleInlineListItem(item));

        if (isTopLevelFlatUnordered) {
          return token.items
            .map(item => {
              const first = item.tokens[0];
              const inlineTokens =
                'tokens' in first && Array.isArray(first.tokens) ? first.tokens : [];
              const content =
                inlineTokens.length > 0
                  ? this.parser.parseInline(inlineTokens)
                  : escapeHtml(item.text);
              return `<div class="cr-note-bullet"><span class="cr-note-dot">•</span><span>${content}</span></div>`;
            })
            .join('');
        }

        listDepth++;
        try {
          const tag = token.ordered ? 'ol' : 'ul';
          const itemsHtml = token.items.map(item => this.listitem(item)).join('');

          return `<${tag} class="cr-note-list">${itemsHtml}</${tag}>`;
        } finally {
          listDepth--;
        }
      },
    },
  });
}

function createObsidianNoteMarkdown(): Marked {
  return new Marked({
    gfm: true,
    extensions: [strongNestedEmExtension, obsidianWikilinkExtension, ...obsidianMathExtensions],
    renderer: {
      ...sharedSafeRenderer,
      heading({ depth, text, tokens }) {
        const headingAttr = escapeHtml(text.trim());

        return `<h${depth} data-heading="${headingAttr}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      blockquote({ tokens }) {
        const callout = renderObsidianCallout(this, tokens);
        if (callout) return callout;

        return `<blockquote>\n${this.parser.parse(tokens)}</blockquote>\n`;
      },
      code({ text, lang, escaped }) {
        const safeLang = (lang ?? '').trim().split(/\s+/)[0] ?? '';
        const safeCode = escaped ? text : escapeHtml(text);

        if (safeLang.toLowerCase() === 'mermaid') {
          const kind = detectMermaidKind(text);
          return `<figure class="cr-mermaid-card" data-mermaid-kind="${escapeHtml(kind)}" data-mermaid-source="${safeCode}"><figcaption class="cr-mermaid-header">MERMAID · ${escapeHtml(kind)}</figcaption><div class="cr-mermaid-canvas"></div><details class="cr-mermaid-source" open><summary>Diagram source</summary><pre><code class="language-mermaid">${safeCode}</code></pre></details></figure>\n`;
        }

        const classAttr = safeLang ? ` class="language-${escapeHtml(safeLang)}"` : '';

        return `<pre><code${classAttr}>${safeCode}</code></pre>\n`;
      },
    },
  });
}

function detectMermaidKind(source: string): string {
  const firstLine = source.trim().split('\n')[0]?.trim() ?? '';
  if (/^(?:flowchart|graph)\b/i.test(firstLine)) return 'FLOWCHART';
  if (/^sequenceDiagram\b/i.test(firstLine)) return 'SEQUENCE';
  if (/^stateDiagram/i.test(firstLine)) return 'STATE';
  if (/^erDiagram\b/i.test(firstLine)) return 'ER DIAGRAM';

  return 'DIAGRAM';
}

function isSingleInlineListItem(item: Tokens.ListItem): boolean {
  const nonSpaceTokens = item.tokens.filter((t: Token) => t.type !== 'space');
  if (nonSpaceTokens.length !== 1) return false;

  const only = nonSpaceTokens[0];
  return only.type === 'text' || only.type === 'paragraph';
}

export { createNoteBodyMarkdown, createObsidianNoteMarkdown, escapeHtml };
