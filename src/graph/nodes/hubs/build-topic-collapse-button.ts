import { Container, Graphics, Rectangle } from 'pixi.js';
import type { FederatedPointerEvent } from 'pixi.js';

import { TOPIC_HUB_H, TOPIC_HUB_W } from '../../../config/layout-config.ts';
import type { RoadmapTopic } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import { buildBadgeChip, createCrispText } from '../../draw/create-text-elements.ts';
import { parseHexColor } from '../../draw/parse-graph-geometry.ts';
import type { NodesLayerEventHandlers } from '../../scene/scene-types.ts';
import { bindNodeHover, extractCanvasMouseEvent } from '../bind-node-interaction.ts';

interface BuildTopicCollapseButtonOptions {
  topic: RoadmapTopic;
  isCollapsed: boolean;
  hasReview: boolean;
  theme: GraphTheme;
  hoverFrame: Graphics;
  handlers: NodesLayerEventHandlers;
}

function buildTopicCollapseButton({
  topic,
  isCollapsed,
  hasReview,
  theme,
  hoverFrame,
  handlers,
}: BuildTopicCollapseButtonOptions): Container {
  const { hub } = theme.palette;
  const rectW = isCollapsed ? 34 : 22;
  const strokeHex = hasReview ? hub.collapseReviewBorder : hub.collapseBorder;
  const textFill = isCollapsed
    ? hub.collapseCollapsedText
    : hasReview
      ? hub.collapseReviewBorder
      : hub.collapseText;
  const label = isCollapsed ? `+${topic.sections.length}` : '−';

  const bg = new Graphics({ eventMode: 'none' })
    .roundRect(-12, -11, rectW, 22, 4)
    .fill({ color: parseHexColor(hub.collapseBg) })
    .stroke({ color: parseHexColor(strokeHex), width: 1.4 });

  const txt = createCrispText({
    text: label,
    style: { fontFamily: theme.fonts.mono, fontSize: 11.5, fontWeight: '700', fill: textFill },
    anchorX: 0.5,
    anchorY: 0.5,
    x: isCollapsed ? 5 : -1,
  });

  const btn = new Container({
    x: TOPIC_HUB_W / 2 - 4,
    y: TOPIC_HUB_H / 2 - 4,
    eventMode: 'static',
    interactiveChildren: false,
    cursor: 'pointer',
    hitArea: new Rectangle(-14, -13, rectW + 4, 26),
    children: [bg, txt],
  });

  bindNodeHover({ container: btn, type: 'topic', id: topic.id, hoverFrame, handlers });
  btn.on('pointertap', (event: FederatedPointerEvent) => {
    if (event.button !== 0 || !extractCanvasMouseEvent(event)) return;
    event.stopPropagation();
    handlers.onToggleCollapse(topic.id);
  });

  return btn;
}

function buildTopicReviewBadge(reviewCount: number, theme: GraphTheme): Container {
  const { hub } = theme.palette;
  const revLabel = `${theme.labels.reviewTag} ${reviewCount}`;
  const revWidth = Math.max(58, Math.round(revLabel.length * 6.2 + 14));

  return buildBadgeChip({
    x: -TOPIC_HUB_W / 2 + revWidth / 2,
    y: TOPIC_HUB_H / 2 - 1,
    width: revWidth,
    height: 19,
    bg: hub.revBadgeBg,
    stroke: hub.revBadgeStroke,
    strokeAlpha: 0.78,
    textColor: hub.revBadgeText,
    label: revLabel,
    fontFamily: theme.fonts.mono,
    fontSize: 9,
  });
}

export { buildTopicCollapseButton, buildTopicReviewBadge };
export type { BuildTopicCollapseButtonOptions };
