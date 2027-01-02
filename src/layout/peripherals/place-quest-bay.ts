import type {
  LayoutQuestGuide,
  LayoutSilkscreenZone,
  Point2D,
  SideQuest,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import {
  CORE_RADIUS,
  QUEST_BAY_GAP_Y,
  QUEST_COL_GAP_X,
  QUEST_MIN_COL_STEP,
  QUEST_ZONE_BOTTOM_PAD,
  QUEST_ZONE_SIDE_PAD,
  QUEST_ZONE_TOP_PAD,
} from '../floorplan/constants.ts';
import type { FloorplanBounds } from '../floorplan/types.ts';
import type { AABB } from '../geometry/hub-bounds.ts';

import { computeQuestGridPositions } from './pack-quest-grid.ts';
import type { PositionedQuest } from './pack-quest-grid.ts';
import { getQuestVisualExtents } from './quest-footprint.ts';

interface PlaceSideQuestBayOptions {
  sideQuests: SideQuest[];
  canonicalIndexById: ReadonlyMap<string, number>;
  corePos: Point2D;
  boardBounds: FloorplanBounds;
  theme: GraphTheme;
}

interface SideQuestBayResult {
  silkscreenZone: LayoutSilkscreenZone | null;
  questGuides: LayoutQuestGuide[];
}

/**
 * Places Side Quests in a dedicated North Honeycomb Auxiliary Bay above the Motherboard
 * sized from true rendered banner/badge widths with generous header clearance.
 */
function placeNorthQuestBay({
  sideQuests,
  canonicalIndexById,
  corePos,
  boardBounds,
  theme,
}: PlaceSideQuestBayOptions): SideQuestBayResult {
  if (sideQuests.length === 0) return { silkscreenZone: null, questGuides: [] };

  const active = sortQuestGroup(sideQuests.filter(q => q.lifecycle !== 'completed'), canonicalIndexById);
  const completed = sortQuestGroup(sideQuests.filter(q => q.lifecycle === 'completed'), canonicalIndexById);

  const maxHalfW = Math.max(...sideQuests.map(q => getQuestVisualExtents(q).halfWidth));
  const colStep = Math.max(QUEST_MIN_COL_STEP, maxHalfW * 2 + QUEST_COL_GAP_X);
  const boardW = Math.max(720, boardBounds.maxX - boardBounds.minX);
  const maxCols = Math.min(12, Math.max(Math.min(sideQuests.length, 4), Math.floor(boardW / colStep)));

  const localPositions = computeQuestGridPositions({ active, completed, maxCols, colStep });
  const localBox = measureQuestVisualBox(localPositions);
  const bayBottomTargetY = Math.min(
    boardBounds.minY - QUEST_BAY_GAP_Y,
    corePos.y - CORE_RADIUS - QUEST_BAY_GAP_Y,
  );
  const shiftX = Math.round(-(localBox.left + localBox.right) / 2);
  const shiftY = Math.round(bayBottomTargetY - localBox.bottom);

  for (const entry of localPositions) {
    entry.quest.x = Math.round(entry.x + shiftX);
    entry.quest.y = Math.round(entry.y + shiftY);
  }

  const bayMinX = Math.round(localBox.left + shiftX);
  const bayMaxX = Math.round(localBox.right + shiftX);
  const bayMinY = Math.round(localBox.top + shiftY);
  const bayMaxY = Math.round(localBox.bottom + shiftY);

  const zoneX = bayMinX - QUEST_ZONE_SIDE_PAD;
  const zoneY = bayMinY - QUEST_ZONE_TOP_PAD;
  const zoneW = bayMaxX - bayMinX + QUEST_ZONE_SIDE_PAD * 2;
  const zoneH = bayMaxY - bayMinY + QUEST_ZONE_TOP_PAD + QUEST_ZONE_BOTTOM_PAD;

  const silkscreenZone: LayoutSilkscreenZone = {
    id: 'zone-aux-side-quests',
    label: 'AUX // SIDE QUESTS',
    x: zoneX,
    y: zoneY,
    width: zoneW,
    height: zoneH,
    color: theme.palette.canvas.outerOrbit,
    dashed: true,
  };

  return {
    silkscreenZone,
    questGuides: [{ kind: 'rail', x1: zoneX, x2: zoneX + zoneW, y: zoneY + zoneH + 14 }],
  };
}

function sortQuestGroup(
  quests: readonly SideQuest[],
  canonicalIndexById: ReadonlyMap<string, number>,
): SideQuest[] {
  return quests.toSorted((a, b) => {
    const orderA = a.relatedTopicId
      ? (canonicalIndexById.get(a.relatedTopicId) ?? Number.POSITIVE_INFINITY)
      : Number.POSITIVE_INFINITY;
    const orderB = b.relatedTopicId
      ? (canonicalIndexById.get(b.relatedTopicId) ?? Number.POSITIVE_INFINITY)
      : Number.POSITIVE_INFINITY;
    if (orderA !== orderB) return orderA - orderB;

    return a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });
  });
}

function measureQuestVisualBox(positions: readonly PositionedQuest[]): AABB {
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;

  for (const entry of positions) {
    const { halfWidth, topExtent, bottomExtent } = getQuestVisualExtents(entry.quest);
    if (entry.x - halfWidth < left) left = entry.x - halfWidth;
    if (entry.x + halfWidth > right) right = entry.x + halfWidth;
    if (entry.y - topExtent < top) top = entry.y - topExtent;
    if (entry.y + bottomExtent > bottom) bottom = entry.y + bottomExtent;
  }

  return { left, right, top, bottom };
}

export { placeNorthQuestBay };
export type { PlaceSideQuestBayOptions, SideQuestBayResult };
