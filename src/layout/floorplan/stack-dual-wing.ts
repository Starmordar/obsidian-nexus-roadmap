import { DUAL_WING_GAP_Y } from './constants.ts';
import { measureRealizedItems } from './realize-helpers.ts';
import { isUnmappedStub } from './select-regime.ts';
import type { PlacedModule, StructuralModule, WingSide } from './types.ts';

/**
 * Stacks up to 3 modules vertically on one wing for the `DUAL_WING` regime.
 */
function stackDualWingSide(
  items: readonly StructuralModule[],
  wing: WingSide,
  spineHalfW: number,
  collapsedTopics: ReadonlySet<string>,
  maxCols: number,
): PlacedModule[] {
  if (items.length === 0) return [];

  const measured = measureRealizedItems(items, collapsedTopics, maxCols);
  const totalHeight =
    measured.reduce((sum, entry) => sum + entry.measure.height, 0) +
    Math.max(0, measured.length - 1) * DUAL_WING_GAP_Y;

  let cursorY = Math.round(-totalHeight / 2);
  const placed: PlacedModule[] = [];

  for (let i = 0; i < measured.length; i++) {
    const { struct, measure, isCollapsed } = measured[i];
    const originX = wing === 'east' ? spineHalfW : -spineHalfW - measure.width;

    placed.push({
      topic: struct.topic,
      canonicalIndex: struct.canonicalIndex,
      wing,
      halfPlane: cursorY + measure.height / 2 < 0 ? 'north' : 'south',
      shelfIndex: i,
      slotIndex: 0,
      originX,
      originY: cursorY,
      width: measure.width,
      height: measure.height,
      cols: measure.cols,
      rows: measure.rows,
      isCollapsed,
      isStub: isUnmappedStub(struct.topic),
    });

    cursorY += measure.height + DUAL_WING_GAP_Y;
  }

  return placed;
}

export { stackDualWingSide };
