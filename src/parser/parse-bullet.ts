import type {
  LinkedNoteGroup,
  ParsedBullet,
  ParsedWikilink,
} from '../model/roadmap-types.ts';

import { hasReviewFlag, parseSingleWikilink } from './parse-wikilink.ts';

const DENSE_BULLET_MIN_LENGTH = 62;
const CHECKBOX_RE = /^-\s*\[([xX ])\]\s*(.*)$/;
const TRAILING_LINKS_RE = /\s*(?:→|->)\s*((?:\[\[[^\]]+\]\](?:\s*[·,;]\s*|\s+)*)+)$/;
const INLINE_LINK_RE = /(?:→|->)?\s*\[\[([^\]]+)\]\]/g;
const PART_TAG_RE = /^\*\(([^)]+)\)\*\s*(.*)$/;

/**
 * Parses a single Obsidian checklist bullet line (e.g. `- [x] *(Part A)* Title: details → [[Note#Heading]]`).
 * Returns null if the line is not a checklist item or has empty content.
 */
function parseObsidianBullet(rawLine: string): ParsedBullet | null {
  const trimmed = String(rawLine || '').trim();
  const checkMatch = trimmed.match(CHECKBOX_RE);
  if (!checkMatch) return null;

  const done = checkMatch[1].toLowerCase() === 'x';
  const initialRest = checkMatch[2].trim();
  if (!initialRest) return null;

  const { text: strippedText, links } = extractBulletLinks(initialRest);
  const content = strippedText || (links.length > 0 ? links[0].alias || links[0].noteName : '');
  if (!content) return null;

  const { partTag, remainder } = extractPartTag(content);
  const { title, details } = splitDenseBullet(remainder);

  return {
    done,
    partTag,
    title,
    details,
    isDense: details.length > 0,
    links,
  };
}

function buildLinkedNotes(
  items: ParsedBullet[],
  freeformNotes: string[] = [],
): LinkedNoteGroup[] {
  const groupByPath = new Map<string, LinkedNoteGroup>();

  function ensureGroup(notePath: string, noteName?: string): LinkedNoteGroup {
    const key = notePath.trim();
    const existing = groupByPath.get(key);
    if (existing) return existing;

    const segments = key.split('/');
    const displayName = (noteName || segments[segments.length - 1] || key).trim();
    const group: LinkedNoteGroup = {
      notePath: key,
      noteName: displayName,
      needsReview: hasReviewFlag(displayName) || hasReviewFlag(key),
      references: [],
    };
    groupByPath.set(key, group);

    return group;
  }

  for (const item of items) {
    for (const link of item.links) {
      const group = ensureGroup(link.notePath, link.noteName);
      group.references.push({
        heading: link.heading,
        alias: link.alias,
        itemTitle: item.title,
        done: item.done,
        linkTarget: link.linkTarget,
      });
    }
  }

  for (const note of freeformNotes) {
    if (note.trim()) ensureGroup(note.trim());
  }

  return Array.from(groupByPath.values());
}

function extractBulletLinks(rawText: string): { text: string; links: ParsedWikilink[] } {
  const links: ParsedWikilink[] = [];
  let rest = rawText;

  // 1. Extract trailing wikilink block introduced by `→` or `->`
  const trailingMatch = rest.match(TRAILING_LINKS_RE);
  if (trailingMatch) {
    const trailingSegment = trailingMatch[1];
    trailingSegment.replace(/\[\[([^\]]+)\]\]/g, (_, inner: string) => {
      const parsed = parseSingleWikilink(inner);
      if (parsed) links.push(parsed);
      return '';
    });
    rest = rest.slice(0, trailingMatch.index).trim();
  }

  // 2. Extract any remaining inline [[...]] wikilinks inside prose
  const cleaned = rest
    .replace(INLINE_LINK_RE, (fullMatch, inner: string, offset: number, src: string) => {
      const parsed = parseSingleWikilink(inner);
      if (parsed) links.push(parsed);

      const after = src.slice(offset + fullMatch.length).trim();
      const isTrailingArrow = /^(?:→|->)/.test(fullMatch.trim()) && (!after || /^[·,;]+$/.test(after));
      if (isTrailingArrow) return '';

      const display = parsed ? parsed.alias || parsed.heading || parsed.noteName : '';
      return display ? ` ${display}` : '';
    })
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*([·,;]+)\s*$/, '')
    .trim();

  return { text: cleaned, links };
}

function extractPartTag(text: string): { partTag: string; remainder: string } {
  const match = text.match(PART_TAG_RE);
  if (!match || !match[2].trim()) {
    return { partTag: '', remainder: text };
  }

  return {
    partTag: match[1].trim(),
    remainder: match[2].trim(),
  };
}

function splitDenseBullet(text: string): { title: string; details: string } {
  const colonIdx = findColonOutsideBackticks(text);
  const isDense = colonIdx > 0 && text.length > DENSE_BULLET_MIN_LENGTH;
  if (!isDense) {
    return { title: text, details: '' };
  }

  return {
    title: text.slice(0, colonIdx).trim(),
    details: text.slice(colonIdx + 2).trim(),
  };
}

function findColonOutsideBackticks(text: string): number {
  let inCode = false;

  for (let i = 0; i < text.length - 1; i++) {
    if (text[i] === '`') {
      inCode = !inCode;
      continue;
    }

    if (!inCode && text[i] === ':' && text[i + 1] === ' ') {
      return i;
    }
  }

  return -1;
}

export { buildLinkedNotes, parseObsidianBullet };
