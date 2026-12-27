import type { Renderer, Token, Tokens } from 'marked';

import { escapeHtml } from './markdown-safe-helpers.ts';

const CALLOUT_HEADER_RE = /^\[!([a-zA-Z0-9_-]+)\]([+-])?(?:[ \t]+([^\n]*))?(?:\n([\s\S]*))?$/;

const CALLOUT_TONES: Record<string, string> = {
  note: 'info',
  info: 'info',
  summary: 'summary',
  abstract: 'summary',
  tldr: 'summary',
  tip: 'tip',
  hint: 'tip',
  important: 'tip',
  success: 'tip',
  check: 'tip',
  question: 'question',
  help: 'question',
  faq: 'question',
  warning: 'warning',
  caution: 'warning',
  attention: 'warning',
  danger: 'danger',
  error: 'danger',
  failure: 'danger',
  bug: 'danger',
  example: 'example',
  quote: 'quote',
};

/**
 * Renders Obsidian callouts (`> [!summary] TL;DR`, `> [!question]- Title`, `> [!NOTE]`)
 * into semantic `.cr-callout` or collapsible `<details>` containers, or returns
 * null when the blockquote is a standard Markdown quote.
 */
function renderObsidianCallout(
  renderer: Renderer,
  tokens: Token[],
): string | null {
  const first = tokens[0];
  if (!first || first.type !== 'paragraph') return null;

  const firstParagraph = first as Tokens.Paragraph;
  const match = CALLOUT_HEADER_RE.exec(firstParagraph.text.trimStart());
  if (!match) return null;

  const rawType = match[1].toLowerCase();
  const foldMarker = match[2] ?? '';
  const rawTitle = (match[3] ?? '').trim();
  const firstBodyRemainder = (match[4] ?? '').trim();

  const tone = CALLOUT_TONES[rawType] ?? 'info';
  const titleText = rawTitle || capitalize(rawType);
  const titleHtml = renderInlineTitle(renderer, titleText);

  const bodyParts: string[] = [];
  if (firstBodyRemainder) {
    const remainderTokens = renderer.parser.options.tokenizer
      ? renderer.parser.options.tokenizer.lexer.inlineTokens(firstBodyRemainder)
      : null;
    bodyParts.push(
      remainderTokens
        ? `<p>${renderer.parser.parseInline(remainderTokens)}</p>`
        : `<p>${escapeHtml(firstBodyRemainder)}</p>`,
    );
  }
  if (tokens.length > 1) {
    bodyParts.push(renderer.parser.parse(tokens.slice(1)));
  }

  const bodyHtml = bodyParts.join('').trim();
  const typeBadge = `<span class="cr-callout-badge">${escapeHtml(rawType.toUpperCase())}</span>`;
  const headingContent = `${typeBadge}<span class="cr-callout-label">${titleHtml}</span>`;

  if (foldMarker === '-' || foldMarker === '+') {
    const openAttr = foldMarker === '+' ? ' open' : '';
    return `<details class="cr-callout cr-callout-${tone}" data-callout="${escapeHtml(rawType)}"${openAttr}><summary class="cr-callout-title">${headingContent}</summary>${bodyHtml ? `<div class="cr-callout-body">${bodyHtml}</div>` : ''}</details>\n`;
  }

  return `<div class="cr-callout cr-callout-${tone}" data-callout="${escapeHtml(rawType)}"><div class="cr-callout-title">${headingContent}</div>${bodyHtml ? `<div class="cr-callout-body">${bodyHtml}</div>` : ''}</div>\n`;
}

function renderInlineTitle(renderer: Renderer, title: string): string {
  const lexer = renderer.parser.options.tokenizer?.lexer;
  if (!lexer) return escapeHtml(title);

  return renderer.parser.parseInline(lexer.inlineTokens(title));
}

function capitalize(word: string): string {
  return word ? word[0].toUpperCase() + word.slice(1) : '';
}

export { renderObsidianCallout };
