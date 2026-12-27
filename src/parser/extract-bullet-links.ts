import type { Token } from 'marked';

import type { ParsedWikilink } from '../model/roadmap-types.ts';

import { isWikilinkToken, lexInlineWithWikilinks } from './marked-utils.ts';
import { parseSingleWikilink } from './parse-wikilink.ts';

const TRAILING_ARROW_RE = /\s*(?:→|->)\s*$/;
const SEPARATOR_ONLY_RE = /^[\s·,;]*$/;

/**
 * Extracts trailing arrow-introduced wikilinks (`→ [[A]] · [[B]]`) and inline
 * prose wikilinks while ignoring wikilinks inside code spans or escaped brackets.
 */
function extractBulletLinks(rawText: string): { text: string; links: ParsedWikilink[] } {
  const tokens = lexInlineWithWikilinks(rawText);
  const { bodyTokens, trailingLinks } = stripTrailingArrowLinks(tokens);
  const inlineLinks: ParsedWikilink[] = [];

  const cleaned = bodyTokens
    .map(token => renderTokenWithoutWikilinks(token, inlineLinks))
    .join('')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*([·,;]+)\s*$/, '')
    .trim();

  return { text: cleaned, links: [...trailingLinks, ...inlineLinks] };
}

function findColonOutsideCode(text: string): number {
  return findColonInTokens(lexInlineWithWikilinks(text), 0);
}

function findColonInTokens(tokens: Token[], baseOffset: number): number {
  let offset = baseOffset;

  for (const token of tokens) {
    if (token.type === 'codespan') {
      offset += token.raw.length;
      continue;
    }

    if ('tokens' in token && Array.isArray(token.tokens) && token.tokens.length > 0) {
      const innerRaw = token.tokens.map(child => child.raw).join('');
      const innerStart = token.raw.indexOf(innerRaw);
      if (innerStart >= 0) {
        const nestedIdx = findColonInTokens(token.tokens, offset + innerStart);
        if (nestedIdx >= 0) return nestedIdx;
        offset += token.raw.length;
        continue;
      }
    }

    const relativeIdx = token.raw.indexOf(': ');
    if (relativeIdx >= 0) return offset + relativeIdx;
    offset += token.raw.length;
  }

  return -1;
}

function stripTrailingArrowLinks(tokens: Token[]): {
  bodyTokens: Token[];
  trailingLinks: ParsedWikilink[];
} {
  let cursor = tokens.length - 1;
  const reversedLinks: ParsedWikilink[] = [];

  while (cursor >= 0) {
    const token = tokens[cursor];
    if (isWikilinkToken(token)) {
      const parsed = parseSingleWikilink(token.inner);
      if (parsed) reversedLinks.push(parsed);
      cursor--;
      continue;
    }

    if (token.type === 'text' && SEPARATOR_ONLY_RE.test(token.raw)) {
      cursor--;
      continue;
    }

    break;
  }

  if (reversedLinks.length === 0 || cursor < 0) {
    return { bodyTokens: tokens, trailingLinks: [] };
  }

  const anchor = tokens[cursor];
  if (anchor.type !== 'text' || !TRAILING_ARROW_RE.test(anchor.raw)) {
    return { bodyTokens: tokens, trailingLinks: [] };
  }

  const trimmedAnchorRaw = anchor.raw.replace(TRAILING_ARROW_RE, '');
  const bodyTokens = tokens.slice(0, cursor);
  if (trimmedAnchorRaw) {
    bodyTokens.push({ ...anchor, raw: trimmedAnchorRaw, text: trimmedAnchorRaw });
  }

  return { bodyTokens, trailingLinks: reversedLinks.toReversed() };
}

function renderTokenWithoutWikilinks(token: Token, links: ParsedWikilink[]): string {
  if (isWikilinkToken(token)) {
    const parsed = parseSingleWikilink(token.inner);
    if (!parsed) return '';
    links.push(parsed);

    return parsed.alias || parsed.heading || parsed.noteName;
  }

  if ('tokens' in token && Array.isArray(token.tokens) && containsWikilink(token.tokens)) {
    const inner = token.tokens.map(child => renderTokenWithoutWikilinks(child, links)).join('');
    const delim = getWrapperDelimiter(token);

    return `${delim}${inner}${delim}`;
  }

  return token.raw;
}

function containsWikilink(tokens: Token[]): boolean {
  return tokens.some(
    token =>
      isWikilinkToken(token) ||
      ('tokens' in token && Array.isArray(token.tokens) && containsWikilink(token.tokens)),
  );
}

function getWrapperDelimiter(token: Token): string {
  if (token.type === 'strong') return token.raw.startsWith('__') ? '__' : '**';
  if (token.type === 'em') return token.raw.startsWith('_') ? '_' : '*';
  if (token.type === 'del') return '~~';

  return '';
}

export { extractBulletLinks, findColonOutsideCode };
