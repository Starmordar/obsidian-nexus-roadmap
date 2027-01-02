import type { LayoutTrunkTrace, Point2D } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import {
  CORE_RADIUS,
  HUB_CENTER_OFFSET_X,
  MITER_SIZE,
  TRACE_PITCH,
} from '../floorplan/constants.ts';
import type { PlacedShelf } from '../floorplan/types.ts';

import {
  applyCornerChamfers,
  computeSpineLaneOffsets,
  orderModeAQuadrantTracks,
} from './trunk-geometry.ts';
import { resolveTopicVisual, sortTrunksByPriority } from './trunk-visuals.ts';

/**
 * `QUAD_DIE` (Mode A): per-domain 45°-chamfered tracks with exact North-vs-South lane ordering.
 */
function routeModeATrunks(
  corePos: Point2D,
  shelves: readonly PlacedShelf[],
  theme: GraphTheme,
): LayoutTrunkTrace[] {
  const trunkTraces: LayoutTrunkTrace[] = [];

  for (const wing of ['east', 'west'] as const) {
    for (const halfPlane of ['north', 'south'] as const) {
      const quadShelves = shelves
        .filter(s => s.wing === wing && s.halfPlane === halfPlane)
        .toSorted((a, b) => a.shelfIndex - b.shelfIndex);
      if (quadShelves.length === 0) continue;

      const signX = wing === 'east' ? 1 : -1;
      const signY = halfPlane === 'north' ? -1 : 1;
      const orderedTracks = orderModeAQuadrantTracks(quadShelves, halfPlane);
      const laneOffsets = computeSpineLaneOffsets(orderedTracks.length, 14, TRACE_PITCH, 76);

      for (let laneIdx = 0; laneIdx < orderedTracks.length; laneIdx++) {
        const { shelf, mod, slotIndex } = orderedTracks[laneIdx];
        const laneX = corePos.x + signX * laneOffsets[laneIdx];
        const laneY = shelf.hubTopY - 16 - slotIndex * TRACE_PITCH;
        const hubCenterX = mod.originX + HUB_CENTER_OFFSET_X;
        const visual = resolveTopicVisual(mod.topic, theme);

        const rawPoints: Point2D[] = [
          { x: laneX, y: corePos.y + signY * CORE_RADIUS },
          { x: laneX, y: laneY },
          { x: hubCenterX, y: laneY },
          { x: hubCenterX, y: mod.originY + 10 },
        ];

        trunkTraces.push({
          id: `trunk-${mod.topic.id}`,
          points: applyCornerChamfers(rawPoints, MITER_SIZE),
          color: visual.color,
          statusKey: visual.statusKey,
          isReview: visual.isReview,
          dashed: visual.dashed,
          style: 'single',
          width: visual.isReview ? 2.5 : 2.1,
          topicIds: [mod.topic.id],
        });
      }
    }
  }

  return sortTrunksByPriority(trunkTraces);
}

export { routeModeATrunks };
