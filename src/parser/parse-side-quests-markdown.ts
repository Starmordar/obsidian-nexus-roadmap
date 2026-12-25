import type {
  ParsedBullet,
  SideQuest,
  SideQuestLifecycle,
} from '../model/roadmap-types.ts';

import { buildLinkedNotes, parseObsidianBullet } from './parse-bullet.ts';
import { hasReviewFlag, slugify } from './parse-wikilink.ts';

interface QuestLifecycleOptions {
  hasChecklist: boolean;
  done: number;
  total: number;
  archived: boolean;
}

interface ParseSideQuestsRoadmapOptions {
  markdown: string;
  sourcePath: string;
  startIndex?: number;
}

interface ParseSideQuestChecklistOptions {
  markdown: string;
  label: string;
  folderPath: string;
  sourcePath: string;
  archived: boolean;
  seqIndex: number;
}

interface DraftQuest {
  rawHeading: string;
  label: string;
  archived: boolean;
  items: ParsedBullet[];
}

const ARCHIVED_TAG_RE = /(?:^|\s)#(?:archived|archive|done|completed)(?=\s|$)/i;
const STRIP_QUEST_TAGS_RE =
  /\s*#(?:archived|archive|done|completed|required|nice_to_have|must|nice)(?=\s|$)/gi;

function computeQuestLifecycle({
  hasChecklist,
  done,
  total,
  archived,
}: QuestLifecycleOptions): SideQuestLifecycle {
  if (archived) return 'completed';
  if (!hasChecklist) return 'completed';
  if (total > 0 && done === total) return 'completed';
  if (done === 0) return 'new';

  return 'in_progress';
}

/**
 * Parses a top-level `- Side Quests/- Roadmap.md` file where each `##` / `###` section
 * represents an individual Side Quest with checklist items.
 */
function parseSideQuestsRoadmapMarkdown({
  markdown,
  sourcePath,
  startIndex = 1,
}: ParseSideQuestsRoadmapOptions): SideQuest[] {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const quests: SideQuest[] = [];
  let current: DraftQuest | null = null;
  let inCodeFence = false;

  function flushCurrentQuest() {
    if (!current) return;

    const seq = startIndex + quests.length;
    quests.push(
      buildSideQuestRecord({
        seq,
        label: current.label,
        rawHeading: current.rawHeading,
        folderPath: sourcePath,
        sourcePath,
        archived: current.archived,
        items: current.items,
      }),
    );
  }

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    const headingMatch = line.match(/^#{2,3}\s+(.+)$/);
    if (headingMatch) {
      flushCurrentQuest();
      const rawHeading = headingMatch[1].trim();
      current = {
        rawHeading,
        label: stripQuestHeading(rawHeading),
        archived: ARCHIVED_TAG_RE.test(rawHeading),
        items: [],
      };
      continue;
    }

    if (!current) continue;

    const bullet = parseObsidianBullet(line);
    if (bullet) current.items.push(bullet);
  }

  flushCurrentQuest();

  return quests;
}

/**
 * Parses a standalone Side Quest checklist file (`- Roadmap.md`)
 * inside a quest subfolder.
 */
function parseSideQuestChecklistMarkdown({
  markdown,
  label,
  folderPath,
  sourcePath,
  archived,
  seqIndex,
}: ParseSideQuestChecklistOptions): SideQuest {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const items: ParsedBullet[] = [];
  let inCodeFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    const bullet = parseObsidianBullet(line);
    if (bullet) items.push(bullet);
  }

  return buildSideQuestRecord({
    seq: seqIndex,
    label,
    rawHeading: label,
    folderPath,
    sourcePath,
    archived,
    items,
  });
}

interface BuildSideQuestRecordOptions {
  seq: number;
  label: string;
  rawHeading: string;
  folderPath: string;
  sourcePath: string;
  archived: boolean;
  items: ParsedBullet[];
}

function buildSideQuestRecord({
  seq,
  label,
  rawHeading,
  folderPath,
  sourcePath,
  archived,
  items,
}: BuildSideQuestRecordOptions): SideQuest {
  const linkedNotes = buildLinkedNotes(items);
  const total = items.length;
  const done = items.filter(item => item.done).length;
  const pct = total > 0 ? done / total : 0;
  const lifecycle = computeQuestLifecycle({ hasChecklist: true, done, total, archived });
  const needsReview =
    hasReviewFlag(label) ||
    hasReviewFlag(rawHeading) ||
    linkedNotes.some(note => note.needsReview);
  const serial = `SQ_${String(seq).padStart(2, '0')}`;

  return {
    id: `sq-${seq}-${slugify(label) || 'quest'}`,
    serial,
    label,
    folderPath,
    sourcePath,
    hasChecklist: true,
    archived,
    items,
    linkedNotes,
    needsReview,
    total,
    done,
    pct,
    lifecycle,
    x: 0,
    y: 0,
  };
}

function stripQuestHeading(rawHeading: string): string {
  return rawHeading
    .replace(STRIP_QUEST_TAGS_RE, '')
    .replace(/\s*(?:→|->)\s*\[\[[^\]]+\]\]\s*$/, '')
    .trim();
}

export {
  computeQuestLifecycle,
  parseSideQuestChecklistMarkdown,
  parseSideQuestsRoadmapMarkdown,
};
export type {
  ParseSideQuestChecklistOptions,
  ParseSideQuestsRoadmapOptions,
  QuestLifecycleOptions,
};
