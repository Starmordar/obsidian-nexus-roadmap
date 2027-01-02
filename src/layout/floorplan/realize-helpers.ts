import { measureChiplet } from '../chiplet/measure-chiplet.ts';

import { CHIPLET_TARGET_ASPECT, MODULE_GAP_X } from './constants.ts';
import { isUnmappedStub } from './select-regime.ts';
import type { HalfPlane, PlacedModule, StructuralModule, WingSide } from './types.ts';

function measureRealizedItems(
  items: readonly StructuralModule[],
  collapsedTopics: ReadonlySet<string>,
  maxCols: number,
) {
  return items.map(struct => {
    const isCollapsed = collapsedTopics.has(struct.topic.id);
    const measure = measureChiplet({
      pillCount: isCollapsed ? 0 : struct.topic.sections.length,
      maxCols,
      targetAspect: CHIPLET_TARGET_ASPECT,
    });

    return { struct, measure, isCollapsed };
  });
}

function placeShelfModulesX({
  measured,
  wing,
  halfPlane,
  shelfIndex,
  hubTopY,
  spineHalfW,
}: {
  measured: ReturnType<typeof measureRealizedItems>;
  wing: WingSide;
  halfPlane: HalfPlane;
  shelfIndex: number;
  hubTopY: number;
  spineHalfW: number;
}): PlacedModule[] {
  const result: PlacedModule[] = [];
  let cursorX = wing === 'east' ? spineHalfW : -spineHalfW;

  for (let slotIndex = 0; slotIndex < measured.length; slotIndex++) {
    const { struct, measure, isCollapsed } = measured[slotIndex];
    const originX = wing === 'east' ? cursorX : cursorX - measure.width;

    result.push({
      topic: struct.topic,
      canonicalIndex: struct.canonicalIndex,
      wing,
      halfPlane,
      shelfIndex,
      slotIndex,
      originX,
      originY: hubTopY,
      width: measure.width,
      height: measure.height,
      cols: measure.cols,
      rows: measure.rows,
      isCollapsed,
      isStub: isUnmappedStub(struct.topic),
    });

    cursorX = wing === 'east' ? originX + measure.width + MODULE_GAP_X : originX - MODULE_GAP_X;
  }

  return result;
}

export { measureRealizedItems, placeShelfModulesX };
