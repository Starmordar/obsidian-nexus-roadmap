import type { Point2D, RoadmapTopic } from '../../model/roadmap-types.ts';

import { REGIME_MAX_COLS } from './constants.ts';
import {
  assignWingShelves,
  computeBilateralSpineHalfW,
  packWingShelves,
} from './pack-shelves.ts';
import { computeFloorplanBounds, planKernelFloorplan } from './plan-kernel.ts';
import { realizeWingShelves } from './realize-shelves.ts';
import { stackDualWingSide } from './stack-dual-wing.ts';
import type { CleanSlateRegime, FloorplanResult } from './types.ts';
import {
  balanceIntoWings,
  buildStructuralModules,
  selectOptimalWingWidth,
} from './wing-sizing.ts';

interface PlanFloorplanOptions {
  regime: CleanSlateRegime;
  primaryTopics: RoadmapTopic[];
  canonicalIndexById: ReadonlyMap<string, number>;
  collapsedTopics: ReadonlySet<string>;
  extraAuxHeight?: number;
}

/**
 * Executes macro Silicon Floorplan placement across all four regimes (`KERNEL`,
 * `DUAL_WING`, `QUAD_DIE`, `BACKPLANE`) using Two-Phase Anchor-Stable Floorplanning
 * so collapsing or editing domains never reshuffles wings, quadrants, or shelf order.
 */
function planSiliconFloorplan({
  regime,
  primaryTopics,
  canonicalIndexById,
  collapsedTopics,
  extraAuxHeight = 0,
}: PlanFloorplanOptions): FloorplanResult {
  if (regime === 'KERNEL') {
    return planKernelFloorplan({ primaryTopics, canonicalIndexById, collapsedTopics });
  }

  if (regime === 'DUAL_WING') {
    return planDualWingFloorplan({ primaryTopics, canonicalIndexById, collapsedTopics });
  }

  return planBilateralFloorplan({
    regime,
    primaryTopics,
    canonicalIndexById,
    collapsedTopics,
    extraAuxHeight,
  });
}

function planDualWingFloorplan({
  primaryTopics,
  canonicalIndexById,
  collapsedTopics,
}: Omit<PlanFloorplanOptions, 'regime' | 'extraAuxHeight'>): FloorplanResult {
  const corePos: Point2D = { x: 0, y: 0 };
  const spineHalfW = 132;
  const maxCols = REGIME_MAX_COLS.DUAL_WING;

  const structural = buildStructuralModules(primaryTopics, canonicalIndexById, maxCols);
  const { east, west } = balanceIntoWings(structural, 3);

  const modules = [
    ...stackDualWingSide(east, 'east', spineHalfW, collapsedTopics, maxCols),
    ...stackDualWingSide(west, 'west', spineHalfW, collapsedTopics, maxCols),
  ];

  return {
    corePos,
    spineHalfW,
    modules,
    shelves: [],
    boardBounds: computeFloorplanBounds(corePos, modules, []),
  };
}

function planBilateralFloorplan({
  regime,
  primaryTopics,
  canonicalIndexById,
  collapsedTopics,
  extraAuxHeight = 0,
}: PlanFloorplanOptions): FloorplanResult {
  const corePos: Point2D = { x: 0, y: 0 };
  const maxCols = REGIME_MAX_COLS[regime];

  const structural = buildStructuralModules(primaryTopics, canonicalIndexById, maxCols);
  const { east, west } = balanceIntoWings(structural);
  const wingTargetW = selectOptimalWingWidth({ east, west, extraAuxHeight });

  const eastShelfPlan = assignWingShelves(packWingShelves(east, wingTargetW), 'east');
  const westShelfPlan = assignWingShelves(packWingShelves(west, wingTargetW), 'west');
  const spineHalfW = computeBilateralSpineHalfW(regime, eastShelfPlan, westShelfPlan);

  const shelves = [
    ...realizeWingShelves({
      planned: eastShelfPlan,
      wing: 'east',
      spineHalfW,
      collapsedTopics,
      maxCols,
    }),
    ...realizeWingShelves({
      planned: westShelfPlan,
      wing: 'west',
      spineHalfW,
      collapsedTopics,
      maxCols,
    }),
  ];
  const modules = shelves.flatMap(shelf => shelf.modules);

  return {
    corePos,
    spineHalfW,
    modules,
    shelves,
    boardBounds: computeFloorplanBounds(corePos, modules, shelves),
  };
}

export { planSiliconFloorplan };
export type { PlanFloorplanOptions };
