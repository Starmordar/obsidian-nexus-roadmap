import { CENTER_HUB_RADIUS } from '../../src/config/layout-config.ts';
import type { AABB } from '../../src/layout/geometry/hub-bounds.ts';
import type { LayoutTrunkTrace, Point2D, RoadmapTopic } from '../../src/model/roadmap-types.ts';

import { parseSvgPoints } from './audit-geometry.ts';
import {
  appendPolylineSegments,
  computeProperSegmentCrossing,
  segmentIntersectsBox,
} from './audit-segment-math.ts';
import type { Segment2D } from './audit-segment-math.ts';

const PILL_CLIP_INSET = 3;
const CORE_FANOUT_EXCLUSION_R = CENTER_HUB_RADIUS + 4;

function countWirePillClips(
  topics: readonly RoadmapTopic[],
  trunkTraces: readonly LayoutTrunkTrace[],
  pillBoxes: readonly AABB[],
  collapsedTopics?: ReadonlySet<string>,
): number {
  if (pillBoxes.length === 0) return 0;

  const insetPills: AABB[] = pillBoxes.map(box => ({
    left: box.left + PILL_CLIP_INSET,
    right: box.right - PILL_CLIP_INSET,
    top: box.top + PILL_CLIP_INSET,
    bottom: box.bottom - PILL_CLIP_INSET,
  }));
  const segments: Segment2D[] = [];

  for (const topic of topics) {
    if (collapsedTopics?.has(topic.id)) continue;
    for (const trace of topic.busTraces ?? []) {
      appendPolylineSegments(parseSvgPoints(trace.points), segments);
    }
  }
  for (const trunk of trunkTraces) appendPolylineSegments(trunk.points, segments);

  let clips = 0;
  for (const seg of segments) {
    const minX = Math.min(seg.x1, seg.x2);
    const maxX = Math.max(seg.x1, seg.x2);
    const minY = Math.min(seg.y1, seg.y2);
    const maxY = Math.max(seg.y1, seg.y2);
    for (const box of insetPills) {
      if (maxX < box.left || minX > box.right || maxY < box.top || minY > box.bottom) continue;
      if (segmentIntersectsBox(seg, box)) clips++;
    }
  }
  return clips;
}

function countTrunkCrossings(trunkTraces: readonly LayoutTrunkTrace[], corePos: Point2D): number {
  if (trunkTraces.length < 2) return 0;

  const prepared = trunkTraces.map(trace => {
    const segments: Segment2D[] = [];
    appendPolylineSegments(trace.points, segments);
    return { topicIds: new Set(trace.topicIds), isRibbon5: trace.style === 'ribbon5', segments };
  });

  let crossings = 0;
  for (let i = 0; i < prepared.length; i++) {
    const a = prepared[i];
    if (a.segments.length === 0) continue;

    for (let j = i + 1; j < prepared.length; j++) {
      const b = prepared[j];
      if (b.segments.length === 0 || sharesAnyTopicId(a.topicIds, b.topicIds)) continue;

      const ignoreCoreFanout = a.isRibbon5 || b.isRibbon5;
      for (const segA of a.segments) {
        for (const segB of b.segments) {
          const hit = computeProperSegmentCrossing(segA, segB);
          if (!hit) continue;
          if (ignoreCoreFanout && Math.hypot(hit.x - corePos.x, hit.y - corePos.y) <= CORE_FANOUT_EXCLUSION_R) {
            continue;
          }
          crossings++;
        }
      }
    }
  }
  return crossings;
}

function sharesAnyTopicId(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  for (const id of a) {
    if (b.has(id)) return true;
  }
  return false;
}

export { countTrunkCrossings, countWirePillClips };
