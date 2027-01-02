import type { SideQuest } from '../../model/roadmap-types.ts';
import type { AABB } from '../geometry/hub-bounds.ts';

interface QuestVisualExtents {
  pillWidth: number;
  halfWidth: number;
  topExtent: number;
  bottomExtent: number;
}

const MAX_QUEST_PILL_CHARS = 30;
const QUEST_PILL_MIN_W = 132;
const QUEST_PILL_CHAR_W = 6.8;
const QUEST_PILL_PAD_X = 26;
const QUEST_PILL_STROKE_PAD = 2;
const QUEST_HALO_HALF_W = 66;
const QUEST_ACTIVE_TOP_EXTENT = 64;
const QUEST_COMPLETED_TOP_EXTENT = 40;
const QUEST_BOTTOM_EXTENT = 65;

function formatQuestPillLabel(label: string): string {
  return label.length <= MAX_QUEST_PILL_CHARS
    ? label
    : `${label.slice(0, MAX_QUEST_PILL_CHARS - 1).trimEnd()}…`;
}

function getQuestLabelPillWidth(label: string): number {
  const displayLabel = formatQuestPillLabel(label);
  return Math.max(QUEST_PILL_MIN_W, Math.round(displayLabel.length * QUEST_PILL_CHAR_W + QUEST_PILL_PAD_X));
}

/**
 * Exact rendered visual footprint around a side quest's `(x, y)` anchor,
 * covering its dynamic bottom title banner, active top progress/NEW chip,
 * halo sparkles, and upper-right REVIEW badge.
 */
function getQuestVisualExtents(
  quest: Pick<SideQuest, 'label' | 'lifecycle' | 'needsReview'>,
): QuestVisualExtents {
  const pillWidth = getQuestLabelPillWidth(quest.label);
  const halfWidth = Math.max(Math.ceil(pillWidth / 2) + QUEST_PILL_STROKE_PAD, QUEST_HALO_HALF_W);
  const topExtent =
    quest.lifecycle === 'completed' ? QUEST_COMPLETED_TOP_EXTENT : QUEST_ACTIVE_TOP_EXTENT;

  return {
    pillWidth,
    halfWidth,
    topExtent,
    bottomExtent: QUEST_BOTTOM_EXTENT,
  };
}

function getQuestVisualBounds(
  quest: Pick<SideQuest, 'x' | 'y' | 'label' | 'lifecycle' | 'needsReview'>,
): AABB {
  const { halfWidth, topExtent, bottomExtent } = getQuestVisualExtents(quest);

  return {
    left: quest.x - halfWidth,
    right: quest.x + halfWidth,
    top: quest.y - topExtent,
    bottom: quest.y + bottomExtent,
  };
}

export {
  MAX_QUEST_PILL_CHARS,
  QUEST_ACTIVE_TOP_EXTENT,
  QUEST_BOTTOM_EXTENT,
  QUEST_COMPLETED_TOP_EXTENT,
  formatQuestPillLabel,
  getQuestLabelPillWidth,
  getQuestVisualBounds,
  getQuestVisualExtents,
};
export type { QuestVisualExtents };
