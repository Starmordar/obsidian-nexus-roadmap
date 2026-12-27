import { Marked } from 'marked';
import type { Token, TokenizerExtension, Tokens } from 'marked';

interface WikilinkToken extends Tokens.Generic {
  type: 'wikilink';
  raw: string;
  inner: string;
}

const wikilinkExtension: TokenizerExtension = {
  name: 'wikilink',
  level: 'inline',
  start(src: string) {
    return src.indexOf('[[');
  },
  tokenizer(src: string): WikilinkToken | undefined {
    const match = /^\[\[([^\]]+)\]\]/.exec(src);
    if (!match) return undefined;

    return {
      type: 'wikilink',
      raw: match[0],
      inner: match[1],
    };
  },
};

const markdownLexer = new Marked({
  gfm: true,
  extensions: [wikilinkExtension],
});

/**
 * Removes optional leading YAML frontmatter (`--- ... ---`) so horizontal-rule
 * fences are never misparsed as Setext headings by the Markdown lexer.
 */
function stripYamlFrontmatter(content: string): string {
  const normalized = String(content || '').replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) return normalized;

  const endIdx = normalized.indexOf('\n---', 4);
  if (endIdx === -1) return normalized;

  const afterFence = normalized.slice(endIdx + 4);
  if (afterFence.length > 0 && !afterFence.startsWith('\n')) return normalized;

  return afterFence.replace(/^\n/, '');
}

function lexMarkdownBlocks(markdown: string): Token[] {
  const normalized = stripYamlFrontmatter(markdown);

  return markdownLexer.lexer(normalized);
}

function lexInlineWithWikilinks(text: string): Token[] {
  return markdownLexer.Lexer.lexInline(String(text || ''), markdownLexer.defaults);
}

function isWikilinkToken(token: Token): token is WikilinkToken {
  return token.type === 'wikilink' && typeof token.inner === 'string';
}

interface RawChecklistEntry {
  done: boolean;
  text: string;
}

/**
 * Recursively collects all GFM task-list items (`- [x]` / `- [ ]`) from a
 * marked `Tokens.List`, including nested sub-lists, while ignoring code blocks
 * and non-task bullets.
 */
function collectChecklistEntries(list: Tokens.List): RawChecklistEntry[] {
  const entries: RawChecklistEntry[] = [];

  for (const item of list.items) {
    if (item.task) {
      const ownText = extractListItemOwnText(item);
      if (ownText) {
        entries.push({ done: Boolean(item.checked), text: ownText });
      }
    }

    for (const child of item.tokens) {
      if (child.type === 'list') {
        entries.push(...collectChecklistEntries(child as Tokens.List));
      }
    }
  }

  return entries;
}

function extractListItemOwnText(item: Tokens.ListItem): string {
  const parts: string[] = [];

  for (const child of item.tokens) {
    if (child.type === 'checkbox' || child.type === 'space') continue;
    if (child.type === 'list' || child.type === 'code' || child.type === 'blockquote') continue;

    if (child.type === 'paragraph' || child.type === 'text') {
      const rawText = String(child.text || '').replace(/^\[[xX ]\]\s+/, '');
      const normalized = rawText.replace(/\s*\n\s*/g, ' ').trim();
      if (normalized) parts.push(normalized);
    }
  }

  return parts.join(' ').trim();
}

export {
  collectChecklistEntries,
  isWikilinkToken,
  lexInlineWithWikilinks,
  lexMarkdownBlocks,
  stripYamlFrontmatter,
};
export type { RawChecklistEntry, WikilinkToken };
