import type {
  ParsedBullet,
  RoadmapSection,
  SectionPriority,
} from '../model/roadmap-types.ts';

import { buildLinkedNotes, parseObsidianBullet } from './parse-bullet.ts';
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
 * Parses a `- Roadmap.md` file into structured RoadmapSection objects.
 * Supports `##`/`###` headings, `#must`/`#required` and `#nice`/`#nice_to_have` tags
 * (on the heading or on the immediate metadata line below), dense bullets, wikilinks,
 * and `(Review)` / `(RR)` flags.
 */
function parseRoadmapMarkdown({
  markdown,
  topicId,
  sourcePath,
}: ParseRoadmapMarkdownOptions): RoadmapSection[] {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const sections: RoadmapSection[] = [];
  let current: DraftSection | null = null;
  let inCodeFence = false;

  function flushCurrentSection() {
    if (!current) return;

    const priority: SectionPriority = current.priority ?? 'required';
    const linkedNotes = buildLinkedNotes(current.items);
    const needsReview =
      hasReviewFlag(current.label) ||
      hasReviewFlag(current.rawHeading) ||
      linkedNotes.some(note => note.needsReview);

    const idx = sections.length;
    const baseSlug = slugify(current.label) || `section-${idx + 1}`;
    sections.push({
      id: `${topicId}__${idx}_${baseSlug}`,
      topicId,
      label: current.label,
      rawHeading: current.rawHeading,
      priority,
      sourcePath,
      items: current.items,
      linkedNotes,
      needsReview,
      x: 0,
      y: 0,
    });
  }

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    const headingMatch = line.match(/^#{2,3}\s+(.+)$/);
    if (headingMatch) {
      flushCurrentSection();
      const rawHeading = headingMatch[1].trim();
      current = {
        rawHeading,
        label: stripSectionLabel(rawHeading),
        priority: detectPriority(rawHeading),
        items: [],
        seenContentLine: false,
      };
      continue;
    }

    if (!current) continue;

    const trimmed = line.trim();
    if (!trimmed) continue;

    // Allow priority tag on the immediate line below the heading if omitted from heading
    const canReadMetaTag = !current.seenContentLine && current.priority === null;
    if (canReadMetaTag && !trimmed.startsWith('- [')) {
      const linePriority = detectPriority(trimmed);
      if (linePriority) {
        current.priority = linePriority;
        continue;
      }
    }

    const bullet = parseObsidianBullet(line);
    if (bullet) {
      current.seenContentLine = true;
      current.items.push(bullet);
    } else if (!trimmed.startsWith('>')) {
      current.seenContentLine = true;
    }
  }

  flushCurrentSection();

  return sections;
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
