import type { Point2D, RoadmapTopic } from '../../model/roadmap-types.ts';
import { measureChiplet } from '../chiplet/measure-chiplet.ts';

import {
  CORE_RADIUS,
  HUB_CENTER_OFFSET_Y,
  KERNEL_CHIPLET_ASPECT,
  KERNEL_CORE_GAP_X,
  MIN_SPINE_HALF_W,
  REGIME_MAX_COLS,
} from './constants.ts';
import { isUnmappedStub } from './select-regime.ts';
import type { FloorplanBounds, FloorplanResult, PlacedModule, PlacedShelf } from './types.ts';

interface PlanKernelOptions {
  primaryTopics: RoadmapTopic[];
  canonicalIndexById: ReadonlyMap<string, number>;
  collapsedTopics: ReadonlySet<string>;
}

function planKernelFloorplan({
  primaryTopics,
  canonicalIndexById,
  collapsedTopics,
}: PlanKernelOptions): FloorplanResult {
  if (primaryTopics.length === 0) {
    return {
      corePos: { x: 0, y: 0 },
      spineHalfW: MIN_SPINE_HALF_W,
      modules: [],
      shelves: [],
      boardBounds: {
        minX: -CORE_RADIUS,
        maxX: CORE_RADIUS,
        minY: -CORE_RADIUS,
        maxY: CORE_RADIUS,
      },
    };
  }

  const topic = primaryTopics[0];
  const isCollapsed = collapsedTopics.has(topic.id);
  const realized = measureChiplet({
    pillCount: isCollapsed ? 0 : topic.sections.length,
    maxCols: REGIME_MAX_COLS.KERNEL,
    targetAspect: KERNEL_CHIPLET_ASPECT,
  });

  const rawChipletLeft = CORE_RADIUS + KERNEL_CORE_GAP_X;
  const rawMinX = -CORE_RADIUS;
  const rawMaxX = rawChipletLeft + realized.width;
  const rawMinY = Math.min(HUB_CENTER_OFFSET_Y - CORE_RADIUS, 0);
  const rawMaxY = Math.max(HUB_CENTER_OFFSET_Y + CORE_RADIUS, realized.height);
  const shiftX = Math.round(-(rawMinX + rawMaxX) / 2);
  const shiftY = Math.round(-(rawMinY + rawMaxY) / 2);

  const corePos: Point2D = { x: shiftX, y: HUB_CENTER_OFFSET_Y + shiftY };
  const mod: PlacedModule = {
    topic,
    canonicalIndex: canonicalIndexById.get(topic.id) ?? 0,
    wing: 'east',
    halfPlane: 'north',
    shelfIndex: 0,
    slotIndex: 0,
    originX: rawChipletLeft + shiftX,
    originY: shiftY,
    width: realized.width,
    height: realized.height,
    cols: realized.cols,
    rows: realized.rows,
    isCollapsed,
    isStub: isUnmappedStub(topic),
  };

  return {
    corePos,
    spineHalfW: MIN_SPINE_HALF_W,
    modules: [mod],
    shelves: [],
    boardBounds: {
      minX: rawMinX + shiftX,
      maxX: rawMaxX + shiftX,
      minY: rawMinY + shiftY,
      maxY: rawMaxY + shiftY,
    },
  };
}

function computeFloorplanBounds(
  corePos: Point2D,
  modules: readonly PlacedModule[],
  shelves: readonly PlacedShelf[],
): FloorplanBounds {
  let minX = corePos.x - CORE_RADIUS;
  let maxX = corePos.x + CORE_RADIUS;
  let minY = corePos.y - CORE_RADIUS;
  let maxY = corePos.y + CORE_RADIUS;

  for (const mod of modules) {
    if (mod.originX < minX) minX = mod.originX;
    if (mod.originX + mod.width > maxX) maxX = mod.originX + mod.width;
    const topAllowance = mod.wing === 'west' && shelves.length === 0 ? 24 : 0;
    if (mod.originY - topAllowance < minY) minY = mod.originY - topAllowance;
    if (mod.originY + mod.height > maxY) maxY = mod.originY + mod.height;
  }

  for (const shelf of shelves) {
    if (shelf.corridorTopY < minY) minY = shelf.corridorTopY;
  }

  return { minX, maxX, minY, maxY };
}

export { computeFloorplanBounds, planKernelFloorplan };
export type { PlanKernelOptions };
