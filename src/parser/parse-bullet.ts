import type { LinkedNoteGroup, ParsedBullet } from '../model/roadmap-types.ts';

import { extractBulletLinks, findColonOutsideCode } from './extract-bullet-links.ts';
import { hasReviewFlag } from './parse-wikilink.ts';

const DENSE_BULLET_MIN_LENGTH = 62;
const CHECKBOX_RE = /^[-*+]\s*\[([xX ])\]\s*(.*)$/;
const PART_TAG_RE = /^\*\(([^)]+)\)\*\s*(.*)$/;

/**
 * Parses a single Obsidian checklist bullet line (e.g. `- [x] *(Part A)* Title: details → [[Note#Heading]]`).
 * Returns null if the line is not a checklist item or has empty content.
 */
function parseObsidianBullet(rawLine: string): ParsedBullet | null {
  const trimmed = String(rawLine || '').trim();
  const checkMatch = trimmed.match(CHECKBOX_RE);
  if (!checkMatch) return null;

  return parseBulletContent(checkMatch[1].toLowerCase() === 'x', checkMatch[2]);
}

function parseBulletContent(done: boolean, rawContent: string): ParsedBullet | null {
  const initialRest = String(rawContent || '').trim();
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

function extractPartTag(text: string): { partTag: string; remainder: string } {
  const match = text.match(PART_TAG_RE);
  if (!match || !match[2].trim()) {
    return { partTag: '', remainder: text };
  }

  return { partTag: match[1].trim(), remainder: match[2].trim() };
}

function splitDenseBullet(text: string): { title: string; details: string } {
  const colonIdx = findColonOutsideCode(text);
  if (colonIdx <= 0 || text.length <= DENSE_BULLET_MIN_LENGTH) {
    return { title: text, details: '' };
  }

  return {
    title: text.slice(0, colonIdx).trim(),
    details: text.slice(colonIdx + 2).trim(),
  };
}

export { buildLinkedNotes, parseBulletContent, parseObsidianBullet };
