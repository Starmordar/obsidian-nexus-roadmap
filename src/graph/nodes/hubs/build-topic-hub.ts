import { Container, Polygon } from 'pixi.js';

import {
  TOPIC_HUB_H,
  TOPIC_HUB_TAB_H,
  TOPIC_HUB_W,
  TOPIC_ICON_OFFSET_Y,
  TOPIC_ICON_SCALE,
} from '../../../config/layout-config.ts';
import { getTopicArtSvg } from '../../../config/topic-icons.ts';
import { getTopicStats } from '../../../model/get-roadmap-stats.ts';
import { getTopicHubOpacity } from '../../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../../model/resolve-graph-highlight.ts';
import type { RoadmapTopic } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import type { SvgTextureCache } from '../../draw/create-svg-texture-cache.ts';
import { buildSelectionOverlays } from '../../draw/draw-node-primitives.ts';
import { parseHexColor, parseSvgPathVertices } from '../../draw/parse-graph-geometry.ts';
import type { NodesLayerEventHandlers, NodeVisualRef } from '../../scene/scene-types.ts';
import { bindInteractiveNode } from '../bind-node-interaction.ts';

import { buildTopicCollapseButton, buildTopicReviewBadge } from './build-topic-collapse-button.ts';
import { buildTopicHubLabels, drawTopicHubFrame } from './draw-topic-hub-frame.ts';

interface BuildTopicHubOptions {
  topic: RoadmapTopic;
  isCollapsed: boolean;
  isSelected: boolean;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
  pulsingTargets: Container[];
}

function buildTopicHubNode({
  topic,
  isCollapsed,
  isSelected,
  highlightMode,
  theme,
  textureCache,
  handlers,
  pulsingTargets,
}: BuildTopicHubOptions): NodeVisualRef {
  const stats = getTopicStats(topic);
  const hasReview = stats.reviewCount > 0;
  const statusTheme = theme.palette.getStatusTheme({
    done: stats.totalDone,
    total: stats.totalItems,
    needsReview: hasReview,
    isTopicHub: true,
  });
  const frameVerts = parseSvgPathVertices(
    theme.shapes.topicHubFrame({
      width: TOPIC_HUB_W,
      height: TOPIC_HUB_H,
      tabHeight: TOPIC_HUB_TAB_H,
    }),
  );

  const frame = drawTopicHubFrame({ frameVerts, hasReview, statusTheme, theme });
  const { serialText, counterText, titleText } = buildTopicHubLabels({
    topic,
    totalDone: stats.totalDone,
    totalItems: stats.totalItems,
    hasReview,
    statusTheme,
    theme,
  });

  const iconSize = 100 * TOPIC_ICON_SCALE;
  const iconSprite = textureCache.createIconSprite({
    innerSvg: getTopicArtSvg(topic.folder ?? topic.label, theme.shapes.buildFallbackBadgeSvg),
    color: statusTheme.art,
    size: iconSize,
    y: TOPIC_ICON_OFFSET_Y + iconSize / 2,
  });

  const selectedHex =
    statusTheme.key === 'unmapped' ? theme.palette.hub.selectedStroke : statusTheme.border;
  const { hoverFrame, selectionFrame } = buildSelectionOverlays({
    vertices: frameVerts,
    color: parseHexColor(selectedHex),
    hoverWidth: 3.1,
    selectionWidth: 3.6,
    hoverAlpha: 0.5,
    isSelected,
  });

  const hitBody = new Container();
  hitBody.addChild(
    frame,
    serialText,
    counterText,
    iconSprite,
    titleText,
    hoverFrame,
    selectionFrame,
  );

  if (hasReview) {
    const revBadge = buildTopicReviewBadge(stats.reviewCount, theme);
    hitBody.addChild(revBadge);
    pulsingTargets.push(revBadge);
  }

  bindInteractiveNode({
    container: hitBody,
    hitArea: new Polygon(frameVerts),
    type: 'topic',
    id: topic.id,
    hoverFrame,
    handlers,
  });

  // Keep collapse button as a sibling of hitBody so hitBody's polygon hitArea never clips it.
  const container = new Container({
    x: topic.x,
    y: topic.y,
    scale: topic.scale ?? 1,
    alpha: getTopicHubOpacity({ mode: highlightMode, topicId: topic.id, hasReview }),
  });
  container.addChild(hitBody);

  if (topic.sections.length > 0) {
    container.addChild(
      buildTopicCollapseButton({
        topic,
        isCollapsed,
        hasReview,
        theme,
        hoverFrame,
        handlers,
      }),
    );
  }

  return { container, selectionFrame, hoverFrame };
}

export { buildTopicHubNode };
export type { BuildTopicHubOptions };
