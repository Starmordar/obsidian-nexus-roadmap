import type { SideQuest } from '../../model/roadmap-types.ts';
import {
  QUEST_ACTIVE_ROW_STEP,
  QUEST_COMPLETED_ROW_STEP,
  QUEST_GROUP_DIVIDER_X,
  QUEST_GROUP_DIVIDER_Y,
} from '../floorplan/constants.ts';

import { QUEST_BOTTOM_EXTENT, QUEST_COMPLETED_TOP_EXTENT } from './quest-footprint.ts';

interface PositionedQuest {
  quest: SideQuest;
  x: number;
  y: number;
}

interface ComputeQuestGridOptions {
  active: readonly SideQuest[];
  completed: readonly SideQuest[];
  maxCols: number;
  colStep: number;
}

/**
 * Computes staggered honeycomb (or compact single-row) coordinates for active and
 * completed side quests using an adaptive `colStep` guaranteed wider than the widest
 * rendered title banner plus horizontal margin.
 */
function computeQuestGridPositions({
  active,
  completed,
  maxCols,
  colStep,
}: ComputeQuestGridOptions): PositionedQuest[] {
  const total = active.length + completed.length;

  if (active.length > 0 && completed.length > 0 && total <= maxCols && total <= 10) {
    return buildSingleRowPair({ active, completed, colStep });
  }

  const out: PositionedQuest[] = [];
  let nextStartY = 0;

  if (active.length > 0) {
    const activeRows = appendHoneycombGroup({
      out,
      quests: active,
      maxCols,
      colStep,
      rowStep: QUEST_ACTIVE_ROW_STEP,
      startY: 0,
    });
    const lastActiveCenterY = (activeRows - 1) * QUEST_ACTIVE_ROW_STEP;
    nextStartY =
      lastActiveCenterY + QUEST_BOTTOM_EXTENT + QUEST_GROUP_DIVIDER_Y + QUEST_COMPLETED_TOP_EXTENT;
  }

  if (completed.length > 0) {
    appendHoneycombGroup({
      out,
      quests: completed,
      maxCols,
      colStep,
      rowStep: QUEST_COMPLETED_ROW_STEP,
      startY: nextStartY,
    });
  }

  return out;
}

function buildSingleRowPair({
  active,
  completed,
  colStep,
}: {
  active: readonly SideQuest[];
  completed: readonly SideQuest[];
  colStep: number;
}): PositionedQuest[] {
  const out: PositionedQuest[] = [];
  let cursorX = 0;

  for (const quest of active) {
    out.push({ quest, x: cursorX, y: 0 });
    cursorX += colStep;
  }

  cursorX += QUEST_GROUP_DIVIDER_X;

  for (const quest of completed) {
    out.push({ quest, x: cursorX, y: 0 });
    cursorX += colStep;
  }

  return out;
}

function appendHoneycombGroup({
  out,
  quests,
  maxCols,
  colStep,
  rowStep,
  startY,
}: {
  out: PositionedQuest[];
  quests: readonly SideQuest[];
  maxCols: number;
  colStep: number;
  rowStep: number;
  startY: number;
}): number {
  const rows = Math.ceil(quests.length / maxCols);

  for (let r = 0; r < rows; r++) {
    const rowItems = quests.slice(r * maxCols, (r + 1) * maxCols);
    const staggerX = r % 2 === 1 ? colStep / 2 : 0;
    const rowWidth = (rowItems.length - 1) * colStep;
    const rowStartX = -rowWidth / 2 + staggerX;
    const y = startY + r * rowStep;

    for (let c = 0; c < rowItems.length; c++) {
      out.push({ quest: rowItems[c], x: rowStartX + c * colStep, y });
    }
  }

  return rows;
}

export { computeQuestGridPositions };
export type { ComputeQuestGridOptions, PositionedQuest };
