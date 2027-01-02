import { getWireRenderPriority } from '../../model/resolve-graph-highlight.ts';
import type {
  LayoutDistributionVia,
  LayoutTrunkTrace,
  Point2D,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import {
  CORE_RADIUS,
  HUB_CENTER_OFFSET_X,
  MITER_SIZE,
  MODE_B_PITCH,
  TRACE_PITCH,
} from '../floorplan/constants.ts';
import type { PlacedShelf } from '../floorplan/types.ts';

import {
  applyCornerChamfers,
  computeSpineLaneOffsets,
  deduplicatePoints,
} from './trunk-geometry.ts';
import { resolveTopicVisual, sortTrunksByPriority, summarizeShelfVisual } from './trunk-visuals.ts';

const MODE_B_FAN_DX = 22;

/**
 * `BACKPLANE` (Mode B): consolidated shelf trunks -> octagonal distribution vias -> planar fan-out.
 */
function routeModeBTrunks(
  corePos: Point2D,
  spineHalfW: number,
  shelves: readonly PlacedShelf[],
  theme: GraphTheme,
): { trunkTraces: LayoutTrunkTrace[]; distributionVias: LayoutDistributionVia[] } {
  const trunkTraces: LayoutTrunkTrace[] = [];
  const distributionVias: LayoutDistributionVia[] = [];

  for (const wing of ['east', 'west'] as const) {
    for (const halfPlane of ['north', 'south'] as const) {
      const quadShelves = shelves
        .filter(s => s.wing === wing && s.halfPlane === halfPlane)
        .toSorted((a, b) => a.shelfIndex - b.shelfIndex);
      if (quadShelves.length === 0) continue;

      const signX = wing === 'east' ? 1 : -1;
      const signY = halfPlane === 'north' ? -1 : 1;
      const shelfOrder = quadShelves.toReversed();
      const trunkOffsets = computeSpineLaneOffsets(shelfOrder.length, 14, MODE_B_PITCH, 76);

      for (let idx = 0; idx < shelfOrder.length; idx++) {
        const shelf = shelfOrder[idx];
        const shelfTopicIds = shelf.modules.map(mod => mod.topic.id);
        const shelfVisual = summarizeShelfVisual(shelf.modules, theme);

        const trunkX = corePos.x + signX * trunkOffsets[idx];
        const viaX = corePos.x + signX * (spineHalfW - 18);
        const k = shelf.modules.length;
        const viaY = Math.round(shelf.hubTopY - 16 - ((Math.max(1, k) - 1) * TRACE_PITCH) / 2);

        trunkTraces.push({
          id: `shelf-trunk-${wing}-${halfPlane}-${shelf.shelfIndex}`,
          points: applyCornerChamfers(
            [
              { x: trunkX, y: corePos.y + signY * CORE_RADIUS },
              { x: trunkX, y: viaY },
              { x: viaX, y: viaY },
            ],
            MITER_SIZE,
          ),
          color: shelfVisual.color,
          statusKey: shelfVisual.statusKey,
          isReview: shelfVisual.isReview,
          dashed: shelfVisual.dashed,
          style: 'bundle3',
          width: shelfVisual.isReview ? 3.8 : 3.5,
          topicIds: shelfTopicIds,
        });

        distributionVias.push({
          id: `via-${wing}-${halfPlane}-${shelf.shelfIndex}`,
          x: viaX,
          y: viaY,
          color: shelfVisual.color,
          statusKey: shelfVisual.statusKey,
          isReview: shelfVisual.isReview,
          topicIds: shelfTopicIds,
        });

        const fanEndX = viaX + signX * MODE_B_FAN_DX;
        for (let slotIndex = 0; slotIndex < shelf.modules.length; slotIndex++) {
          const mod = shelf.modules[slotIndex];
          const laneY = shelf.hubTopY - 16 - slotIndex * TRACE_PITCH;
          const hubCenterX = mod.originX + HUB_CENTER_OFFSET_X;
          const modVisual = resolveTopicVisual(mod.topic, theme);

          const tail = applyCornerChamfers(
            [
              { x: fanEndX, y: laneY },
              { x: hubCenterX, y: laneY },
              { x: hubCenterX, y: mod.originY + 10 },
            ],
            Math.min(MITER_SIZE, 8),
          );

          trunkTraces.push({
            id: `fanout-${mod.topic.id}`,
            points: deduplicatePoints([{ x: viaX, y: viaY }, ...tail]),
            color: modVisual.color,
            statusKey: modVisual.statusKey,
            isReview: modVisual.isReview,
            dashed: modVisual.dashed,
            style: 'single',
            width: modVisual.isReview ? 2.4 : 1.9,
            topicIds: [mod.topic.id],
          });
        }
      }
    }
  }

  return {
    trunkTraces: sortTrunksByPriority(trunkTraces),
    distributionVias: distributionVias.toSorted(
      (a, b) => getWireRenderPriority(a.statusKey) - getWireRenderPriority(b.statusKey),
    ),
  };
}

export { routeModeBTrunks };
