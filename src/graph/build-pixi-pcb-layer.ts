import { Container, Graphics } from 'pixi.js';

import {
  buildPcbRibbonStrands,
  buildPcbTracePathPoints,
} from '../layout/build-pcb-trace.ts';
import { findTopicById } from '../model/find-roadmap-target.ts';
import { getTopicStats } from '../model/get-roadmap-stats.ts';
import {
  getBusSegmentOpacity,
  getJunctionOpacity,
  getOuterOrbitBackdropState,
  getQuestTetherOpacity,
  getTrunkOpacity,
  getWireRenderPriority,
} from '../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../model/resolve-graph-highlight.ts';
import type {
  ComputedLayoutMetrics,
  Point2D,
  RoadmapTopic,
  SideQuest,
  StatusKey,
  StatusTheme,
  VaultRoadmapData,
} from '../model/roadmap-types.ts';
import type { GraphTheme } from '../theme/theme-types.ts';

import {
  createCrispText,
  drawDashedCircle,
  drawDashedPolyline,
  drawPolyline,
  parseHexColor,
  parsePolylinePoints,
} from './pixi-draw-helpers.ts';

interface PulseTrack {
  points: Point2D[];
  color: number;
  speed: number;
  phase: number;
  topicId: string;
  isReview: boolean;
}

interface PcbLayerBuildResult {
  guideLayer: Container;
  outerOrbitLayer: Container;
  pcbLayer: Container;
  trunkContainersByTopic: Map<string, Container>;
  busTracesByTopic: Map<string, Graphics[]>;
  busJunctionsByTopic: Map<string, Graphics[]>;
  tethersByQuest: Map<string, Graphics>;
  pulseTracks: PulseTrack[];
  syncOuterOrbitBackdrop: (highlightMode: GraphHighlightMode) => void;
}

interface BuildPixiPcbLayerOptions {
  data: VaultRoadmapData;
  layoutMetrics: ComputedLayoutMetrics;
  collapsedTopics: Set<string>;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}

interface PrioritizedWireEntry {
  priority: number;
  subLayer: number;
  container: Container;
}

const PCB_SUBLAYER = {
  questTether: 0,
  trunk: 1,
  busTraces: 2,
  busJunctions: 3,
};

function buildPixiPcbLayer({
  data,
  layoutMetrics,
  collapsedTopics,
  highlightMode,
  theme,
}: BuildPixiPcbLayerOptions): PcbLayerBuildResult {
  const guideLayer = buildGuideRingsLayer(layoutMetrics, theme);
  const outerOrbitLayer = new Container();
  outerOrbitLayer.eventMode = 'none';

  const pcbLayer = new Container();
  pcbLayer.eventMode = 'none';

  const trunkContainersByTopic = new Map<string, Container>();
  const busTracesByTopic = new Map<string, Graphics[]>();
  const busJunctionsByTopic = new Map<string, Graphics[]>();
  const tethersByQuest = new Map<string, Graphics>();
  const pulseTracks: PulseTrack[] = [];
  const entries: PrioritizedWireEntry[] = [];

  for (let topicIdx = 0; topicIdx < data.topics.length; topicIdx++) {
    const topic = data.topics[topicIdx];
    const { hasReview, isStubTopic, statusTheme } = resolveTopicWireStatus(topic, theme);
    const priority = getWireRenderPriority(statusTheme.key);

    const { container: trunkContainer, centerPoints } = buildTopicTrunk({
      topic,
      hasReview,
      isStubTopic,
      statusTheme,
      highlightMode,
      theme,
    });
    trunkContainersByTopic.set(topic.id, trunkContainer);
    entries.push({ priority, subLayer: PCB_SUBLAYER.trunk, container: trunkContainer });

    if (statusTheme.key === 'in_progress' || hasReview) {
      pulseTracks.push({
        points: centerPoints,
        color: parseHexColor(statusTheme.trace),
        speed: hasReview ? 0.34 : 0.22,
        phase: (topicIdx * 0.27) % 1,
        topicId: topic.id,
        isReview: hasReview,
      });
    }

    if (!collapsedTopics.has(topic.id)) {
      const busTraces = buildTopicBusTraces({ topic, highlightMode });
      if (busTraces.graphics.length > 0) {
        busTracesByTopic.set(topic.id, busTraces.graphics);
        entries.push({
          priority,
          subLayer: PCB_SUBLAYER.busTraces,
          container: busTraces.container,
        });
      }

      const busJunctions = buildTopicBusJunctions({ topic, highlightMode, theme });
      if (busJunctions.graphics.length > 0) {
        busJunctionsByTopic.set(topic.id, busJunctions.graphics);
        entries.push({
          priority,
          subLayer: PCB_SUBLAYER.busJunctions,
          container: busJunctions.container,
        });
      }
    }
  }

  for (const quest of data.sideQuests) {
    const tether = buildQuestTether({ data, quest, highlightMode, theme });
    if (!tether) continue;

    tethersByQuest.set(quest.id, tether);
    entries.push({
      priority: getWireRenderPriority(getQuestWireStatusKey(quest)),
      subLayer: PCB_SUBLAYER.questTether,
      container: tether,
    });
  }

  const ordered = entries.toSorted(
    (a, b) => a.priority - b.priority || a.subLayer - b.subLayer,
  );
  for (const entry of ordered) {
    pcbLayer.addChild(entry.container);
  }

  function syncOuterOrbitBackdrop(nextHighlightMode: GraphHighlightMode) {
    const children = outerOrbitLayer.removeChildren();
    for (const child of children) {
      child.destroy({ children: true });
    }
    populateOuterOrbitBackdrop({
      container: outerOrbitLayer,
      layoutMetrics,
      highlightMode: nextHighlightMode,
      theme,
    });
  }

  syncOuterOrbitBackdrop(highlightMode);

  return {
    guideLayer,
    outerOrbitLayer,
    pcbLayer,
    trunkContainersByTopic,
    busTracesByTopic,
    busJunctionsByTopic,
    tethersByQuest,
    pulseTracks,
    syncOuterOrbitBackdrop,
  };
}

function buildGuideRingsLayer(
  metrics: ComputedLayoutMetrics,
  theme: GraphTheme,
): Container {
  const container = new Container();
  container.eventMode = 'none';
  container.alpha = 0.42;

  const g = new Graphics();
  const guideColor = parseHexColor(theme.palette.canvas.guideRing);
  const innerColor = parseHexColor(theme.palette.canvas.guideRingInner);
  const hasRadialBand = metrics.topicMaxR - metrics.topicMinR > 24;

  if (hasRadialBand) {
    drawDashedCircle(g, 0, 0, metrics.topicMinR, {
      color: guideColor,
      width: 1.2,
      alpha: 0.65,
      dash: 4,
      gap: 12,
    });
    drawDashedCircle(g, 0, 0, metrics.topicMaxR, {
      color: guideColor,
      width: 1.4,
      alpha: 0.85,
      dash: 6,
      gap: 10,
    });
  } else {
    drawDashedCircle(g, 0, 0, metrics.topicRingR, {
      color: guideColor,
      width: 1.5,
      alpha: 1,
      dash: 6,
      gap: 10,
    });
  }

  drawDashedCircle(g, 0, 0, metrics.secGuideR, {
    color: innerColor,
    width: 1.2,
    alpha: 1,
    dash: 3,
    gap: 12,
  });

  container.addChild(g);
  return container;
}

function populateOuterOrbitBackdrop({
  container,
  layoutMetrics,
  highlightMode,
  theme,
}: {
  container: Container;
  layoutMetrics: ComputedLayoutMetrics;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}): void {
  const { outerOrbitR, completedRimR } = layoutMetrics;
  const { highlightOuterOrbit, isTopicFocused } = getOuterOrbitBackdropState(highlightMode);
  const strokeWidth = highlightOuterOrbit ? 2.2 : 1.3;
  const ringOpacity = highlightOuterOrbit ? 0.85 : isTopicFocused ? 0.16 : 0.36;
  const rimOpacity = highlightOuterOrbit ? 0.55 : isTopicFocused ? 0.1 : 0.24;
  const labelOpacity = highlightOuterOrbit ? 0.95 : isTopicFocused ? 0.2 : 0.52;

  const orbitColor = parseHexColor(theme.palette.canvas.outerOrbit);
  const completedColor = parseHexColor(theme.palette.canvas.completedRim);

  const g = new Graphics();
  drawDashedCircle(g, 0, 0, outerOrbitR, {
    color: orbitColor,
    width: strokeWidth,
    alpha: ringOpacity,
    dash: 10,
    gap: 12,
  });

  if (completedRimR > outerOrbitR) {
    drawDashedCircle(g, 0, 0, completedRimR, {
      color: completedColor,
      width: 1.1,
      alpha: rimOpacity,
      dash: 2,
      gap: 16,
    });
  }

  const tickCount = 24;
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const inner = outerOrbitR - (isMajor ? 10 : 5);
    const outer = outerOrbitR + (isMajor ? 10 : 5);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    g.moveTo(cos * inner, sin * inner);
    g.lineTo(cos * outer, sin * outer);
    g.stroke({
      color: orbitColor,
      width: isMajor ? 1.4 : 0.9,
      alpha: ringOpacity * (isMajor ? 0.9 : 0.55),
    });
  }

  container.addChild(g);

  const arcLabel = createCrispText({
    text: theme.labels.outerOrbitArc,
    style: {
      fontFamily: theme.fonts.mono,
      fontSize: 15,
      fill: theme.palette.canvas.outerOrbitLabel,
      letterSpacing: 6,
    },
    anchorX: 0.5,
    anchorY: 1,
    x: 0,
    y: -outerOrbitR - 14,
  });
  arcLabel.alpha = labelOpacity;
  container.addChild(arcLabel);
}

function buildTopicTrunk({
  topic,
  hasReview,
  isStubTopic,
  statusTheme,
  highlightMode,
  theme,
}: {
  topic: RoadmapTopic;
  hasReview: boolean;
  isStubTopic: boolean;
  statusTheme: StatusTheme;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}): { container: Container; centerPoints: Point2D[] } {
  const container = new Container();
  const profile = theme.palette.getTrunkRibbonProfile(topic.sizeNorm ?? 0.5, isStubTopic);
  const ribbon = buildPcbRibbonStrands({
    from: { x: 0, y: 0 },
    to: { x: topic.x, y: topic.y },
    offsets: profile.offsets,
  });

  const centerPoints = parsePolylinePoints(ribbon.center);
  const backingColor = parseHexColor(theme.palette.canvas.traceBacking);
  const traceColor = parseHexColor(statusTheme.trace);
  const strokeWidth = hasReview ? 1.55 : 1.45;

  const g = new Graphics();
  drawPolyline(g, centerPoints, {
    color: backingColor,
    width: profile.backingWidth,
    alpha: 0.68,
  });

  ribbon.strands.forEach((strandStr, idx) => {
    const strandPoints = parsePolylinePoints(strandStr);
    const weight = profile.weights[idx] ?? 1;

    if (statusTheme.dashed) {
      drawDashedPolyline(g, strandPoints, {
        color: traceColor,
        width: strokeWidth,
        alpha: weight,
        dash: 7,
        gap: 5,
      });
    } else {
      drawPolyline(g, strandPoints, {
        color: traceColor,
        width: strokeWidth,
        alpha: weight,
      });
    }
  });

  container.addChild(g);
  container.alpha = getTrunkOpacity({
    mode: highlightMode,
    topicId: topic.id,
    hasReview,
    statusKey: statusTheme.key,
  });

  return { container, centerPoints };
}

function buildTopicBusTraces({
  topic,
  highlightMode,
}: {
  topic: RoadmapTopic;
  highlightMode: GraphHighlightMode;
}): { container: Container; graphics: Graphics[] } {
  const container = new Container();
  const graphics: Graphics[] = [];
  const traces = topic.busTraces ?? [];

  for (const segment of traces) {
    const points = parsePolylinePoints(segment.points);
    const color = parseHexColor(segment.color);
    const g = new Graphics();

    if (segment.isReview) {
      drawPolyline(g, points, {
        color,
        width: segment.width + 4,
        alpha: 0.24,
      });
    }

    if (segment.dashed) {
      drawDashedPolyline(g, points, {
        color,
        width: segment.width,
        alpha: 1,
        dash: segment.isOptional ? 6 : 5,
        gap: segment.isOptional ? 4 : 5,
      });
    } else {
      drawPolyline(g, points, {
        color,
        width: segment.width,
        alpha: 1,
      });
    }

    g.alpha = getBusSegmentOpacity({
      mode: highlightMode,
      topicId: topic.id,
      isReview: segment.isReview,
      isSpine: segment.isSpine,
      isOptional: segment.isOptional,
    });

    container.addChild(g);
    graphics.push(g);
  }

  return { container, graphics };
}

function buildTopicBusJunctions({
  topic,
  highlightMode,
  theme,
}: {
  topic: RoadmapTopic;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}): { container: Container; graphics: Graphics[] } {
  const container = new Container();
  const graphics: Graphics[] = [];
  const junctions = topic.busJunctions ?? [];
  const fillColor = parseHexColor(theme.palette.canvas.junctionFill);

  for (const junction of junctions) {
    const strokeColor = parseHexColor(junction.color);
    const radius = junction.isReview ? 3.2 : 2.6;
    const g = new Graphics();
    g.circle(junction.x, junction.y, radius);
    g.fill({ color: fillColor });
    g.stroke({ color: strokeColor, width: 1.6 });
    g.alpha = getJunctionOpacity({
      mode: highlightMode,
      topicId: topic.id,
      isReview: junction.isReview,
    });

    container.addChild(g);
    graphics.push(g);
  }

  return { container, graphics };
}

function buildQuestTether({
  data,
  quest,
  highlightMode,
  theme,
}: {
  data: VaultRoadmapData;
  quest: SideQuest;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}): Graphics | null {
  if (!quest.relatedTopicId || quest.lifecycle === 'completed') return null;

  const targetTopic = findTopicById(data, quest.relatedTopicId);
  if (!targetTopic) return null;

  const strokeHex = quest.needsReview
    ? theme.palette.quest.tetherReview
    : theme.palette.quest.tetherDefault;
  const points = buildPcbTracePathPoints(
    { x: quest.x, y: quest.y },
    { x: targetTopic.x, y: targetTopic.y },
  );

  const g = new Graphics();
  drawDashedPolyline(g, points, {
    color: parseHexColor(strokeHex),
    width: 1.6,
    alpha: 1,
    dash: 6,
    gap: 7,
  });
  g.alpha = getQuestTetherOpacity({
    mode: highlightMode,
    questId: quest.id,
    needsReview: quest.needsReview,
    relatedTopicId: targetTopic.id,
  });

  return g;
}

function resolveTopicWireStatus(
  topic: RoadmapTopic,
  theme: GraphTheme,
): { hasReview: boolean; isStubTopic: boolean; statusTheme: StatusTheme } {
  const stats = getTopicStats(topic);
  const hasReview = stats.reviewCount > 0;
  const statusTheme = theme.palette.getStatusTheme({
    done: stats.totalDone,
    total: stats.totalItems,
    needsReview: hasReview,
    isTopicHub: true,
  });
  const isStubTopic =
    !topic.hasRoadmapFile || (stats.totalItems === 0 && topic.sections.length === 0);

  return { hasReview, isStubTopic, statusTheme };
}

function getQuestWireStatusKey(quest: SideQuest): StatusKey {
  if (quest.needsReview) return 'review';
  if (quest.lifecycle === 'new') return 'not_started';

  return 'in_progress';
}

export { buildPixiPcbLayer };
export type { BuildPixiPcbLayerOptions, PcbLayerBuildResult, PulseTrack };
