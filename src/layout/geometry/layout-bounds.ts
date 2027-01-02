import { CENTER_HUB_RADIUS, PILL_H, PILL_W } from '../../config/layout-config.ts';
import type {
  LayoutBounds,
  LayoutSilkscreenZone,
  LayoutTrunkTrace,
  Point2D,
  RoadmapTopic,
  SideQuest,
} from '../../model/roadmap-types.ts';
import { getQuestVisualBounds } from '../peripherals/quest-footprint.ts';

import { getHubAabb } from './hub-bounds.ts';
import { computeRadialSummary } from './radial-summary.ts';

interface ComputeLayoutBoundsOptions {
  topics: readonly RoadmapTopic[];
  sideQuests?: readonly SideQuest[];
  collapsedTopics?: ReadonlySet<string>;
  corePos?: Point2D;
  includeCore?: boolean;
  padding?: number;
}

interface ExpandBoundsOptions {
  base: LayoutBounds;
  silkscreenZones: readonly LayoutSilkscreenZone[];
  trunkTraces: readonly LayoutTrunkTrace[];
}

/**
 * Deterministic world-space bounding box enclosing the central core, all visible
 * topic hubs (including asymmetric +17s top tabs), visible section pills, and side quests
 * (using each quest's true rendered banner/badge footprint).
 */
function computeLayoutBounds({
  topics,
  sideQuests = [],
  collapsedTopics,
  corePos = { x: 0, y: 0 },
  includeCore = true,
  padding = 0,
}: ComputeLayoutBoundsOptions): LayoutBounds {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  function expand(left: number, right: number, top: number, bottom: number): void {
    if (left < minX) minX = left;
    if (right > maxX) maxX = right;
    if (top < minY) minY = top;
    if (bottom > maxY) maxY = bottom;
  }

  if (includeCore) {
    expand(
      corePos.x - CENTER_HUB_RADIUS,
      corePos.x + CENTER_HUB_RADIUS,
      corePos.y - CENTER_HUB_RADIUS,
      corePos.y + CENTER_HUB_RADIUS,
    );
  }

  const halfPillW = PILL_W / 2;
  const halfPillH = PILL_H / 2;

  for (const topic of topics) {
    const hub = getHubAabb(topic.x, topic.y, topic.scale ?? 1);
    expand(hub.left, hub.right, hub.top, hub.bottom);
    if (collapsedTopics?.has(topic.id)) continue;

    for (const section of topic.sections) {
      expand(section.x - halfPillW, section.x + halfPillW, section.y - halfPillH, section.y + halfPillH);
    }
  }

  for (const quest of sideQuests) {
    const box = getQuestVisualBounds(quest);
    expand(box.left, box.right, box.top, box.bottom);
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  const paddedMinX = Math.round(minX - padding);
  const paddedMinY = Math.round(minY - padding);
  const paddedMaxX = Math.round(maxX + padding);
  const paddedMaxY = Math.round(maxY + padding);

  return {
    minX: paddedMinX,
    minY: paddedMinY,
    maxX: paddedMaxX,
    maxY: paddedMaxY,
    width: paddedMaxX - paddedMinX,
    height: paddedMaxY - paddedMinY,
  };
}

function expandBoundsWithGeometry({
  base,
  silkscreenZones,
  trunkTraces,
}: ExpandBoundsOptions): LayoutBounds {
  let { minX, maxX, minY, maxY } = base;

  for (const zone of silkscreenZones) {
    if (zone.x - 8 < minX) minX = zone.x - 8;
    if (zone.x + zone.width + 8 > maxX) maxX = zone.x + zone.width + 8;
    if (zone.y - 8 < minY) minY = zone.y - 8;
    if (zone.y + zone.height + 8 > maxY) maxY = zone.y + zone.height + 8;
  }

  for (const trace of trunkTraces) {
    for (const pt of trace.points) {
      if (pt.x - 8 < minX) minX = pt.x - 8;
      if (pt.x + 8 > maxX) maxX = pt.x + 8;
      if (pt.y - 8 < minY) minY = pt.y - 8;
      if (pt.y + 8 > maxY) maxY = pt.y + 8;
    }
  }

  const rMinX = Math.floor(minX);
  const rMinY = Math.floor(minY);
  const rMaxX = Math.ceil(maxX);
  const rMaxY = Math.ceil(maxY);

  return { minX: rMinX, minY: rMinY, maxX: rMaxX, maxY: rMaxY, width: rMaxX - rMinX, height: rMaxY - rMinY };
}

export { computeLayoutBounds, computeRadialSummary, expandBoundsWithGeometry };
export type { ComputeLayoutBoundsOptions, ExpandBoundsOptions };
