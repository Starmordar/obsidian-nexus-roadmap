import type {
  LayoutDistributionVia,
  LayoutTrunkTrace,
  Point2D,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import {
  CORE_RADIUS,
  HUB_CENTER_OFFSET_X,
  HUB_CENTER_OFFSET_Y,
  MITER_SIZE,
} from '../floorplan/constants.ts';
import type { CleanSlateRegime, PlacedModule, PlacedShelf } from '../floorplan/types.ts';

import { routeModeATrunks } from './route-mode-a.ts';
import { routeModeBTrunks } from './route-mode-b.ts';
import {
  applyCornerChamfers,
  assignRiverTurnXs,
  computeDualWingExitYs,
} from './trunk-geometry.ts';
import { resolveTopicVisual, sortTrunksByPriority } from './trunk-visuals.ts';

interface RouteTrunksOptions {
  regime: CleanSlateRegime;
  corePos: Point2D;
  spineHalfW: number;
  modules: readonly PlacedModule[];
  shelves: readonly PlacedShelf[];
  theme: GraphTheme;
}

interface TrunkRoutingResult {
  trunkTraces: LayoutTrunkTrace[];
  distributionVias: LayoutDistributionVia[];
}

/**
 * Generates mathematically 100% planar Core-to-Hub trunk routing across all four regimes.
 */
function routeCleanSlateTrunks({
  regime,
  corePos,
  spineHalfW,
  modules,
  shelves,
  theme,
}: RouteTrunksOptions): TrunkRoutingResult {
  if (modules.length === 0) return { trunkTraces: [], distributionVias: [] };
  if (regime === 'KERNEL') return routeKernelTrunk(corePos, modules[0], theme);
  if (regime === 'DUAL_WING') return routeDualWingTrunks(corePos, spineHalfW, modules, theme);
  if (regime === 'QUAD_DIE') {
    return { trunkTraces: routeModeATrunks(corePos, shelves, theme), distributionVias: [] };
  }

  return routeModeBTrunks(corePos, spineHalfW, shelves, theme);
}

function routeKernelTrunk(
  corePos: Point2D,
  mod: PlacedModule,
  theme: GraphTheme,
): TrunkRoutingResult {
  const visual = resolveTopicVisual(mod.topic, theme);
  const portY = mod.originY + HUB_CENTER_OFFSET_Y;

  return {
    trunkTraces: [
      {
        id: `trunk-${mod.topic.id}`,
        points: [
          { x: corePos.x + CORE_RADIUS, y: portY },
          { x: mod.originX, y: portY },
        ],
        color: visual.color,
        statusKey: visual.statusKey,
        isReview: visual.isReview,
        dashed: visual.dashed,
        style: 'bundle3',
        width: visual.isReview ? 3.2 : 2.8,
        topicIds: [mod.topic.id],
      },
    ],
    distributionVias: [],
  };
}

function routeDualWingTrunks(
  corePos: Point2D,
  spineHalfW: number,
  modules: readonly PlacedModule[],
  theme: GraphTheme,
): TrunkRoutingResult {
  const trunkTraces: LayoutTrunkTrace[] = [];

  for (const wing of ['east', 'west'] as const) {
    const sign = wing === 'east' ? 1 : -1;
    const wingMods = modules
      .filter(mod => mod.wing === wing)
      .toSorted((a, b) => a.originY - b.originY);
    if (wingMods.length === 0) continue;

    const exitYs = computeDualWingExitYs(wingMods.length, corePos.y);
    const entries = wingMods.map((mod, idx) => ({
      mod,
      startY: exitYs[idx],
      targetY: wing === 'east' ? mod.originY + HUB_CENTER_OFFSET_Y : mod.originY - 16,
    }));
    const turnXs = assignRiverTurnXs(entries, corePos.x, sign, spineHalfW);

    for (let i = 0; i < entries.length; i++) {
      const { mod, startY, targetY } = entries[i];
      const visual = resolveTopicVisual(mod.topic, theme);
      const startX = corePos.x + sign * CORE_RADIUS;
      const turnX = turnXs[i];

      const rawPoints: Point2D[] =
        wing === 'east'
          ? [{ x: startX, y: startY }, { x: turnX, y: startY }, { x: turnX, y: targetY }, { x: mod.originX, y: targetY }]
          : [{ x: startX, y: startY }, { x: turnX, y: startY }, { x: turnX, y: targetY }, { x: mod.originX + HUB_CENTER_OFFSET_X, y: targetY }, { x: mod.originX + HUB_CENTER_OFFSET_X, y: mod.originY + 10 }];

      trunkTraces.push({
        id: `trunk-${mod.topic.id}`,
        points: applyCornerChamfers(rawPoints, MITER_SIZE),
        color: visual.color,
        statusKey: visual.statusKey,
        isReview: visual.isReview,
        dashed: visual.dashed,
        style: 'single',
        width: visual.isReview ? 2.6 : 2.2,
        topicIds: [mod.topic.id],
      });
    }
  }

  return { trunkTraces: sortTrunksByPriority(trunkTraces), distributionVias: [] };
}

export { routeCleanSlateTrunks };
export type { RouteTrunksOptions, TrunkRoutingResult };
