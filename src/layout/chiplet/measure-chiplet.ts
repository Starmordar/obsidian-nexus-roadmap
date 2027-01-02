import {
  CHIPLET_TARGET_ASPECT,
  COL_STEP,
  HUB_TAB_H,
  HUB_TOTAL_H,
  HUB_W,
  MULTI_COL_PILL_START_Y,
  PILL_ROW_GAP,
  ROW_STEP,
} from '../floorplan/constants.ts';
import type { ChipletMeasurement } from '../floorplan/types.ts';

interface MeasureChipletOptions {
  pillCount: number;
  maxCols: number;
  targetAspect?: number;
}

/**
 * Pure O(C_max) solver for PCB Domain Chiplet dimensions and column count.
 * Accounts for the stepped top tab (`HUB_TOTAL_H = 153 px`) so hubs and top
 * bus corridors never collide.
 */
function measureChiplet({
  pillCount,
  maxCols,
  targetAspect = CHIPLET_TARGET_ASPECT,
}: MeasureChipletOptions): ChipletMeasurement {
  if (pillCount <= 0) {
    return { cols: 0, rows: 0, width: HUB_W, height: HUB_TOTAL_H, hasTopFeeder: false };
  }

  const upperCols = Math.max(1, Math.min(maxCols, pillCount));
  let bestScore = Number.POSITIVE_INFINITY;
  let bestResult = evaluateChipletCols(pillCount, 1);

  for (let cols = 1; cols <= upperCols; cols++) {
    const candidate = evaluateChipletCols(pillCount, cols);
    const score = Math.abs(Math.log(candidate.width / candidate.height / targetAspect));

    if (score < bestScore - 1e-6) {
      bestScore = score;
      bestResult = candidate;
    }
  }

  return bestResult;
}

function evaluateChipletCols(pillCount: number, cols: number): ChipletMeasurement {
  const rows = Math.ceil(pillCount / cols);
  const width = HUB_W + cols * COL_STEP;
  const hasTopFeeder = cols >= 2;
  const pillsSpanH = rows * ROW_STEP - PILL_ROW_GAP;
  const topOffset = hasTopFeeder ? MULTI_COL_PILL_START_Y : HUB_TAB_H;
  const height = Math.max(HUB_TOTAL_H, topOffset + pillsSpanH);

  return { cols, rows, width, height, hasTopFeeder };
}

export { measureChiplet };
export type { MeasureChipletOptions };
