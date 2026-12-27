import { Marked } from 'marked';
import type { Token } from 'marked';

import {
  createNoteBodyMarkdown,
  createObsidianNoteMarkdown,
  escapeHtml,
} from './markdown-renderers.ts';
import { strongNestedEmExtension } from './markdown-safe-helpers.ts';

type InlineMarkdownTokenKind = 'text' | 'code' | 'strong' | 'em';

interface InlineMarkdownToken {
  kind: InlineMarkdownTokenKind;
  text: string;
}

const inlineLexerEngine = new Marked({ gfm: true, extensions: [strongNestedEmExtension] });
const noteBodyMarkdown = createNoteBodyMarkdown();
const obsidianNoteMarkdown = createObsidianNoteMarkdown();

/**
 * Tokenizes inline Markdown (`code`, `**bold**`, `*italic*`, `_italic_`, escaped
 * punctuation, etc.) via marked's inline lexer into flat tokens for UI rendering.
 */
function tokenizeMarkdownInline(text: string): InlineMarkdownToken[] {
  const raw = String(text || '');
  if (!raw) return [];

  const markedTokens = inlineLexerEngine.Lexer.lexInline(raw, inlineLexerEngine.defaults);
  const result: InlineMarkdownToken[] = [];

  for (const token of markedTokens) {
    appendInlineToken(token, result);
  }

  return result;
}

function formatMarkdownInline(text: string): string {
  const raw = String(text || '');
  if (!raw) return '';

  return noteBodyMarkdown.parseInline(raw, { async: false });
}

/**
 * Converts a plain Markdown note section body into read-only HTML using marked
 * (fenced/indented code blocks, blockquotes, lists, tables, inline formatting,
 * and escaped raw HTML).
 */
function formatNoteBodyHtml(body: string): string {
  const raw = String(body || '');
  if (!raw.trim()) return '';

  return noteBodyMarkdown.parse(raw, { async: false }).trim();
}

/**
 * Renders full Obsidian-flavored Markdown (headings with `data-heading`,
 * `[[wikilinks]]`, callouts, math, Mermaid cards, GFM tables, nested & task
 * lists, fenced code blocks, escaped raw HTML) into safe read-only HTML.
 */
function renderObsidianNoteHtml(markdown: string): string {
  const raw = String(markdown || '');
  if (!raw.trim()) return '';

  return obsidianNoteMarkdown.parse(raw, { async: false });
}

function appendInlineToken(token: Token, target: InlineMarkdownToken[]): void {
  if (token.type === 'codespan') {
    target.push({ kind: 'code', text: String(token.text ?? '') });
    return;
  }

  if (token.type === 'strong') {
    target.push({ kind: 'strong', text: collectPlainText(token) });
    return;
  }

  if (token.type === 'em') {
    target.push({ kind: 'em', text: collectPlainText(token) });
    return;
  }

  if (token.type === 'escape') {
    pushTextToken(target, String(token.text ?? ''));
    return;
  }

  if (token.type === 'br') {
    pushTextToken(target, '\n');
    return;
  }

  if (token.type === 'html') {
    pushTextToken(target, String(token.raw ?? ''));
    return;
  }

  if ('tokens' in token && Array.isArray(token.tokens) && token.tokens.length > 0) {
    pushTextToken(target, collectPlainText(token));
    return;
  }

  pushTextToken(target, String('text' in token && token.text !== undefined ? token.text : token.raw));
}

function collectPlainText(token: Token): string {
  if (token.type === 'codespan' || token.type === 'escape') {
    return String(token.text ?? '');
  }

  if (token.type === 'html') {
    return String(token.raw ?? '');
  }

  if ('tokens' in token && Array.isArray(token.tokens) && token.tokens.length > 0) {
    return token.tokens.map(child => collectPlainText(child)).join('');
  }

  return String('text' in token && token.text !== undefined ? token.text : token.raw);
}

function pushTextToken(target: InlineMarkdownToken[], text: string): void {
  if (!text) return;

  const prev = target[target.length - 1];
  if (prev && prev.kind === 'text') {
    prev.text += text;
    return;
  }

  target.push({ kind: 'text', text });
}

export {
  escapeHtml,
  formatMarkdownInline,
  formatNoteBodyHtml,
  renderObsidianNoteHtml,
  tokenizeMarkdownInline,
};
export type { InlineMarkdownToken, InlineMarkdownTokenKind };
