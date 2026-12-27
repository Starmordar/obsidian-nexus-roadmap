import type { Tokens } from 'marked';

import type { ParsedBullet, RoadmapSection, SectionPriority } from '../model/roadmap-types.ts';

import { collectChecklistEntries, lexMarkdownBlocks } from './marked-utils.ts';
import { buildLinkedNotes, parseBulletContent } from './parse-bullet.ts';
import { hasReviewFlag, slugify } from './parse-wikilink.ts';

interface ParseRoadmapMarkdownOptions {
  markdown: string;
  topicId: string;
  sourcePath: string;
}

interface DraftSection {
  rawHeading: string;
  label: string;
  priority: SectionPriority | null;
  items: ParsedBullet[];
  seenContentLine: boolean;
}

const REQUIRED_TAG_RE = /(?:^|\s)#(?:required|must)(?=\s|$)/i;
const NICE_TAG_RE = /(?:^|\s)#(?:nice_to_have|nice)(?=\s|$)/i;
const STRIP_PRIORITY_TAGS_RE = /\s*#(?:required|nice_to_have|must|nice)(?=\s|$)/gi;

/**
 * Parses a `- Roadmap.md` file into structured RoadmapSection objects using
 * marked's GFM block lexer. Supports `##`/`###` headings, `#must`/`#required`
 * and `#nice`/`#nice_to_have` tags (on headings or metadata lines, including
 * lazy blockquote continuations), nested/loose checklists, dense bullets,
 * wikilinks, and `(Review)`/`(RR)` flags.
 */
function parseRoadmapMarkdown({
  markdown,
  topicId,
  sourcePath,
}: ParseRoadmapMarkdownOptions): RoadmapSection[] {
  const sections: RoadmapSection[] = [];
  let current: DraftSection | null = null;

  function flushCurrentSection() {
    if (!current) return;
    const linkedNotes = buildLinkedNotes(current.items);
    const needsReview =
      hasReviewFlag(current.label) ||
      hasReviewFlag(current.rawHeading) ||
      linkedNotes.some(note => note.needsReview);
    const idx = sections.length;
    sections.push({
      id: `${topicId}__${idx}_${slugify(current.label) || `section-${idx + 1}`}`,
      topicId,
      label: current.label,
      rawHeading: current.rawHeading,
      priority: current.priority ?? 'required',
      sourcePath,
      items: current.items,
      linkedNotes,
      needsReview,
      x: 0,
      y: 0,
    });
  }

  for (const token of lexMarkdownBlocks(markdown)) {
    if (token.type === 'heading' && (token.depth === 2 || token.depth === 3)) {
      flushCurrentSection();
      const rawHeading = String(token.text || '').trim();
      current = {
        rawHeading,
        label: stripSectionLabel(rawHeading),
        priority: detectPriority(rawHeading),
        items: [],
        seenContentLine: false,
      };
      continue;
    }

    if (!current || token.type === 'space') continue;

    if (token.type === 'blockquote') {
      if (!current.seenContentLine && current.priority === null) {
        applyLazyBlockquotePriority(current, token.raw);
      }
      continue;
    }

    if (token.type === 'paragraph') {
      const text = String(token.text || '');
      const firstLine = text.split('\n')[0]?.trim() ?? '';
      if (!current.seenContentLine && current.priority === null) {
        const linePriority = detectPriority(firstLine);
        if (linePriority) {
          current.priority = linePriority;
          if (text.includes('\n')) current.seenContentLine = true;
          continue;
        }
      }
      current.seenContentLine = true;
      continue;
    }

    if (token.type === 'list') {
      for (const entry of collectChecklistEntries(token as Tokens.List)) {
        const bullet = parseBulletContent(entry.done, entry.text);
        if (bullet) current.items.push(bullet);
      }
    }
    current.seenContentLine = true;
  }

  flushCurrentSection();

  return sections;
}

function applyLazyBlockquotePriority(section: DraftSection, rawBlockquote: string): void {
  for (const line of String(rawBlockquote || '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('>')) continue;

    const linePriority = detectPriority(trimmed);
    if (linePriority) {
      section.priority = linePriority;
      return;
    }
    section.seenContentLine = true;
    return;
  }
}

function detectPriority(line: string): SectionPriority | null {
  if (NICE_TAG_RE.test(line)) return 'nice_to_have';
  if (REQUIRED_TAG_RE.test(line)) return 'required';

  return null;
}

function stripSectionLabel(rawHeading: string): string {
  return rawHeading
    .replace(STRIP_PRIORITY_TAGS_RE, '')
    .replace(/\s*(?:→|->)\s*\[\[[^\]]+\]\]\s*$/, '')
    .trim();
}

export { parseRoadmapMarkdown };
export type { ParseRoadmapMarkdownOptions };
