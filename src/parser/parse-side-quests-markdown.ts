import type { Tokens } from 'marked';

import type { ParsedBullet, SideQuest } from '../model/roadmap-types.ts';

import { buildSideQuestRecord, computeQuestLifecycle } from './build-side-quest.ts';
import type { QuestLifecycleOptions } from './build-side-quest.ts';
import { collectChecklistEntries, lexMarkdownBlocks } from './marked-utils.ts';
import { parseBulletContent } from './parse-bullet.ts';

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

/**
 * Parses a top-level `- Side Quests/- Roadmap.md` file where each `##`/`###`
 * heading defines an individual Side Quest with its checklist items.
 */
function parseSideQuestsRoadmapMarkdown({
  markdown,
  sourcePath,
  startIndex = 1,
}: ParseSideQuestsRoadmapOptions): SideQuest[] {
  const tokens = lexMarkdownBlocks(markdown);
  const quests: SideQuest[] = [];
  let current: DraftQuest | null = null;

  function flushCurrentQuest() {
    if (!current) return;

    quests.push(
      buildSideQuestRecord({
        seq: startIndex + quests.length,
        label: current.label,
        rawHeading: current.rawHeading,
        folderPath: sourcePath,
        sourcePath,
        archived: current.archived,
        items: current.items,
      }),
    );
  }

  for (const token of tokens) {
    if (token.type === 'heading' && (token.depth === 2 || token.depth === 3)) {
      flushCurrentQuest();
      const rawHeading = String(token.text || '').trim();
      current = {
        rawHeading,
        label: stripQuestHeading(rawHeading),
        archived: ARCHIVED_TAG_RE.test(rawHeading),
        items: [],
      };
      continue;
    }

    if (current && token.type === 'list') {
      current.items.push(...parseListBullets(token as Tokens.List));
    }
  }

  flushCurrentQuest();

  return quests;
}

/**
 * Parses a standalone Side Quest checklist file (`- Roadmap.md`) inside a quest subfolder.
 */
function parseSideQuestChecklistMarkdown({
  markdown,
  label,
  folderPath,
  sourcePath,
  archived,
  seqIndex,
}: ParseSideQuestChecklistOptions): SideQuest {
  const items: ParsedBullet[] = [];

  for (const token of lexMarkdownBlocks(markdown)) {
    if (token.type === 'list') {
      items.push(...parseListBullets(token as Tokens.List));
    }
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

function parseListBullets(list: Tokens.List): ParsedBullet[] {
  const bullets: ParsedBullet[] = [];

  for (const entry of collectChecklistEntries(list)) {
    const bullet = parseBulletContent(entry.done, entry.text);
    if (bullet) bullets.push(bullet);
  }

  return bullets;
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
