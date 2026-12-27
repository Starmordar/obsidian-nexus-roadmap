import { Graphics } from 'pixi.js';
import type { Text } from 'pixi.js';

import {
  TOPIC_HUB_H,
  TOPIC_HUB_TAB_H,
  TOPIC_HUB_W,
  TOPIC_LABEL_Y,
} from '../../../config/layout-config.ts';
import type { RoadmapTopic, StatusTheme } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import { createCrispText } from '../../draw/create-text-elements.ts';
import { drawPolygonFrame, drawPolygonGlow } from '../../draw/draw-node-primitives.ts';
import { parseHexColor, parseSvgPathVertices } from '../../draw/parse-graph-geometry.ts';

interface TopicHubFrameOptions {
  frameVerts: number[];
  hasReview: boolean;
  statusTheme: StatusTheme;
  theme: GraphTheme;
}

interface TopicHubLabelsOptions {
  topic: RoadmapTopic;
  totalDone: number;
  totalItems: number;
  hasReview: boolean;
  statusTheme: StatusTheme;
  theme: GraphTheme;
}

function drawTopicHubFrame({
  frameVerts,
  hasReview,
  statusTheme,
  theme,
}: TopicHubFrameOptions): Graphics {
  const w = TOPIC_HUB_W;
  const h = TOPIC_HUB_H;
  const innerVerts = parseSvgPathVertices(theme.shapes.topicHubInnerFrame({ width: w, height: h }));
  const borderColor = parseHexColor(statusTheme.border);
  const { glows } = theme.palette;
  const g = new Graphics({ eventMode: 'none' });

  if (hasReview) {
    drawPolygonGlow(g, frameVerts, {
      color: parseHexColor(glows.yellow.color),
      baseWidth: 2.6,
      glowOpacity: glows.yellow.opacity * 1.4,
    });
  } else if (statusTheme.key === 'in_progress') {
    drawPolygonGlow(g, frameVerts, {
      color: parseHexColor(glows.cyan.color),
      baseWidth: 1.9,
      glowOpacity: glows.cyan.opacity * 1.25,
    });
  }

  drawPolygonFrame(g, {
    vertices: frameVerts,
    fillColor: parseHexColor(statusTheme.fill),
    borderColor,
    strokeWidth: hasReview ? 2.6 : 1.9,
    dashed: statusTheme.dashed,
    dash: 6,
    gap: 5,
  });

  g.poly(innerVerts, true).stroke({
    color: borderColor,
    width: 1.15,
    alpha: hasReview ? 0.45 : 0.28,
  });

  for (const py of [-14, -6, 2]) g.rect(-w / 2 - 4, py, 4, 3).rect(w / 2, py, 4, 3);
  g.fill({ color: borderColor, alpha: hasReview ? 0.8 : 0.48 });

  const tabCenterY = -h / 2 - TOPIC_HUB_TAB_H / 2 + 0.5;
  g.roundRect(-w / 2 + 5.5, tabCenterY - 3.2, 2.5, 6.4, 0.5)
    .fill({ color: borderColor, alpha: hasReview ? 0.95 : 0.85 })
    .moveTo(-w / 2 + 5.5, -h / 2)
    .lineTo(2, -h / 2)
    .stroke({ color: borderColor, width: 0.9, alpha: 0.22 });

  return g;
}

function buildTopicHubLabels({
  topic,
  totalDone,
  totalItems,
  hasReview,
  statusTheme,
  theme,
}: TopicHubLabelsOptions): { serialText: Text; counterText: Text; titleText: Text } {
  const w = TOPIC_HUB_W;
  const h = TOPIC_HUB_H;
  const { hub } = theme.palette;

  const serialText = createCrispText({
    text: topic.serial,
    style: {
      fontFamily: theme.fonts.mono,
      fontSize: 6.4,
      fontWeight: '700',
      fill: hasReview ? hub.serialReview : hub.serialDefault,
      letterSpacing: 0.3,
    },
    anchorY: 0.5,
    x: -w / 2 + 11.5,
    y: -h / 2 - TOPIC_HUB_TAB_H / 2 + 0.5,
  });
  serialText.alpha = 0.88;

  const isStub = !topic.hasRoadmapFile || totalItems === 0;
  const counterText = createCrispText({
    text: isStub ? theme.labels.stubText : `${totalDone}/${totalItems}`,
    style: {
      fontFamily: theme.fonts.mono,
      fontSize: isStub ? 16 : 18.5,
      fontWeight: '800',
      fill: statusTheme.art,
    },
    anchorX: 1,
    anchorY: 1,
    x: w / 2 - 2,
    y: -h / 2 - 2,
  });

  const displayLabel = topic.shortLabel || topic.label;
  const titleText = createCrispText({
    text: displayLabel,
    style: {
      fontFamily: theme.fonts.display,
      fontSize: displayLabel.length > 15 ? 10.5 : 12,
      fontWeight: '700',
      fill: statusTheme.text,
      letterSpacing: 0.6,
    },
    anchorX: 0.5,
    anchorY: 0.5,
    y: TOPIC_LABEL_Y - 4,
  });

  return { serialText, counterText, titleText };
}

export { buildTopicHubLabels, drawTopicHubFrame };
export type { TopicHubFrameOptions, TopicHubLabelsOptions };
