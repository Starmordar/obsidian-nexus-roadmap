import type {
  RendererObject,
  TokenizerAndRendererExtension,
  TokenizerExtension,
  Tokens,
} from 'marked';

const SAFE_LINK_URL_RE = /^(?:https?:\/\/|mailto:|#|\/)/i;
const SAFE_IMAGE_URL_RE = /^(?:https?:\/\/|\/)/i;
const STRONG_NESTED_EM_RE =
  /^\*\*(?!\s)((?:[^*`\n]|`[^`\n]+`|\*(?!\*)[^*\n]+\*(?!\*))+?)(?<!\s)\*\*/;

interface ObsidianWikilinkToken extends Tokens.Generic {
  type: 'obsidianWikilink';
  raw: string;
  target: string;
  label: string;
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Handles CommonMark/marked edge cases where `**... *(italic)*:**` leaves
 * literal `**` unparsed when nested `*...*` precedes trailing punctuation.
 */
const strongNestedEmExtension: TokenizerExtension = {
  name: 'strongNestedEm',
  level: 'inline',
  start(src: string) {
    return src.indexOf('**');
  },
  tokenizer(src: string) {
    const match = STRONG_NESTED_EM_RE.exec(src);
    if (!match || !match[1].includes('*')) return undefined;

    return {
      type: 'strong',
      raw: match[0],
      text: match[1],
      tokens: this.lexer.inlineTokens(match[1]),
    };
  },
};

const obsidianWikilinkExtension: TokenizerAndRendererExtension = {
  name: 'obsidianWikilink',
  level: 'inline',
  start(src: string) {
    return src.indexOf('[[');
  },
  tokenizer(src: string): ObsidianWikilinkToken | undefined {
    const match = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(src);
    if (!match) return undefined;

    const target = match[1].trim();
    if (!target) return undefined;

    return {
      type: 'obsidianWikilink',
      raw: match[0],
      target,
      label: (match[2] ?? match[1]).trim(),
    };
  },
  renderer(token) {
    const target = escapeHtml(String(token.target ?? ''));
    const label = escapeHtml(String(token.label ?? target));

    return `<a class="internal-link" data-href="${target}" href="#${target}">${label}</a>`;
  },
};

const sharedSafeRenderer: RendererObject = {
  html({ raw }) {
    return escapeHtml(raw);
  },
  codespan({ text }) {
    return `<code class="cr-code-pill">${escapeHtml(text)}</code>`;
  },
  strong({ tokens }) {
    return `<strong class="cr-strong">${this.parser.parseInline(tokens)}</strong>`;
  },
  em({ tokens }) {
    return `<em class="cr-em">${this.parser.parseInline(tokens)}</em>`;
  },
  checkbox({ checked }) {
    return `<input type="checkbox" disabled${checked ? ' checked' : ''} /> `;
  },
  link({ href, title, tokens }) {
    return renderSafeLink(href, title, this.parser.parseInline(tokens));
  },
  image({ href, title, text }) {
    return renderSafeImage(href, title, text);
  },
  table(token) {
    const headerCells = token.header.map(cell => this.tablecell(cell)).join('');
    const headerRow = this.tablerow({ text: headerCells });
    const bodyRows = token.rows
      .map(row => this.tablerow({ text: row.map(cell => this.tablecell(cell)).join('') }))
      .join('');
    const tbody = bodyRows ? `<tbody>${bodyRows}</tbody>` : '';

    return `<div class="cr-md-table-wrap"><table><thead>${headerRow}</thead>${tbody}</table></div>\n`;
  },
};

function renderSafeLink(href: string, title: string | null | undefined, innerHtml: string): string {
  const trimmed = String(href || '').trim();
  if (!trimmed || !SAFE_LINK_URL_RE.test(trimmed)) return innerHtml;

  const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
  const targetAttr = /^https?:\/\//i.test(trimmed) ? ' target="_blank" rel="noreferrer"' : '';

  return `<a href="${escapeHtml(trimmed)}"${titleAttr}${targetAttr}>${innerHtml}</a>`;
}

function renderSafeImage(href: string, title: string | null | undefined, altText: string): string {
  const trimmed = String(href || '').trim();
  const safeAlt = escapeHtml(altText);
  if (!trimmed || !SAFE_IMAGE_URL_RE.test(trimmed)) return safeAlt;

  const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';

  return `<img src="${escapeHtml(trimmed)}" alt="${safeAlt}"${titleAttr} />`;
}

export {
  escapeHtml,
  obsidianWikilinkExtension,
  sharedSafeRenderer,
  strongNestedEmExtension,
};
