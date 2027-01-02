import { getHubAabb } from '../../src/layout/geometry/hub-bounds.ts';
import type { AABB } from '../../src/layout/geometry/hub-bounds.ts';
import { getQuestVisualBounds } from '../../src/layout/peripherals/quest-footprint.ts';
import type {
  Point2D,
  RoadmapSection,
  RoadmapTopic,
  SideQuest,
} from '../../src/model/roadmap-types.ts';

const OVERLAP_EPS = 1e-4;

function collectVisibleSections(
  topics: readonly RoadmapTopic[],
  collapsedTopics?: ReadonlySet<string>,
): RoadmapSection[] {
  const visible: RoadmapSection[] = [];
  for (const topic of topics) {
    if (collapsedTopics?.has(topic.id)) continue;
    for (const sec of topic.sections) visible.push(sec);
  }
  return visible;
}

function buildHubBoxes(topics: readonly RoadmapTopic[]): AABB[] {
  const boxes: AABB[] = [];
  for (const topic of topics) {
    const scale = topic.scale ?? 1;
    if (!Number.isFinite(topic.x) || !Number.isFinite(topic.y) || !Number.isFinite(scale)) continue;
    boxes.push(getHubAabb(topic.x, topic.y, scale));
  }
  return boxes;
}

function buildCenteredBoxes(points: readonly Point2D[], halfW: number, halfH: number): AABB[] {
  const boxes: AABB[] = [];
  for (const pt of points) {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
    boxes.push({
      left: pt.x - halfW,
      right: pt.x + halfW,
      top: pt.y - halfH,
      bottom: pt.y + halfH,
    });
  }
  return boxes;
}

/**
 * Builds true rendered visual AABBs for side quests (including wide title banners,
 * top progress/NEW chips, halo sparkles, and upper-right REVIEW badges).
 */
function buildQuestVisualBoxes(quests: readonly SideQuest[]): AABB[] {
  const boxes: AABB[] = [];
  for (const quest of quests) {
    if (!Number.isFinite(quest.x) || !Number.isFinite(quest.y)) continue;
    boxes.push(getQuestVisualBounds(quest));
  }
  return boxes;
}

function countSelfOverlaps(boxes: readonly AABB[]): number {
  let count = 0;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxesOverlap(boxes[i], boxes[j])) count++;
    }
  }
  return count;
}

function countCrossOverlaps(groupA: readonly AABB[], groupB: readonly AABB[]): number {
  let count = 0;
  for (const a of groupA) {
    for (const b of groupB) {
      if (boxesOverlap(a, b)) count++;
    }
  }
  return count;
}

function boxesOverlap(a: AABB, b: AABB): boolean {
  const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  if (ox <= OVERLAP_EPS) return false;
  return Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > OVERLAP_EPS;
}

function parseSvgPoints(pointsStr: string): Point2D[] {
  const trimmed = pointsStr.trim();
  if (!trimmed) return [];

  return trimmed.split(/\s+/).map(token => {
    const parts = token.split(',');
    if (parts.length !== 2) return { x: Number.NaN, y: Number.NaN };
    return { x: Number(parts[0]), y: Number(parts[1]) };
  });
}

export {
  buildCenteredBoxes,
  buildHubBoxes,
  buildQuestVisualBoxes,
  collectVisibleSections,
  countCrossOverlaps,
  countSelfOverlaps,
  parseSvgPoints,
};
