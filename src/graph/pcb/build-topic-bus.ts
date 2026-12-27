import { Container, Graphics } from 'pixi.js';

import { getBusSegmentOpacity, getJunctionOpacity } from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type { RoadmapTopic } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { drawDashedPolyline, drawPolyline } from '../draw/draw-dashed-shapes.ts';
import { parseHexColor, parsePolylinePoints } from '../draw/parse-graph-geometry.ts';

interface BuildTopicBusJunctionsOptions {
  topic: RoadmapTopic;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}

function buildTopicBusTraces(
  topic: RoadmapTopic,
  highlightMode: GraphHighlightMode,
): { container: Container; graphics: Graphics[] } {
  const container = new Container({ eventMode: 'none', interactiveChildren: false });
  const graphics: Graphics[] = [];

  for (const segment of topic.busTraces ?? []) {
    const points = parsePolylinePoints(segment.points);
    const color = parseHexColor(segment.color);
    const g = new Graphics({ eventMode: 'none' });

    if (segment.isReview) {
      drawPolyline(g, points, { color, width: segment.width + 4, alpha: 0.24 });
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
      drawPolyline(g, points, { color, width: segment.width, alpha: 1 });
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

function buildTopicBusJunctions({ topic, highlightMode, theme }: BuildTopicBusJunctionsOptions): {
  container: Container;
  graphics: Graphics[];
} {
  const container = new Container({ eventMode: 'none', interactiveChildren: false });
  const graphics: Graphics[] = [];
  const fillColor = parseHexColor(theme.palette.canvas.junctionFill);

  for (const junction of topic.busJunctions ?? []) {
    const radius = junction.isReview ? 3.2 : 2.6;
    const g = new Graphics({
      eventMode: 'none',
      alpha: getJunctionOpacity({
        mode: highlightMode,
        topicId: topic.id,
        isReview: junction.isReview,
      }),
    })
      .circle(junction.x, junction.y, radius)
      .fill({ color: fillColor })
      .stroke({ color: parseHexColor(junction.color), width: 1.6 });

    container.addChild(g);
    graphics.push(g);
  }

  return { container, graphics };
}

export { buildTopicBusJunctions, buildTopicBusTraces };
export type { BuildTopicBusJunctionsOptions };
