import {
  FOREIGN_PILL_GAP,
  HUB_MIN_GAP,
  HUB_PILL_GAP,
  PILL_H,
  PILL_W,
  TOPIC_HUB_H,
  TOPIC_HUB_TAB_H,
  TOPIC_HUB_W,
  TOPIC_RING_R,
} from '../config/layout-config.ts';
import type { RoadmapSection, RoadmapTopic } from '../model/roadmap-types.ts';

interface AABB {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface ResolveSectionOverlapsOptions {
  topics: RoadmapTopic[];
  collapsedTopics: Set<string>;
  initialMaxSectionR: number;
  pairedRows?: RoadmapSection[][];
}

const MAX_HUB_PASSES = 10;
const MAX_SECTION_PASSES = 24;
const SAME_TOPIC_PILL_GAP = 10;

function resolveTopicHubOverlaps(topics: RoadmapTopic[]): void {
  for (let pass = 0; pass < MAX_HUB_PASSES; pass++) {
    let hasMoved = false;

    for (let i = 0; i < topics.length; i++) {
      for (let j = i + 1; j < topics.length; j++) {
        const a = topics[i];
        const b = topics[j];
        const { ox, oy } = getOverlap(
          getTopicHubBox(a, HUB_MIN_GAP / 2),
          getTopicHubBox(b, HUB_MIN_GAP / 2),
        );
        if (ox <= 0 || oy <= 0) continue;

        const ra = a.radius ?? TOPIC_RING_R;
        const rb = b.radius ?? TOPIC_RING_R;
        const target = rb >= ra ? b : a;
        const push = Math.min(ox, oy) + 10;
        const newR = Math.round((target.radius ?? TOPIC_RING_R) + push);
        target.radius = newR;
        target.x = Math.round(Math.cos(target.angle) * newR);
        target.y = Math.round(Math.sin(target.angle) * newR);
        hasMoved = true;
      }
    }

    if (!hasMoved) break;
  }
}

/**
 * Runs a unified AABB de-overlap pass keeping each topic's pill cluster cohesive:
 * - Inter-topic pill collisions push the outer topic's entire cluster outward along its ray
 *   with a wider `FOREIGN_PILL_GAP` so neighboring topics never interleave.
 * - Pill-vs-hub and intra-topic collisions remain guarded with tight safety clearance.
 */
function resolveSectionOverlaps({
  topics,
  collapsedTopics,
  initialMaxSectionR,
  pairedRows = [],
}: ResolveSectionOverlapsOptions): number {
  const visibleTopics = topics.filter(
    topic => !collapsedTopics.has(topic.id) && topic.sections.length > 0,
  );
  const visibleSections = visibleTopics.flatMap(topic => topic.sections);
  const topicById = new Map(visibleTopics.map(topic => [topic.id, topic]));
  const hubBoxes = topics.map(topic => ({
    topicId: topic.id,
    box: getTopicHubBox(topic, HUB_PILL_GAP),
  }));
  const partnerMap = buildRowPartnerMap(pairedRows);
  const sameMinDx = PILL_W + SAME_TOPIC_PILL_GAP;
  const sameMinDy = PILL_H + SAME_TOPIC_PILL_GAP;
  const foreignMinDx = PILL_W + FOREIGN_PILL_GAP;
  const foreignMinDy = PILL_H + FOREIGN_PILL_GAP;
  let maxSectionR = initialMaxSectionR;

  function shiftSection(section: RoadmapSection, dx: number, dy: number) {
    section.x = Math.round(section.x + dx);
    section.y = Math.round(section.y + dy);
    maxSectionR = Math.max(maxSectionR, Math.hypot(section.x, section.y));

    const partner = partnerMap.get(section.id);
    if (partner) {
      partner.x = Math.round(partner.x + dx);
      partner.y = Math.round(partner.y + dy);
      maxSectionR = Math.max(maxSectionR, Math.hypot(partner.x, partner.y));
    }
  }

  function shiftTopicCluster(topic: RoadmapTopic, push: number) {
    const dx = Math.cos(topic.angle) * push;
    const dy = Math.sin(topic.angle) * push;
    for (const section of topic.sections) {
      section.x = Math.round(section.x + dx);
      section.y = Math.round(section.y + dy);
      maxSectionR = Math.max(maxSectionR, Math.hypot(section.x, section.y));
    }
  }

  for (let pass = 0; pass < MAX_SECTION_PASSES; pass++) {
    let hasMoved = false;

    for (const topic of visibleTopics) {
      for (const section of topic.sections) {
        const pillBox = getPillBox(section.x, section.y);
        for (const { box: hubBox } of hubBoxes) {
          const { ox, oy } = getOverlap(pillBox, hubBox);
          if (ox <= 0 || oy <= 0) continue;

          const push = Math.min(ox, oy) + 10;
          shiftTopicCluster(topic, push);
          hasMoved = true;
          break;
        }
        if (hasMoved) break;
      }
    }

    for (let i = 0; i < visibleTopics.length; i++) {
      for (let j = i + 1; j < visibleTopics.length; j++) {
        const topicA = visibleTopics[i];
        const topicB = visibleTopics[j];
        const maxPush = findMaxForeignClusterOverlap({
          sectionsA: topicA.sections,
          sectionsB: topicB.sections,
          minDx: foreignMinDx,
          minDy: foreignMinDy,
        });
        if (maxPush <= 0) continue;

        const targetTopic = pickOuterTopic(topicA, topicB);
        shiftTopicCluster(targetTopic, maxPush + 6);
        hasMoved = true;
      }
    }

    for (let i = 0; i < visibleSections.length; i++) {
      for (let j = i + 1; j < visibleSections.length; j++) {
        const a = visibleSections[i];
        const b = visibleSections[j];
        if (a.topicId !== b.topicId) continue;

        const overlapX = sameMinDx - Math.abs(b.x - a.x);
        const overlapY = sameMinDy - Math.abs(b.y - a.y);
        if (overlapX <= 0 || overlapY <= 0) continue;

        const ra = Math.hypot(a.x, a.y) || 1;
        const rb = Math.hypot(b.x, b.y) || 1;
        const target = rb >= ra ? b : a;
        const owner = topicById.get(target.topicId);
        const push = Math.min(overlapX, overlapY) + 8;
        if (owner) {
          shiftSection(target, Math.cos(owner.angle) * push, Math.sin(owner.angle) * push);
        } else {
          const targetR = Math.hypot(target.x, target.y) || 1;
          shiftSection(target, (target.x / targetR) * push, (target.y / targetR) * push);
        }
        hasMoved = true;
      }
    }

    if (!hasMoved) break;
  }

  return maxSectionR;
}

function findMaxForeignClusterOverlap({
  sectionsA,
  sectionsB,
  minDx,
  minDy,
}: {
  sectionsA: RoadmapSection[];
  sectionsB: RoadmapSection[];
  minDx: number;
  minDy: number;
}): number {
  let maxPush = 0;
  for (const a of sectionsA) {
    for (const b of sectionsB) {
      const overlapX = minDx - Math.abs(b.x - a.x);
      const overlapY = minDy - Math.abs(b.y - a.y);
      if (overlapX <= 0 || overlapY <= 0) continue;

      maxPush = Math.max(maxPush, Math.min(overlapX, overlapY));
    }
  }

  return maxPush;
}

function pickOuterTopic(a: RoadmapTopic, b: RoadmapTopic): RoadmapTopic {
  const minRa = getMinSectionRadius(a);
  const minRb = getMinSectionRadius(b);
  if (Math.abs(minRb - minRa) > 1) return minRb > minRa ? b : a;

  return (b.radius ?? TOPIC_RING_R) >= (a.radius ?? TOPIC_RING_R) ? b : a;
}

function getMinSectionRadius(topic: RoadmapTopic): number {
  let minR = Infinity;
  for (const section of topic.sections) {
    const r = Math.hypot(section.x, section.y);
    if (r < minR) minR = r;
  }

  return Number.isFinite(minR) ? minR : topic.radius ?? TOPIC_RING_R;
}

function buildRowPartnerMap(pairedRows: RoadmapSection[][]): Map<string, RoadmapSection> {
  const map = new Map<string, RoadmapSection>();
  for (const row of pairedRows) {
    if (row.length !== 2) continue;
    map.set(row[0].id, row[1]);
    map.set(row[1].id, row[0]);
  }

  return map;
}

function getTopicHubBox(topic: RoadmapTopic, pad = 0): AABB {
  const scale = topic.scale ?? 1;
  const hw = (TOPIC_HUB_W * scale) / 2 + pad;
  const topH = (TOPIC_HUB_H / 2 + TOPIC_HUB_TAB_H) * scale + pad;
  const botH = (TOPIC_HUB_H / 2) * scale + pad;

  return {
    left: topic.x - hw,
    right: topic.x + hw,
    top: topic.y - topH,
    bottom: topic.y + botH,
  };
}

function getPillBox(x: number, y: number, pad = 0): AABB {
  const hw = PILL_W / 2 + pad;
  const hh = PILL_H / 2 + pad;

  return {
    left: x - hw,
    right: x + hw,
    top: y - hh,
    bottom: y + hh,
  };
}

function getOverlap(a: AABB, b: AABB): { ox: number; oy: number } {
  return {
    ox: Math.min(a.right, b.right) - Math.max(a.left, b.left),
    oy: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  };
}

export { resolveSectionOverlaps, resolveTopicHubOverlaps };
export type { ResolveSectionOverlapsOptions };
