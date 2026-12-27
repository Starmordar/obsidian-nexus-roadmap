import type {
  ParsedBullet,
  SideQuest,
  SideQuestLifecycle,
} from '../model/roadmap-types.ts';

import { buildLinkedNotes } from './parse-bullet.ts';
import { hasReviewFlag, slugify } from './parse-wikilink.ts';

interface QuestLifecycleOptions {
  hasChecklist: boolean;
  done: number;
  total: number;
  archived: boolean;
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

function computeQuestLifecycle({
  hasChecklist,
  done,
  total,
  archived,
}: QuestLifecycleOptions): SideQuestLifecycle {
  if (archived || !hasChecklist) return 'completed';
  if (total > 0 && done === total) return 'completed';
  if (done === 0) return 'new';

  return 'in_progress';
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

export { buildSideQuestRecord, computeQuestLifecycle };
export type { BuildSideQuestRecordOptions, QuestLifecycleOptions };
