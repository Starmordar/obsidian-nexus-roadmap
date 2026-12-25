import {
  CLUSTER_WEDGE_MARGIN,
  DEFAULT_OUTER_ORBIT_R,
  PILL_COL_GAP,
  PILL_H,
  PILL_ROW_GAP,
  PILL_W,
  SEC_LEAD_CLEARANCE,
  SEC_RING_OUTER_R,
  SPINE_CH_H,
  SPINE_CH_V,
  TOPIC_HUB_H,
  TOPIC_HUB_TAB_H,
  TOPIC_HUB_W,
  TOPIC_RING_MAX_R,
  TOPIC_RING_MIN_R,
  TOPIC_RING_R,
} from '../config/layout-config.ts';
import type {
  ComputedLayoutMetrics,
  RoadmapSection,
  RoadmapTopic,
  SideQuest,
  VaultRoadmapData,
} from '../model/roadmap-types.ts';
import { DEFAULT_THEME } from '../theme/theme-registry.ts';
import type { GraphTheme } from '../theme/theme-types.ts';

import { buildTopicBusTraces } from './build-topic-bus-traces.ts';
import {
  resolveSectionOverlaps,
  resolveTopicHubOverlaps,
} from './resolve-layout-overlaps.ts';

interface TopicBusPlan {
  isVertical: boolean;
  groups: RoadmapSection[][];
}

/**
 * Purely data-driven size score for a topic based on its checklist item
 * and section counts (no per-topic hardcoding).
 */
function computeTopicSizeScore(topic: RoadmapTopic): number {
  const itemCount = topic.sections.reduce((sum, sec) => sum + sec.items.length, 0);

  return itemCount + topic.sections.length * 2;
}

/**
 * Computes dynamic size-driven radial positions and weighted angular sectors for all
 * topic hubs, spine-and-ribs child section cards with zero crossing wires, and
 * Outer Orbit Side Quests.
 */
function calculateGraphLayout(
  data: VaultRoadmapData,
  collapsedTopics: Set<string> = new Set(),
  theme: GraphTheme = DEFAULT_THEME,
): ComputedLayoutMetrics {
  const { topics, sideQuests } = data;

  placeTopicHubs(topics);
  resolveTopicHubOverlaps(topics);

  const { topicBusPlans, maxSectionR: initialMaxSectionR } = placeAllTopicSections(
    topics,
    collapsedTopics,
  );

  const pairedRows: RoadmapSection[][] = [];
  for (const plan of topicBusPlans.values()) {
    if (!plan.isVertical) continue;
    for (const row of plan.groups) {
      if (row.length === 2) pairedRows.push(row);
    }
  }

  const maxSectionR = resolveSectionOverlaps({
    topics,
    collapsedTopics,
    initialMaxSectionR,
    pairedRows,
  });

  for (const topic of topics) {
    const plan = topicBusPlans.get(topic.id);
    if (!plan) continue;

    const { traces, junctions } = buildTopicBusTraces({
      topic,
      isVertical: plan.isVertical,
      groups: plan.groups,
      theme,
    });
    topic.busTraces = traces;
    topic.busJunctions = junctions;
  }

  const outerOrbitR = Math.max(
    DEFAULT_OUTER_ORBIT_R,
    Math.ceil((maxSectionR + 230) / 20) * 20,
  );
  const completedRimR = outerOrbitR;

  placeSideQuests({ sideQuests, outerOrbitR });

  return buildLayoutMetrics({ topics, maxSectionR, outerOrbitR, completedRimR });
}

function placeTopicHubs(topics: RoadmapTopic[]): void {
  const count = Math.max(1, topics.length);
  const sizeScores = topics.map(computeTopicSizeScore);
  const maxScore = Math.max(0, ...sizeScores);
  // Soft floor keeps small roadmaps gently staggered instead of over-stretched
  const scaleRef = Math.max(maxScore, 24);
  const sizeNorms = sizeScores.map(score => (maxScore > 0 ? Math.min(1, score / scaleRef) : 0));

  const minSafeR = Math.ceil((count * (TOPIC_HUB_W + 24)) / (Math.PI * 2));
  const effectiveMinR = Math.max(TOPIC_RING_MIN_R, minSafeR);
  const effectiveMaxR = Math.max(TOPIC_RING_MAX_R, effectiveMinR + 280);

  const sectorWeights = sizeNorms.map(norm => 0.84 + 0.44 * norm);
  const totalWeight = sectorWeights.reduce((sum, weight) => sum + weight, 0) || 1;
  const sectorSpans = sectorWeights.map(weight => (weight / totalWeight) * Math.PI * 2);

  let currentAngle = -Math.PI / 2;
  topics.forEach((topic, idx) => {
    if (idx > 0) {
      currentAngle += (sectorSpans[idx - 1] + sectorSpans[idx]) / 2;
    }

    const norm = sizeNorms[idx];
    const radius = Math.round(effectiveMinR + norm * (effectiveMaxR - effectiveMinR));
    const scale = Number((0.86 + norm * 0.22).toFixed(3));

    topic.angle = currentAngle;
    topic.sectorSpan = sectorSpans[idx];
    topic.sizeNorm = norm;
    topic.scale = scale;
    topic.radius = radius;
    topic.x = Math.round(Math.cos(currentAngle) * radius);
    topic.y = Math.round(Math.sin(currentAngle) * radius);
  });
}

function placeAllTopicSections(
  topics: RoadmapTopic[],
  collapsedTopics: Set<string>,
): { topicBusPlans: Map<string, TopicBusPlan>; maxSectionR: number } {
  let maxSectionR = Math.max(
    SEC_RING_OUTER_R,
    ...topics.map(topic => (topic.radius ?? TOPIC_RING_R) + 180),
  );
  const topicBusPlans = new Map<string, TopicBusPlan>();

  for (const topic of topics) {
    topic.busTraces = [];
    topic.busJunctions = [];
    if (topic.sections.length === 0) continue;

    const { plan, furthestR } = placeTopicSections(topic);
    topicBusPlans.set(topic.id, plan);
    if (!collapsedTopics.has(topic.id) && furthestR > maxSectionR) {
      maxSectionR = furthestR;
    }
  }

  return { topicBusPlans, maxSectionR };
}

function placeTopicSections(topic: RoadmapTopic): {
  plan: TopicBusPlan;
  furthestR: number;
} {
  const angle = topic.angle;
  const topicR = topic.radius ?? TOPIC_RING_R;
  const hubScale = topic.scale ?? 1;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);
  const isVertical = absSin >= absCos;

  const hubRadialHalf =
    ((TOPIC_HUB_W / 2) * absCos + ((TOPIC_HUB_H + TOPIC_HUB_TAB_H) / 2) * absSin) * hubScale;
  const pillRadialHalf = (PILL_W / 2) * absCos + (PILL_H / 2) * absSin;
  const firstSecR = Math.round(topicR + hubRadialHalf + pillRadialHalf + SEC_LEAD_CLEARANCE);

  const baseX = cos * firstSecR;
  const baseY = sin * firstSecR;
  const sectorSpan = topic.sectorSpan ?? Math.PI / 6;

  const { groups, furthestR } = isVertical
    ? placeVerticalSections({
        sections: topic.sections,
        baseX,
        baseY,
        cos,
        sin,
        sectorSpan,
      })
    : placeHorizontalSections({
        sections: topic.sections,
        baseX,
        baseY,
        cos,
        sin,
        sectorSpan,
      });

  return { plan: { isVertical, groups }, furthestR };
}

function placeVerticalSections({
  sections,
  baseX,
  baseY,
  cos,
  sin,
  sectorSpan,
}: {
  sections: RoadmapSection[];
  baseX: number;
  baseY: number;
  cos: number;
  sin: number;
  sectorSpan: number;
}): { groups: RoadmapSection[][]; furthestR: number } {
  const dirY = Math.sign(sin) || -1;
  const absSin = Math.max(0.5, Math.abs(sin));
  const stepY = PILL_H + PILL_ROW_GAP;
  const slopeX = cos / (sin || -1);
  const halfSpanX = PILL_W / 2 + SPINE_CH_V / 2;
  const twoColMinWedgeX = PILL_W * 2 + SPINE_CH_V + CLUSTER_WEDGE_MARGIN;
  const groups: RoadmapSection[][] = [];
  let furthestR = 0;

  let index = 0;
  let rowIdx = 0;
  while (index < sections.length) {
    const cy = baseY + dirY * rowIdx * stepY;
    const cx = baseX + (cy - baseY) * slopeX;
    const rowR = Math.hypot(cx, cy);
    const availableWedgeX = (rowR * sectorSpan) / absSin;
    const remaining = sections.length - index;
    const cols = remaining >= 2 && availableWedgeX >= twoColMinWedgeX ? 2 : 1;
    const row = sections.slice(index, index + cols);

    row.forEach((sec, colIdx) => {
      const xOff = row.length === 1 ? 0 : colIdx === 0 ? -halfSpanX : halfSpanX;
      sec.x = Math.round(cx + xOff);
      sec.y = Math.round(cy);
      furthestR = Math.max(furthestR, Math.hypot(sec.x, sec.y));
    });
    groups.push(row);
    index += cols;
    rowIdx++;
  }

  return { groups, furthestR };
}

function placeHorizontalSections({
  sections,
  baseX,
  baseY,
  cos,
  sin,
  sectorSpan,
}: {
  sections: RoadmapSection[];
  baseX: number;
  baseY: number;
  cos: number;
  sin: number;
  sectorSpan: number;
}): { groups: RoadmapSection[][]; furthestR: number } {
  const dirX = Math.sign(cos) || 1;
  const absCos = Math.max(0.5, Math.abs(cos));
  const stepX = PILL_W + PILL_COL_GAP;
  const slopeY = sin / (cos || 1);
  const innerTop = -(PILL_H / 2 + SPINE_CH_H / 2);
  const outerTop = innerTop - (PILL_H + PILL_ROW_GAP);
  const innerBot = PILL_H / 2 + SPINE_CH_H / 2;
  const outerBot = innerBot + (PILL_H + PILL_ROW_GAP);
  const fourRowMinWedgeY = PILL_H * 4 + SPINE_CH_H + PILL_ROW_GAP * 2 + CLUSTER_WEDGE_MARGIN;
  const groups: RoadmapSection[][] = [];
  let furthestR = 0;

  let index = 0;
  let colIdx = 0;
  while (index < sections.length) {
    const cx = baseX + dirX * colIdx * stepX;
    const cy = baseY + (cx - baseX) * slopeY;
    const colR = Math.hypot(cx, cy);
    const availableWedgeY = (colR * sectorSpan) / absCos;
    const remaining = sections.length - index;
    const maxSlots =
      sections.length <= 2 ? sections.length : availableWedgeY >= fourRowMinWedgeY ? 4 : 2;
    const count = Math.min(remaining, maxSlots);
    const col = sections.slice(index, index + count);
    const yOffsets = getColumnYOffsets(col.length, { outerTop, innerTop, innerBot, outerBot });

    col.forEach((sec, slotIdx) => {
      sec.x = Math.round(cx);
      sec.y = Math.round(cy + yOffsets[slotIdx]);
      furthestR = Math.max(furthestR, Math.hypot(sec.x, sec.y));
    });
    groups.push(col);
    index += count;
    colIdx++;
  }

  return { groups, furthestR };
}

function getColumnYOffsets(
  count: number,
  slots: { outerTop: number; innerTop: number; innerBot: number; outerBot: number },
): number[] {
  if (count === 1) return [0];
  if (count === 2) return [slots.innerTop, slots.innerBot];
  if (count === 3) return [slots.outerTop, slots.innerTop, slots.innerBot];

  return [slots.outerTop, slots.innerTop, slots.innerBot, slots.outerBot];
}

function placeSideQuests({
  sideQuests,
  outerOrbitR,
}: {
  sideQuests: SideQuest[];
  outerOrbitR: number;
}): void {
  if (sideQuests.length === 0) return;

  const activeQuests = sideQuests.filter(quest => quest.lifecycle !== 'completed');
  const completedQuests = sideQuests.filter(quest => quest.lifecycle === 'completed');
  const orderedQuests = [...activeQuests, ...completedQuests];
  const count = orderedQuests.length;

  orderedQuests.forEach((quest, idx) => {
    const angle =
      count === 1
        ? -Math.PI * 0.22
        : -Math.PI / 2 + ((idx + 0.5) / count) * Math.PI * 2;
    quest.x = Math.round(Math.cos(angle) * outerOrbitR);
    quest.y = Math.round(Math.sin(angle) * outerOrbitR);
  });
}

function buildLayoutMetrics({
  topics,
  maxSectionR,
  outerOrbitR,
  completedRimR,
}: {
  topics: RoadmapTopic[];
  maxSectionR: number;
  outerOrbitR: number;
  completedRimR: number;
}): ComputedLayoutMetrics {
  const topicRadii = topics.map(topic => topic.radius ?? TOPIC_RING_R);
  const topicMinR = topicRadii.length > 0 ? Math.min(...topicRadii) : TOPIC_RING_R;
  const topicMaxR = topicRadii.length > 0 ? Math.max(...topicRadii) : TOPIC_RING_R;
  const avgTopicR =
    topicRadii.length > 0
      ? Math.round(topicRadii.reduce((sum, r) => sum + r, 0) / topicRadii.length)
      : TOPIC_RING_R;

  return {
    topicRingR: avgTopicR,
    topicMinR,
    topicMaxR,
    secGuideR: Math.round((topicMaxR + Math.min(maxSectionR, topicMaxR + 420)) / 2),
    outerOrbitR,
    completedRimR,
    maxRadius: outerOrbitR + 140,
  };
}

export { calculateGraphLayout, computeTopicSizeScore };
