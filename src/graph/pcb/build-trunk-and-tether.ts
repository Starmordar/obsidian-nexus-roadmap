import { Container, Graphics } from 'pixi.js';

import { buildPcbRibbonStrands, buildPcbTracePathPoints } from '../../layout/build-pcb-trace.ts';
import { findTopicById } from '../../model/find-roadmap-target.ts';
import { getQuestTetherOpacity, getTrunkOpacity } from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type {
  Point2D,
  RoadmapTopic,
  SideQuest,
  StatusTheme,
  VaultRoadmapData,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { drawDashedPolyline, drawPolyline } from '../draw/draw-dashed-shapes.ts';
import { parseHexColor, parsePolylinePoints } from '../draw/parse-graph-geometry.ts';

interface BuildTopicTrunkOptions {
  topic: RoadmapTopic;
  hasReview: boolean;
  isStubTopic: boolean;
  statusTheme: StatusTheme;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}

interface BuildQuestTetherOptions {
  data: VaultRoadmapData;
  quest: SideQuest;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}

function buildTopicTrunk({
  topic,
  hasReview,
  isStubTopic,
  statusTheme,
  highlightMode,
  theme,
}: BuildTopicTrunkOptions): { container: Container; centerPoints: Point2D[] } {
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

  const g = new Graphics({ eventMode: 'none' });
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
      return;
    }

    drawPolyline(g, strandPoints, { color: traceColor, width: strokeWidth, alpha: weight });
  });

  const alpha = getTrunkOpacity({
    mode: highlightMode,
    topicId: topic.id,
    hasReview,
    statusKey: statusTheme.key,
  });
  const container = new Container({
    alpha,
    eventMode: 'none',
    interactiveChildren: false,
    children: [g],
  });

  return { container, centerPoints };
}

function buildQuestTether({
  data,
  quest,
  highlightMode,
  theme,
}: BuildQuestTetherOptions): Graphics | null {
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

  const g = new Graphics({
    eventMode: 'none',
    alpha: getQuestTetherOpacity({
      mode: highlightMode,
      questId: quest.id,
      needsReview: quest.needsReview,
      relatedTopicId: targetTopic.id,
    }),
  });
  drawDashedPolyline(g, points, {
    color: parseHexColor(strokeHex),
    width: 1.6,
    alpha: 1,
    dash: 6,
    gap: 7,
  });

  return g;
}

export { buildQuestTether, buildTopicTrunk };
export type { BuildQuestTetherOptions, BuildTopicTrunkOptions };
