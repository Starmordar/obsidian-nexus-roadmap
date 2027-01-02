import { Container, Graphics, Rectangle } from 'pixi.js';

import { getQuestLabelPillWidth } from '../../../layout/peripherals/quest-footprint.ts';
import type { SideQuest } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import type { SvgTextureCache } from '../../draw/create-svg-texture-cache.ts';
import {
  buildSelectionOverlays,
  drawPolygonFrame,
  drawPolygonGlow,
} from '../../draw/draw-node-primitives.ts';
import { parseHexColor, parseSvgPathVertices } from '../../draw/parse-graph-geometry.ts';
import type { NodesLayerEventHandlers, NodeVisualRef } from '../../scene/scene-types.ts';
import { bindInteractiveNode } from '../bind-node-interaction.ts';

import { buildActiveQuestTopChip } from './build-active-quest-chip.ts';
import { buildQuestLabelPill, buildQuestReviewBadge } from './build-quest-chips.ts';
import { drawActiveQuestHalo } from './draw-quest-halos.ts';

interface BuildActiveQuestOptions {
  quest: SideQuest;
  isSelected: boolean;
  opacity: number;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
  pulsingTargets: Container[];
}

function buildActiveQuestNode({
  quest,
  isSelected,
  opacity,
  theme,
  textureCache,
  handlers,
  pulsingTargets,
}: BuildActiveQuestOptions): NodeVisualRef {
  const { quest: colors, glows } = theme.palette;
  const isNew = quest.lifecycle === 'new';
  const accentHex = quest.needsReview
    ? colors.reviewAccent
    : isNew
      ? colors.newAccent
      : colors.activeAccent;
  const strokeHex = quest.needsReview
    ? colors.reviewAccent
    : isNew
      ? colors.newFrameStroke
      : colors.activeAccent;
  const accentColor = parseHexColor(accentHex);

  const outerVerts = parseSvgPathVertices(theme.shapes.activeQuestFrame(40));
  const innerVerts = parseSvgPathVertices(theme.shapes.activeQuestInnerFrame(33));
  const strokeWidth = quest.needsReview ? 2.2 : 1.85;
  const frame = new Graphics({ eventMode: 'none' });

  if (quest.needsReview) {
    drawPolygonGlow(frame, outerVerts, {
      color: parseHexColor(glows.yellow.color),
      baseWidth: strokeWidth,
      glowOpacity: glows.yellow.opacity * 1.35,
    });
  } else if (!isNew) {
    drawPolygonGlow(frame, outerVerts, {
      color: parseHexColor(glows.cyan.color),
      baseWidth: strokeWidth,
      glowOpacity: glows.cyan.opacity * 1.25,
    });
  }

  drawPolygonFrame(frame, {
    vertices: outerVerts,
    fillColor: parseHexColor(quest.needsReview ? colors.reviewFill : colors.activeFill),
    borderColor: parseHexColor(strokeHex),
    strokeWidth,
    dashed: isNew,
  });
  frame
    .poly(innerVerts, true)
    .fill({ color: parseHexColor(colors.innerFill), alpha: 0.5 })
    .stroke({ color: accentColor, width: 1, alpha: 0.35 });

  const iconSprite = textureCache.createIconSprite({
    innerSvg: theme.shapes.buildFallbackBadgeSvg(quest.label),
    color: accentHex,
    size: 46,
  });
  const topChip = buildActiveQuestTopChip({ quest, accentHex, theme, pulsingTargets });
  const labelPill = buildQuestLabelPill({
    quest,
    accentHex,
    bgHex: colors.labelBg,
    borderHex: quest.needsReview ? colors.reviewAccent : colors.labelBorder,
    borderAlpha: 1,
    theme,
  });

  const selectedHex = quest.needsReview ? colors.reviewAccent : colors.activeAccent;
  const { hoverFrame, selectionFrame } = buildSelectionOverlays({
    vertices: outerVerts,
    color: parseHexColor(selectedHex),
    hoverWidth: 3.1,
    selectionWidth: 3.6,
    hoverAlpha: 0.55,
    isSelected,
  });

  const container = new Container({ x: quest.x, y: quest.y, alpha: opacity });
  container.addChild(
    drawActiveQuestHalo(accentColor, isNew),
    frame,
    iconSprite,
    topChip,
    labelPill,
    hoverFrame,
    selectionFrame,
  );

  if (quest.needsReview) {
    const rev = buildQuestReviewBadge({ x: 38, y: -24, theme });
    container.addChild(rev);
    pulsingTargets.push(rev);
  }

  const halfHitW = Math.max(70, Math.ceil(getQuestLabelPillWidth(quest.label) / 2));
  bindInteractiveNode({
    container,
    hitArea: new Rectangle(-halfHitW, -62, halfHitW * 2, 128),
    type: 'quest',
    id: quest.id,
    hoverFrame,
    handlers,
  });

  return { container, selectionFrame, hoverFrame };
}

export { buildActiveQuestNode };
export type { BuildActiveQuestOptions };
