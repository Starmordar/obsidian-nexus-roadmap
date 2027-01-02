import { PILL_H, PILL_W } from '../../src/config/layout-config.ts';
import { computeLayoutBounds } from '../../src/layout/geometry/layout-bounds.ts';
import type {
  ComputedLayoutMetrics,
  Point2D,
  RoadmapSection,
  VaultRoadmapData,
} from '../../src/model/roadmap-types.ts';

import {
  buildCenteredBoxes,
  buildHubBoxes,
  buildQuestVisualBoxes,
  collectVisibleSections,
  countCrossOverlaps,
  countSelfOverlaps,
  parseSvgPoints,
} from './audit-geometry.ts';
import { countTrunkCrossings, countWirePillClips } from './audit-wires.ts';

interface LayoutAuditReport {
  hubOverlaps: number;
  pillHubOverlaps: number;
  pillOverlaps: number;
  questOverlaps: number;
  wirePillClips: number;
  trunkCrossings: number;
  nanCoords: number;
  totalViolations: number;
  fitZoom1080p: number;
  aspectRatio: number;
}

const HALF_PILL_W = PILL_W / 2;
const HALF_PILL_H = PILL_H / 2;

/**
 * Pure geometric invariant auditor for computed roadmap layouts.
 * Measures node overlaps (including exact rendered quest banner/badge AABBs),
 * wire-through-pill clips, disjoint trunk crossings, non-finite coordinates,
 * and 1080p fit-to-screen framing metrics.
 */
function auditLayoutInvariants(
  data: VaultRoadmapData,
  metrics: ComputedLayoutMetrics,
  collapsedTopics?: Set<string>,
): LayoutAuditReport {
  const corePos = metrics.corePos ?? { x: 0, y: 0 };
  const visibleSections = collectVisibleSections(data.topics, collapsedTopics);
  const hubBoxes = buildHubBoxes(data.topics);
  const pillBoxes = buildCenteredBoxes(visibleSections, HALF_PILL_W, HALF_PILL_H);
  const questBoxes = buildQuestVisualBoxes(data.sideQuests);

  const hubOverlaps = countSelfOverlaps(hubBoxes);
  const pillHubOverlaps = countCrossOverlaps(pillBoxes, hubBoxes);
  const pillOverlaps = countSelfOverlaps(pillBoxes);
  const questOverlaps =
    countSelfOverlaps(questBoxes) +
    countCrossOverlaps(questBoxes, hubBoxes) +
    countCrossOverlaps(questBoxes, pillBoxes);

  const wirePillClips = countWirePillClips(
    data.topics,
    metrics.trunkTraces ?? [],
    pillBoxes,
    collapsedTopics,
  );
  const trunkCrossings = countTrunkCrossings(metrics.trunkTraces ?? [], corePos);
  const nanCoords = countNonFiniteCoords(data, metrics, visibleSections, collapsedTopics);

  const bounds =
    metrics.bounds ??
    computeLayoutBounds({
      topics: data.topics,
      sideQuests: data.sideQuests,
      collapsedTopics,
      corePos,
    });
  const safeW = Number.isFinite(bounds.width) ? Math.max(1, bounds.width) : 1;
  const safeH = Number.isFinite(bounds.height) ? Math.max(1, bounds.height) : 1;
  const fitZoom1080p = Math.min(1.0, (1920 - 48) / safeW, (1080 - 120) / safeH);
  const aspectRatio = safeW / safeH;

  const totalViolations =
    hubOverlaps +
    pillHubOverlaps +
    pillOverlaps +
    questOverlaps +
    wirePillClips +
    trunkCrossings +
    nanCoords;

  return {
    hubOverlaps,
    pillHubOverlaps,
    pillOverlaps,
    questOverlaps,
    wirePillClips,
    trunkCrossings,
    nanCoords,
    totalViolations,
    fitZoom1080p,
    aspectRatio,
  };
}

function countNonFiniteCoords(
  data: VaultRoadmapData,
  metrics: ComputedLayoutMetrics,
  visibleSections: readonly RoadmapSection[],
  collapsedTopics?: ReadonlySet<string>,
): number {
  let count = 0;
  const check = (value: number): void => {
    if (!Number.isFinite(value)) count++;
  };
  const checkPoint = (pt: Point2D): void => {
    check(pt.x);
    check(pt.y);
  };

  for (const topic of data.topics) {
    checkPoint(topic);
    if (topic.scale !== undefined) check(topic.scale);
    if (collapsedTopics?.has(topic.id)) continue;
    for (const trace of topic.busTraces ?? []) {
      for (const pt of parseSvgPoints(trace.points)) checkPoint(pt);
    }
  }
  for (const sec of visibleSections) checkPoint(sec);
  for (const quest of data.sideQuests) checkPoint(quest);
  for (const trunk of metrics.trunkTraces ?? []) {
    for (const pt of trunk.points) checkPoint(pt);
  }
  for (const via of metrics.distributionVias ?? []) checkPoint(via);
  if (metrics.corePos) checkPoint(metrics.corePos);
  if (metrics.bounds) {
    const { minX, minY, maxX, maxY, width, height } = metrics.bounds;
    for (const v of [minX, minY, maxX, maxY, width, height]) check(v);
  }
  return count;
}

export { auditLayoutInvariants };
export type { LayoutAuditReport };
