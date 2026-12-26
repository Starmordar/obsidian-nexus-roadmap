import { Container, Graphics, Polygon, Rectangle } from 'pixi.js';
import type { FederatedPointerEvent } from 'pixi.js';

import {
  CENTER_HUB_RADIUS,
  CENTER_ICON_SCALE,
  PILL_H,
  PILL_W,
  TOPIC_HUB_H,
  TOPIC_HUB_TAB_H,
  TOPIC_HUB_W,
  TOPIC_ICON_OFFSET_Y,
  TOPIC_ICON_SCALE,
  TOPIC_LABEL_Y,
} from '../config/layout-config.ts';
import { CENTER_ICON_SVG, getTopicArtSvg } from '../config/topic-icons.ts';
import { splitSectionLabel, wrapPillLines } from '../format/format-pill-label.ts';
import { getSectionStats, getTopicStats } from '../model/get-roadmap-stats.ts';
import {
  getSectionPillOpacity,
  getSideQuestOpacity,
  getTopicHubOpacity,
} from '../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../model/resolve-graph-highlight.ts';
import type {
  RoadmapSection,
  RoadmapTopic,
  SelectedTarget,
  SideQuest,
  StatusTheme,
  VaultRoadmapData,
} from '../model/roadmap-types.ts';
import type { GraphTheme } from '../theme/theme-types.ts';

import type { SvgTextureCache } from './create-svg-texture-cache.ts';
import {
  createCrispText,
  drawDashedEllipse,
  drawDashedPolygon,
  drawPolygonGlow,
  drawRotatedEllipse,
  drawStarSparkle,
  parseHexColor,
  parseSvgPathVertices,
} from './pixi-draw-helpers.ts';

interface NodeVisualRef {
  container: Container;
  selectionFrame: Graphics;
  hoverFrame: Graphics;
}

interface OrbitingDotRef {
  graphics: Graphics;
  rx: number;
  ry: number;
  rotationRad: number;
  baseAngle: number;
  speed: number;
}

interface NodesLayerEventHandlers {
  onSelectNode: (target: SelectedTarget) => void;
  onToggleCollapse: (topicId: string) => void;
  onHoverNode: (type: SelectedTarget['type'], id: string, event: MouseEvent) => void;
  onMoveTooltip: (event: MouseEvent) => void;
  onLeaveNode: () => void;
}

interface BuildPixiNodesLayerOptions {
  data: VaultRoadmapData;
  collapsedTopics: Set<string>;
  selectedTarget: SelectedTarget;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
}

interface NodesLayerBuildResult {
  pillsLayer: Container;
  hubsLayer: Container;
  centerLayer: Container;
  questsLayer: Container;
  nodeRefs: Map<string, NodeVisualRef>;
  pulsingTargets: Container[];
  orbitingDots: OrbitingDotRef[];
}

const MAX_QUEST_PILL_CHARS = 30;

function buildPixiNodesLayer({
  data,
  collapsedTopics,
  selectedTarget,
  highlightMode,
  theme,
  textureCache,
  handlers,
}: BuildPixiNodesLayerOptions): NodesLayerBuildResult {
  const pillsLayer = new Container();
  const hubsLayer = new Container();
  const centerLayer = new Container();
  const questsLayer = new Container();
  const nodeRefs = new Map<string, NodeVisualRef>();
  const pulsingTargets: Container[] = [];
  const orbitingDots: OrbitingDotRef[] = [];

  for (const topic of data.topics) {
    if (!collapsedTopics.has(topic.id)) {
      for (const section of topic.sections) {
        const pill = buildSectionPillNode({
          section,
          selectedTarget,
          highlightMode,
          theme,
          handlers,
          pulsingTargets,
        });
        pillsLayer.addChild(pill.container);
        nodeRefs.set(buildNodeKey('section', section.id), pill);
      }
    }

    const hub = buildTopicHubNode({
      topic,
      isCollapsed: collapsedTopics.has(topic.id),
      isSelected: selectedTarget.type === 'topic' && selectedTarget.id === topic.id,
      highlightMode,
      theme,
      textureCache,
      handlers,
      pulsingTargets,
    });
    hubsLayer.addChild(hub.container);
    nodeRefs.set(buildNodeKey('topic', topic.id), hub);
  }

  const centerHub = buildCenterHubNode({
    isSelected: selectedTarget.type === 'center',
    theme,
    textureCache,
    handlers,
  });
  centerLayer.addChild(centerHub.container);
  nodeRefs.set(buildNodeKey('center', 'center-2026'), centerHub);

  for (const quest of data.sideQuests) {
    const isSelected = selectedTarget.type === 'quest' && selectedTarget.id === quest.id;
    const opacity = getSideQuestOpacity({
      mode: highlightMode,
      questId: quest.id,
      needsReview: quest.needsReview,
      relatedTopicId: quest.relatedTopicId ?? null,
    });

    const questNode =
      quest.lifecycle === 'completed'
        ? buildCompletedQuestNode({
            quest,
            isSelected,
            opacity,
            theme,
            textureCache,
            handlers,
            pulsingTargets,
            orbitingDots,
          })
        : buildActiveQuestNode({
            quest,
            isSelected,
            opacity,
            theme,
            textureCache,
            handlers,
            pulsingTargets,
          });

    questsLayer.addChild(questNode.container);
    nodeRefs.set(buildNodeKey('quest', quest.id), questNode);
  }

  return {
    pillsLayer,
    hubsLayer,
    centerLayer,
    questsLayer,
    nodeRefs,
    pulsingTargets,
    orbitingDots,
  };
}

function buildCenterHubNode({
  isSelected,
  theme,
  textureCache,
  handlers,
}: {
  isSelected: boolean;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
}): NodeVisualRef {
  const container = new Container();
  const radius = CENTER_HUB_RADIUS;
  const { center, glows } = theme.palette;

  const outerVerts = parseSvgPathVertices(theme.shapes.centerOuterFrame(radius));
  const innerVerts = parseSvgPathVertices(theme.shapes.centerInnerFrame(radius));
  const mainVerts = parseSvgPathVertices(theme.shapes.centerMainFrame(radius));

  const frame = new Graphics();
  frame.poly(outerVerts, true);
  frame.fill({ color: parseHexColor(center.innerFill), alpha: 0.92 });
  frame.stroke({ color: parseHexColor(center.outerStroke), width: 1.8, alpha: 0.85 });

  frame.poly(innerVerts, true);
  frame.stroke({ color: parseHexColor(center.stroke), width: 1.2, alpha: 0.32 });

  drawPolygonGlow(frame, mainVerts, {
    color: parseHexColor(glows.cyan.color),
    baseWidth: 2.6,
    glowOpacity: glows.cyan.opacity * 1.35,
  });
  frame.poly(mainVerts, true);
  frame.fill({ color: parseHexColor(center.fill) });
  frame.stroke({ color: parseHexColor(center.stroke), width: 2.6 });
  container.addChild(frame);

  const iconSprite = textureCache.createIconSprite({
    innerSvg: CENTER_ICON_SVG,
    color: center.iconColor,
    strokeOutlineColor: center.fill,
    size: 100 * CENTER_ICON_SCALE,
    x: 0,
    y: 0,
  });
  container.addChild(iconSprite);

  const hoverFrame = buildOutlineOverlay(mainVerts, parseHexColor(center.stroke), 3.4, 0.55);
  const selectionFrame = buildOutlineOverlay(mainVerts, parseHexColor(center.stroke), 3.8, 0.95);
  selectionFrame.visible = isSelected;
  container.addChild(hoverFrame, selectionFrame);

  bindInteractiveNode({
    container,
    hitArea: new Polygon(outerVerts),
    type: 'center',
    id: 'center-2026',
    hoverFrame,
    handlers,
  });

  return { container, selectionFrame, hoverFrame };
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
}: {
  topic: RoadmapTopic;
  isCollapsed: boolean;
  isSelected: boolean;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
  pulsingTargets: Container[];
}): NodeVisualRef {
  const stats = getTopicStats(topic);
  const hasReview = stats.reviewCount > 0;
  const statusTheme = theme.palette.getStatusTheme({
    done: stats.totalDone,
    total: stats.totalItems,
    needsReview: hasReview,
    isTopicHub: true,
  });
  const opacity = getTopicHubOpacity({
    mode: highlightMode,
    topicId: topic.id,
    hasReview,
  });

  const w = TOPIC_HUB_W;
  const h = TOPIC_HUB_H;
  const hubScale = topic.scale ?? 1;
  const { hub, glows } = theme.palette;

  const container = new Container();
  container.position.set(topic.x, topic.y);
  container.scale.set(hubScale);
  container.alpha = opacity;

  const frameVerts = parseSvgPathVertices(
    theme.shapes.topicHubFrame({ width: w, height: h, tabHeight: TOPIC_HUB_TAB_H }),
  );
  const innerVerts = parseSvgPathVertices(
    theme.shapes.topicHubInnerFrame({ width: w, height: h }),
  );
  const borderColor = parseHexColor(statusTheme.border);
  const fillColor = parseHexColor(statusTheme.fill);

  const g = new Graphics();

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

  g.poly(frameVerts, true);
  g.fill({ color: fillColor });
  if (statusTheme.dashed) {
    drawDashedPolygon(g, frameVerts, {
      color: borderColor,
      width: 1.9,
      alpha: 1,
      dash: 6,
      gap: 5,
    });
  } else {
    g.stroke({ color: borderColor, width: hasReview ? 2.6 : 1.9, join: 'miter' });
  }

  g.poly(innerVerts, true);
  g.stroke({ color: borderColor, width: 1.15, alpha: hasReview ? 0.45 : 0.28 });

  // Cyberpunk side pin decorations
  const pinAlpha = hasReview ? 0.8 : 0.48;
  for (const py of [-14, -6, 2]) {
    g.rect(-w / 2 - 4, py, 4, 3);
    g.rect(w / 2, py, 4, 3);
  }
  g.fill({ color: borderColor, alpha: pinAlpha });

  // Top-left serial tab accent bar & divider
  const tabCenterY = -h / 2 - TOPIC_HUB_TAB_H / 2 + 0.5;
  g.roundRect(-w / 2 + 5.5, tabCenterY - 3.2, 2.5, 6.4, 0.5);
  g.fill({ color: borderColor, alpha: hasReview ? 0.95 : 0.85 });

  g.moveTo(-w / 2 + 5.5, -h / 2);
  g.lineTo(2, -h / 2);
  g.stroke({ color: borderColor, width: 0.9, alpha: 0.22 });

  container.addChild(g);

  // Serial label
  const serialText = createCrispText({
    text: topic.serial,
    style: {
      fontFamily: theme.fonts.mono,
      fontSize: 6.4,
      fontWeight: '700',
      fill: hasReview ? hub.serialReview : hub.serialDefault,
      letterSpacing: 0.3,
    },
    anchorX: 0,
    anchorY: 0.5,
    x: -w / 2 + 11.5,
    y: tabCenterY,
  });
  serialText.alpha = 0.88;
  container.addChild(serialText);

  // Top-right progress counter
  const topRightText =
    !topic.hasRoadmapFile || stats.totalItems === 0
      ? theme.labels.stubText
      : `${stats.totalDone}/${stats.totalItems}`;
  const counterText = createCrispText({
    text: topRightText,
    style: {
      fontFamily: theme.fonts.mono,
      fontSize: topRightText === theme.labels.stubText ? 16 : 18.5,
      fontWeight: '800',
      fill: statusTheme.art,
    },
    anchorX: 1,
    anchorY: 1,
    x: w / 2 - 2,
    y: -h / 2 - 2,
  });
  container.addChild(counterText);

  // Topic stencil icon / fallback chemistry badge
  const artSvg = getTopicArtSvg(
    topic.folder ?? topic.label,
    theme.shapes.buildFallbackBadgeSvg,
  );
  const iconSize = 100 * TOPIC_ICON_SCALE;
  const iconSprite = textureCache.createIconSprite({
    innerSvg: artSvg,
    color: statusTheme.art,
    size: iconSize,
    x: 0,
    y: TOPIC_ICON_OFFSET_Y + iconSize / 2,
  });
  container.addChild(iconSprite);

  // Domain title
  const displayLabel = topic.shortLabel || topic.label;
  const labelFontSize = displayLabel.length > 15 ? 10.5 : 12;
  const titleText = createCrispText({
    text: displayLabel,
    style: {
      fontFamily: theme.fonts.display,
      fontSize: labelFontSize,
      fontWeight: '700',
      fill: statusTheme.text,
      letterSpacing: 0.6,
    },
    anchorX: 0.5,
    anchorY: 0.5,
    x: 0,
    y: TOPIC_LABEL_Y - 4,
  });
  container.addChild(titleText);

  // Selection & hover overlays
  const selectedHex =
    statusTheme.key === 'unmapped' ? hub.selectedStroke : statusTheme.border;
  const hoverFrame = buildOutlineOverlay(frameVerts, parseHexColor(selectedHex), 3.1, 0.5);
  const selectionFrame = buildOutlineOverlay(frameVerts, parseHexColor(selectedHex), 3.6, 0.95);
  selectionFrame.visible = isSelected;
  container.addChild(hoverFrame, selectionFrame);

  // Review badge
  if (hasReview) {
    const revLabel = `${theme.labels.reviewTag} ${stats.reviewCount}`;
    const revWidth = Math.max(58, Math.round(revLabel.length * 6.2 + 14));
    const revBadge = buildBadgeChip({
      x: -w / 2 + revWidth / 2,
      y: h / 2 - 1,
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
    container.addChild(revBadge);
    pulsingTargets.push(revBadge);
  }

  bindInteractiveNode({
    container,
    hitArea: new Polygon(frameVerts),
    type: 'topic',
    id: topic.id,
    hoverFrame,
    handlers,
  });

  // Collapse button (added after hub hitArea so its own interactive hitArea takes priority)
  if (topic.sections.length > 0) {
    const collapseBtn = buildTopicCollapseButton({
      topic,
      width: w,
      height: h,
      isCollapsed,
      hasReview,
      theme,
      onToggleCollapse: handlers.onToggleCollapse,
    });
    container.addChild(collapseBtn);
  }

  return { container, selectionFrame, hoverFrame };
}

function buildTopicCollapseButton({
  topic,
  width,
  height,
  isCollapsed,
  hasReview,
  theme,
  onToggleCollapse,
}: {
  topic: RoadmapTopic;
  width: number;
  height: number;
  isCollapsed: boolean;
  hasReview: boolean;
  theme: GraphTheme;
  onToggleCollapse: (topicId: string) => void;
}): Container {
  const { hub } = theme.palette;
  const btn = new Container();
  btn.position.set(width / 2 - 4, height / 2 - 4);

  const rectW = isCollapsed ? 34 : 22;
  const strokeHex = hasReview ? hub.collapseReviewBorder : hub.collapseBorder;
  const textFill = isCollapsed
    ? hub.collapseCollapsedText
    : hasReview
    ? hub.collapseReviewBorder
    : hub.collapseText;
  const label = isCollapsed ? `+${topic.sections.length}` : '−';

  const bg = new Graphics();
  bg.roundRect(-12, -11, rectW, 22, 4);
  bg.fill({ color: parseHexColor(hub.collapseBg) });
  bg.stroke({ color: parseHexColor(strokeHex), width: 1.4 });
  btn.addChild(bg);

  const txt = createCrispText({
    text: label,
    style: {
      fontFamily: theme.fonts.mono,
      fontSize: 11.5,
      fontWeight: '700',
      fill: textFill,
    },
    anchorX: 0.5,
    anchorY: 0.5,
    x: isCollapsed ? 5 : -1,
    y: 0,
  });
  btn.addChild(txt);

  btn.eventMode = 'static';
  btn.cursor = 'pointer';
  btn.hitArea = new Rectangle(-14, -13, rectW + 4, 26);
  btn.on('pointertap', (event: FederatedPointerEvent) => {
    if (!extractCanvasMouseEvent(event)) return;
    event.stopPropagation();
    onToggleCollapse(topic.id);
  });

  return btn;
}

function buildSectionPillNode({
  section,
  selectedTarget,
  highlightMode,
  theme,
  handlers,
  pulsingTargets,
}: {
  section: RoadmapSection;
  selectedTarget: SelectedTarget;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
  handlers: NodesLayerEventHandlers;
  pulsingTargets: Container[];
}): NodeVisualRef {
  const stats = getSectionStats(section);
  const isNice = section.priority === 'nice_to_have';
  const statusTheme = theme.palette.getStatusTheme({
    done: stats.done,
    total: stats.total,
    needsReview: section.needsReview,
    isNice,
  });
  const isSelected = selectedTarget.type === 'section' && selectedTarget.id === section.id;
  const opacity = getSectionPillOpacity({
    mode: highlightMode,
    topicId: section.topicId,
    needsReview: section.needsReview,
  });

  const { pill, glows } = theme.palette;
  const contentLeft = -PILL_W / 2 + (isNice ? 12 : 10);
  const contentRight = PILL_W / 2 - 10;
  const barWidth = contentRight - contentLeft;
  const barFillWidth = stats.isEmpty ? 0 : Math.max(0, Math.round(barWidth * stats.pct));

  const container = new Container();
  container.position.set(section.x, section.y);
  container.alpha = opacity;

  const frameVerts = parseSvgPathVertices(
    theme.shapes.sectionPillFrame({ width: PILL_W, height: PILL_H }),
  );
  const borderColor = parseHexColor(statusTheme.border);
  const strokeWidth = section.needsReview ? 2.2 : isNice ? 1.8 : 1.5;

  const g = new Graphics();

  if (section.needsReview) {
    drawPolygonGlow(g, frameVerts, {
      color: parseHexColor(glows.yellow.color),
      baseWidth: strokeWidth,
      glowOpacity: glows.yellow.opacity * 1.35,
    });
  } else if (statusTheme.key === 'in_progress') {
    const glowToken = isNice ? glows.violet : glows.cyan;
    drawPolygonGlow(g, frameVerts, {
      color: parseHexColor(glowToken.color),
      baseWidth: strokeWidth,
      glowOpacity: glowToken.opacity * 1.25,
    });
  }

  g.poly(frameVerts, true);
  g.fill({ color: parseHexColor(statusTheme.fill) });
  if (statusTheme.dashed) {
    drawDashedPolygon(g, frameVerts, {
      color: borderColor,
      width: strokeWidth,
      alpha: 1,
      dash: 5,
      gap: 4,
    });
  } else {
    g.stroke({ color: borderColor, width: strokeWidth, join: 'miter' });
  }

  if (isNice) {
    g.roundRect(-PILL_W / 2 + 1.5, -PILL_H / 2 + 4, 4.5, PILL_H - 12, 1);
    g.fill({ color: parseHexColor(pill.niceStripe) });
  }

  // Docked progress bar
  g.roundRect(contentLeft, PILL_H / 2 - 8.5, barWidth, 4, 2);
  g.fill({ color: parseHexColor(pill.barTrack) });
  if (barFillWidth > 0) {
    g.roundRect(contentLeft, PILL_H / 2 - 8.5, barFillWidth, 4, 2);
    g.fill({ color: parseHexColor(statusTheme.bar) });
  }

  container.addChild(g);

  // Header chips (index, OPT, REV)
  const { num, title } = splitSectionLabel(section.label);
  addSectionHeaderChips({
    container,
    num,
    isNice,
    needsReview: section.needsReview,
    contentLeft,
    statusTheme,
    theme,
    pulsingTargets,
  });

  // Top-right fraction
  const fracText = stats.isEmpty
    ? theme.labels.stubText
    : stats.done === stats.total
    ? `✓ ${stats.done}/${stats.total}`
    : `${stats.done}/${stats.total}`;
  const fracColor = stats.isEmpty
    ? isNice
      ? pill.emptyNiceFrac
      : pill.emptyDefaultFrac
    : statusTheme.art;
  container.addChild(
    createCrispText({
      text: fracText,
      style: {
        fontFamily: theme.fonts.mono,
        fontSize: 10,
        fontWeight: '700',
        fill: fracColor,
      },
      anchorX: 1,
      anchorY: 0.5,
      x: contentRight,
      y: -PILL_H / 2 + 11.5,
    }),
  );

  // Wrapped 1–2 line title
  const titleLines = wrapPillLines(title, 28);
  if (titleLines.length === 1) {
    container.addChild(
      createCrispText({
        text: titleLines[0],
        style: {
          fontFamily: theme.fonts.body,
          fontSize: 11.2,
          fontWeight: '600',
          fill: statusTheme.text,
        },
        anchorX: 0,
        anchorY: 0.5,
        x: contentLeft,
        y: 3,
      }),
    );
  } else {
    container.addChild(
      createCrispText({
        text: titleLines[0],
        style: {
          fontFamily: theme.fonts.body,
          fontSize: 10.5,
          fontWeight: '600',
          fill: statusTheme.text,
        },
        anchorX: 0,
        anchorY: 0.5,
        x: contentLeft,
        y: -2,
      }),
      createCrispText({
        text: titleLines[1],
        style: {
          fontFamily: theme.fonts.body,
          fontSize: 10.5,
          fontWeight: '600',
          fill: statusTheme.text,
        },
        anchorX: 0,
        anchorY: 0.5,
        x: contentLeft,
        y: 10.5,
      }),
    );
  }

  const selectedHex =
    statusTheme.key === 'unmapped' || statusTheme.key === 'not_started'
      ? isNice
        ? pill.optChipBorder
        : pill.selectedStroke
      : statusTheme.border;
  const hoverFrame = buildOutlineOverlay(frameVerts, parseHexColor(selectedHex), 2.8, 0.5);
  const selectionFrame = buildOutlineOverlay(frameVerts, parseHexColor(selectedHex), 3.3, 0.95);
  selectionFrame.visible = isSelected;
  container.addChild(hoverFrame, selectionFrame);

  bindInteractiveNode({
    container,
    hitArea: new Polygon(frameVerts),
    type: 'section',
    id: section.id,
    hoverFrame,
    handlers,
  });

  return { container, selectionFrame, hoverFrame };
}

function addSectionHeaderChips({
  container,
  num,
  isNice,
  needsReview,
  contentLeft,
  statusTheme,
  theme,
  pulsingTargets,
}: {
  container: Container;
  num: string | null;
  isNice: boolean;
  needsReview: boolean;
  contentLeft: number;
  statusTheme: StatusTheme;
  theme: GraphTheme;
  pulsingTargets: Container[];
}): void {
  const { pill } = theme.palette;
  let cursorX = contentLeft;
  const chipCenterY = -PILL_H / 2 + 11.5;

  if (num) {
    container.addChild(
      buildBadgeChip({
        x: cursorX + 11,
        y: chipCenterY,
        width: 22,
        height: 13,
        bg: pill.numChipBg,
        stroke: statusTheme.border,
        strokeAlpha: 0.5,
        textColor: statusTheme.art,
        label: num,
        fontFamily: theme.fonts.mono,
        fontSize: 8.6,
      }),
    );
    cursorX += 26;
  }

  if (isNice) {
    container.addChild(
      buildBadgeChip({
        x: cursorX + 13,
        y: chipCenterY,
        width: 26,
        height: 13,
        bg: pill.optChipBg,
        stroke: pill.optChipBorder,
        textColor: pill.optChipText,
        label: theme.labels.optionalTag,
        fontFamily: theme.fonts.mono,
        fontSize: 8,
      }),
    );
    cursorX += 30;
  }

  if (needsReview) {
    const revWidth = 40;
    const revChip = buildBadgeChip({
      x: cursorX + revWidth / 2,
      y: chipCenterY,
      width: revWidth,
      height: 13,
      bg: pill.revBadgeBg,
      stroke: pill.revBadgeStroke,
      strokeAlpha: 0.78,
      textColor: pill.revBadgeText,
      label: theme.labels.reviewTag,
      fontFamily: theme.fonts.mono,
      fontSize: 7.8,
    });
    container.addChild(revChip);
    pulsingTargets.push(revChip);
  }
}

function buildCompletedQuestNode({
  quest,
  isSelected,
  opacity,
  theme,
  textureCache,
  handlers,
  pulsingTargets,
  orbitingDots,
}: {
  quest: SideQuest;
  isSelected: boolean;
  opacity: number;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
  pulsingTargets: Container[];
  orbitingDots: OrbitingDotRef[];
}): NodeVisualRef {
  const { quest: questColors, glows, hub } = theme.palette;
  const accentHex = quest.needsReview ? questColors.reviewAccent : questColors.completedAccent;
  const secondaryHex = quest.needsReview
    ? questColors.reviewAccent
    : questColors.completedSecondaryOrbit;
  const frameFillHex = quest.needsReview ? questColors.reviewFill : questColors.completedFill;
  const accentColor = parseHexColor(accentHex);
  const secondaryColor = parseHexColor(secondaryHex);

  const container = new Container();
  container.position.set(quest.x, quest.y);
  container.alpha = opacity;

  // Dual orbital rings
  const halo = new Graphics();
  drawRotatedEllipse(halo, 0, 0, 50, 17, -Math.PI / 6, {
    color: accentColor,
    width: 1.15,
    alpha: 0.5,
  });
  drawDashedEllipse(halo, 0, 0, 50, 17, Math.PI / 6, {
    color: secondaryColor,
    width: 1.05,
    alpha: 0.44,
    dash: 5,
    gap: 5,
  });
  container.addChild(halo);

  // Animated orbiting constellation dots
  const dotA = new Graphics();
  dotA.circle(0, 0, 2.8);
  dotA.fill({ color: accentColor });
  container.addChild(dotA);
  orbitingDots.push({
    graphics: dotA,
    rx: 50,
    ry: 17,
    rotationRad: -Math.PI / 6,
    baseAngle: 0,
    speed: 0.55,
  });

  const dotB = new Graphics();
  dotB.circle(0, 0, 2.4);
  dotB.fill({ color: secondaryColor });
  container.addChild(dotB);
  orbitingDots.push({
    graphics: dotB,
    rx: 50,
    ry: 17,
    rotationRad: Math.PI / 6,
    baseAngle: Math.PI,
    speed: -0.45,
  });

  // Hex frame + inner bezel
  const outerVerts = parseSvgPathVertices(theme.shapes.completedQuestFrame(36));
  const innerVerts = parseSvgPathVertices(theme.shapes.completedQuestInnerFrame(29));
  const glowToken = quest.needsReview ? glows.yellow : glows.emerald;

  const frame = new Graphics();
  drawPolygonGlow(frame, outerVerts, {
    color: parseHexColor(glowToken.color),
    baseWidth: 1.9,
    glowOpacity: glowToken.opacity * 1.3,
  });
  frame.poly(outerVerts, true);
  frame.fill({ color: parseHexColor(frameFillHex) });
  frame.stroke({ color: accentColor, width: 1.9 });

  frame.poly(innerVerts, true);
  frame.fill({ color: parseHexColor(questColors.innerFill), alpha: 0.55 });
  frame.stroke({ color: accentColor, width: 1.1, alpha: 0.38 });
  container.addChild(frame);

  // Chemistry badge
  const elementSvg = theme.shapes.buildFallbackBadgeSvg(quest.label);
  container.addChild(
    textureCache.createIconSprite({
      innerSvg: elementSvg,
      color: accentHex,
      size: 46,
      x: 0,
      y: 0,
    }),
  );

  if (quest.needsReview) {
    const rev = buildBadgeChip({
      x: 36,
      y: -27,
      width: 48,
      height: 17,
      bg: hub.revBadgeBg,
      stroke: hub.revBadgeStroke,
      strokeAlpha: 0.78,
      textColor: hub.revBadgeText,
      label: theme.labels.reviewTag,
      fontFamily: theme.fonts.mono,
      fontSize: 8.5,
    });
    container.addChild(rev);
    pulsingTargets.push(rev);
  }

  const labelPill = buildQuestLabelPill({
    quest,
    accentHex,
    bgHex: questColors.completedLabelBg,
    borderHex: accentHex,
    borderAlpha: 0.6,
    theme,
  });
  container.addChild(labelPill);

  const hoverFrame = buildOutlineOverlay(outerVerts, accentColor, 3.1, 0.55);
  const selectionFrame = buildOutlineOverlay(outerVerts, accentColor, 3.6, 0.95);
  selectionFrame.visible = isSelected;
  container.addChild(hoverFrame, selectionFrame);

  bindInteractiveNode({
    container,
    hitArea: new Rectangle(-70, -45, 140, 112),
    type: 'quest',
    id: quest.id,
    hoverFrame,
    handlers,
  });

  return { container, selectionFrame, hoverFrame };
}

function buildActiveQuestNode({
  quest,
  isSelected,
  opacity,
  theme,
  textureCache,
  handlers,
  pulsingTargets,
}: {
  quest: SideQuest;
  isSelected: boolean;
  opacity: number;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
  pulsingTargets: Container[];
}): NodeVisualRef {
  const { quest: questColors, glows, hub } = theme.palette;
  const isNew = quest.lifecycle === 'new';
  const accentHex = quest.needsReview
    ? questColors.reviewAccent
    : isNew
    ? questColors.newAccent
    : questColors.activeAccent;
  const frameStrokeHex = quest.needsReview
    ? questColors.reviewAccent
    : isNew
    ? questColors.newFrameStroke
    : questColors.activeAccent;
  const frameFillHex = quest.needsReview ? questColors.reviewFill : questColors.activeFill;
  const accentColor = parseHexColor(accentHex);
  const frameStrokeColor = parseHexColor(frameStrokeHex);

  const container = new Container();
  container.position.set(quest.x, quest.y);
  container.alpha = opacity;

  // Orbital halo + sparkles
  const halo = new Graphics();
  halo.alpha = isNew ? 0.36 : 0.74;
  drawDashedEllipse(halo, 0, 0, 54, 30, (-22 * Math.PI) / 180, {
    color: accentColor,
    width: 1,
    alpha: 0.55,
    dash: 2,
    gap: 5.5,
  });
  drawStarSparkle(halo, -56, -24, 5, { color: accentColor, alpha: 0.78 });
  drawStarSparkle(halo, 59, -8, 3.5, { color: accentColor, alpha: 0.68 });
  for (const [dx, dy, r, a] of [
    [-64, 18, 1.2, 0.48],
    [66, -26, 1.2, 0.48],
    [52, 24, 1.2, 0.52],
    [-42, -34, 1.1, 0.45],
  ]) {
    halo.circle(dx, dy, r);
    halo.fill({ color: accentColor, alpha: a });
  }
  container.addChild(halo);

  // Rhombus frame + inner bezel
  const outerVerts = parseSvgPathVertices(theme.shapes.activeQuestFrame(40));
  const innerVerts = parseSvgPathVertices(theme.shapes.activeQuestInnerFrame(33));
  const frameStrokeWidth = quest.needsReview ? 2.2 : 1.85;

  const frame = new Graphics();
  if (quest.needsReview) {
    drawPolygonGlow(frame, outerVerts, {
      color: parseHexColor(glows.yellow.color),
      baseWidth: frameStrokeWidth,
      glowOpacity: glows.yellow.opacity * 1.35,
    });
  } else if (!isNew) {
    drawPolygonGlow(frame, outerVerts, {
      color: parseHexColor(glows.cyan.color),
      baseWidth: frameStrokeWidth,
      glowOpacity: glows.cyan.opacity * 1.25,
    });
  }

  frame.poly(outerVerts, true);
  frame.fill({ color: parseHexColor(frameFillHex) });
  if (isNew) {
    drawDashedPolygon(frame, outerVerts, {
      color: frameStrokeColor,
      width: frameStrokeWidth,
      alpha: 1,
      dash: 5,
      gap: 4,
    });
  } else {
    frame.stroke({ color: frameStrokeColor, width: frameStrokeWidth });
  }

  frame.poly(innerVerts, true);
  frame.fill({ color: parseHexColor(questColors.innerFill), alpha: 0.5 });
  frame.stroke({ color: accentColor, width: 1, alpha: 0.35 });
  container.addChild(frame);

  // Chemistry badge
  const elementSvg = theme.shapes.buildFallbackBadgeSvg(quest.label);
  container.addChild(
    textureCache.createIconSprite({
      innerSvg: elementSvg,
      color: accentHex,
      size: 46,
      x: 0,
      y: 0,
    }),
  );

  // Top progress / NEW chip
  addActiveQuestTopChip({ container, quest, accentHex, theme, pulsingTargets });

  if (quest.needsReview) {
    const rev = buildBadgeChip({
      x: 38,
      y: -24,
      width: 48,
      height: 17,
      bg: hub.revBadgeBg,
      stroke: hub.revBadgeStroke,
      strokeAlpha: 0.78,
      textColor: hub.revBadgeText,
      label: theme.labels.reviewTag,
      fontFamily: theme.fonts.mono,
      fontSize: 8.5,
    });
    container.addChild(rev);
    pulsingTargets.push(rev);
  }

  const labelPill = buildQuestLabelPill({
    quest,
    accentHex,
    bgHex: questColors.labelBg,
    borderHex: quest.needsReview ? questColors.reviewAccent : questColors.labelBorder,
    borderAlpha: 1,
    theme,
  });
  container.addChild(labelPill);

  const selectedHex = quest.needsReview ? questColors.reviewAccent : questColors.activeAccent;
  const hoverFrame = buildOutlineOverlay(outerVerts, parseHexColor(selectedHex), 3.1, 0.55);
  const selectionFrame = buildOutlineOverlay(outerVerts, parseHexColor(selectedHex), 3.6, 0.95);
  selectionFrame.visible = isSelected;
  container.addChild(hoverFrame, selectionFrame);

  bindInteractiveNode({
    container,
    hitArea: new Rectangle(-70, -60, 140, 126),
    type: 'quest',
    id: quest.id,
    hoverFrame,
    handlers,
  });

  return { container, selectionFrame, hoverFrame };
}

function addActiveQuestTopChip({
  container,
  quest,
  accentHex,
  theme,
  pulsingTargets,
}: {
  container: Container;
  quest: SideQuest;
  accentHex: string;
  theme: GraphTheme;
  pulsingTargets: Container[];
}): void {
  const { quest: questColors } = theme.palette;
  const accentColor = parseHexColor(accentHex);

  if (quest.lifecycle === 'new') {
    const chip = new Container();
    chip.position.set(0, -48);
    const verts = parseSvgPathVertices(
      theme.shapes.questBadgeChip({ width: 54, height: 17, cut: 4 }),
    );
    const g = new Graphics();
    g.poly(verts, true);
    g.fill({ color: parseHexColor(questColors.labelBg) });
    g.stroke({ color: accentColor, width: 1.1 });
    chip.addChild(g);

    const beacon = new Graphics();
    beacon.circle(-15, 0, 3);
    beacon.fill({ color: accentColor });
    chip.addChild(beacon);
    pulsingTargets.push(beacon);

    chip.addChild(
      createCrispText({
        text: theme.labels.newQuestTag,
        style: {
          fontFamily: theme.fonts.mono,
          fontSize: 8.6,
          fontWeight: '700',
          fill: accentHex,
          letterSpacing: 0.5,
        },
        anchorX: 0.5,
        anchorY: 0.5,
        x: 5,
        y: 0,
      }),
    );

    container.addChild(chip);
    return;
  }

  const chip = new Container();
  chip.position.set(0, -50);
  const barW = 46;
  const fillW = Math.max(0, Math.round(barW * quest.pct));
  const verts = parseSvgPathVertices(
    theme.shapes.questBadgeChip({ width: 62, height: 22, cut: 4 }),
  );
  const g = new Graphics();
  g.poly(verts, true);
  g.fill({ color: parseHexColor(questColors.labelBg) });
  g.stroke({ color: accentColor, width: 1.1 });
  g.roundRect(-barW / 2, 4, barW, 3.5, 1.5);
  g.fill({ color: parseHexColor(questColors.barTrack) });
  if (fillW > 0) {
    g.roundRect(-barW / 2, 4, fillW, 3.5, 1.5);
    g.fill({ color: accentColor });
  }
  chip.addChild(g);

  chip.addChild(
    createCrispText({
      text: `${quest.done}/${quest.total}`,
      style: {
        fontFamily: theme.fonts.mono,
        fontSize: 9.5,
        fontWeight: '800',
        fill: accentHex,
      },
      anchorX: 0.5,
      anchorY: 0.5,
      x: 0,
      y: -3.5,
    }),
  );

  container.addChild(chip);
}

function buildQuestLabelPill({
  quest,
  accentHex,
  bgHex,
  borderHex,
  borderAlpha,
  theme,
}: {
  quest: SideQuest;
  accentHex: string;
  bgHex: string;
  borderHex: string;
  borderAlpha: number;
  theme: GraphTheme;
}): Container {
  const { quest: questColors } = theme.palette;
  const displayLabel = truncateQuestLabel(quest.label);
  const pillW = Math.max(132, Math.round(displayLabel.length * 6.8 + 26));
  const verts = parseSvgPathVertices(
    theme.shapes.questBadgeChip({ width: pillW, height: 22, cut: 5 }),
  );

  const chip = new Container();
  chip.position.set(0, 52);

  const g = new Graphics();
  g.poly(verts, true);
  g.fill({ color: parseHexColor(bgHex), alpha: 0.96 });
  g.stroke({ color: parseHexColor(borderHex), width: 1.15, alpha: borderAlpha });
  g.roundRect(-pillW / 2 + 2, -7, 3, 14, 1);
  g.fill({ color: parseHexColor(accentHex) });
  chip.addChild(g);

  chip.addChild(
    createCrispText({
      text: displayLabel,
      style: {
        fontFamily: theme.fonts.body,
        fontSize: 11.2,
        fontWeight: '600',
        fill: quest.needsReview ? questColors.labelReviewText : questColors.labelText,
      },
      anchorX: 0.5,
      anchorY: 0.5,
      x: 2,
      y: 0,
    }),
  );

  return chip;
}

function buildBadgeChip({
  x,
  y,
  width,
  height,
  bg,
  stroke,
  strokeAlpha = 1,
  textColor,
  label,
  fontFamily,
  fontSize,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  bg: string;
  stroke: string;
  strokeAlpha?: number;
  textColor: string;
  label: string;
  fontFamily: string;
  fontSize: number;
}): Container {
  const chip = new Container();
  chip.position.set(x, y);

  const g = new Graphics();
  g.roundRect(-width / 2, -height / 2, width, height, 2);
  g.fill({ color: parseHexColor(bg) });
  g.stroke({ color: parseHexColor(stroke), width: 1.1, alpha: strokeAlpha });
  chip.addChild(g);

  chip.addChild(
    createCrispText({
      text: label,
      style: {
        fontFamily,
        fontSize,
        fontWeight: '700',
        fill: textColor,
      },
      anchorX: 0.5,
      anchorY: 0.5,
      x: 0,
      y: 0,
    }),
  );

  return chip;
}

function buildOutlineOverlay(
  vertices: number[],
  color: number,
  width: number,
  alpha: number,
): Graphics {
  const g = new Graphics();
  g.eventMode = 'none';
  drawPolygonGlow(g, vertices, {
    color,
    baseWidth: width,
    glowOpacity: alpha * 0.75,
    layers: 2,
  });
  g.poly(vertices, true);
  g.stroke({ color, width, alpha, join: 'miter' });
  g.visible = false;

  return g;
}

function bindInteractiveNode({
  container,
  hitArea,
  type,
  id,
  hoverFrame,
  handlers,
}: {
  container: Container;
  hitArea: Polygon | Rectangle;
  type: SelectedTarget['type'];
  id: string;
  hoverFrame: Graphics;
  handlers: NodesLayerEventHandlers;
}): void {
  container.eventMode = 'static';
  container.cursor = 'pointer';
  container.hitArea = hitArea;

  container.on('pointertap', (event: FederatedPointerEvent) => {
    if (!extractCanvasMouseEvent(event)) return;
    event.stopPropagation();
    handlers.onSelectNode({ type, id } as SelectedTarget);
  });

  container.on('pointerover', (event: FederatedPointerEvent) => {
    const native = extractCanvasMouseEvent(event);
    if (!native) return;
    hoverFrame.visible = true;
    handlers.onHoverNode(type, id, native);
  });

  container.on('pointermove', (event: FederatedPointerEvent) => {
    const native = extractCanvasMouseEvent(event);
    if (!native) {
      if (hoverFrame.visible) {
        hoverFrame.visible = false;
        handlers.onLeaveNode();
      }
      return;
    }
    handlers.onMoveTooltip(native);
  });

  container.on('pointerout', () => {
    hoverFrame.visible = false;
    handlers.onLeaveNode();
  });
}

function extractCanvasMouseEvent(event: FederatedPointerEvent): MouseEvent | null {
  const native = event.nativeEvent as MouseEvent | undefined;
  if (!native || typeof native.clientX !== 'number' || typeof native.clientY !== 'number') {
    return null;
  }

  // PixiJS v8 listens at window level, so overlays (search modal, header, menus)
  // can still hit-test nodes underneath unless we verify the target is our canvas.
  const target = native.target as { tagName?: string; classList?: DOMTokenList } | null;
  if (target?.tagName !== 'CANVAS' || !target.classList?.contains('cr-skill-canvas')) {
    return null;
  }

  return native;
}

function truncateQuestLabel(label: string): string {
  if (label.length <= MAX_QUEST_PILL_CHARS) return label;

  return `${label.slice(0, MAX_QUEST_PILL_CHARS - 1).trimEnd()}…`;
}

function buildNodeKey(type: string, id: string): string {
  return `${type}:${id}`;
}

export { buildNodeKey, buildPixiNodesLayer };
export type {
  BuildPixiNodesLayerOptions,
  NodesLayerBuildResult,
  NodesLayerEventHandlers,
  NodeVisualRef,
  OrbitingDotRef,
};
