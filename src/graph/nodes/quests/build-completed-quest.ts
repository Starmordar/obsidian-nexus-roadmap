import { Container, Graphics, Rectangle } from 'pixi.js';

import { getQuestLabelPillWidth } from '../../../layout/peripherals/quest-footprint.ts';
import type { SideQuest } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import type { SvgTextureCache } from '../../draw/create-svg-texture-cache.ts';
import { buildSelectionOverlays, drawPolygonGlow } from '../../draw/draw-node-primitives.ts';
import { parseHexColor, parseSvgPathVertices } from '../../draw/parse-graph-geometry.ts';
import type {
  NodesLayerEventHandlers,
  NodeVisualRef,
  OrbitingDotRef,
} from '../../scene/scene-types.ts';
import { bindInteractiveNode } from '../bind-node-interaction.ts';

import { buildQuestLabelPill, buildQuestReviewBadge } from './build-quest-chips.ts';
import { buildCompletedQuestOrbit } from './draw-quest-halos.ts';

interface BuildCompletedQuestOptions {
  quest: SideQuest;
  isSelected: boolean;
  opacity: number;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
  pulsingTargets: Container[];
  orbitingDots: OrbitingDotRef[];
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
}: BuildCompletedQuestOptions): NodeVisualRef {
  const { quest: colors, glows } = theme.palette;
  const accentHex = quest.needsReview ? colors.reviewAccent : colors.completedAccent;
  const secondaryHex = quest.needsReview ? colors.reviewAccent : colors.completedSecondaryOrbit;
  const accentColor = parseHexColor(accentHex);

  const { halo, dotA, dotB } = buildCompletedQuestOrbit({
    accentColor,
    secondaryColor: parseHexColor(secondaryHex),
    orbitingDots,
  });

  const outerVerts = parseSvgPathVertices(theme.shapes.completedQuestFrame(36));
  const innerVerts = parseSvgPathVertices(theme.shapes.completedQuestInnerFrame(29));
  const glowToken = quest.needsReview ? glows.yellow : glows.emerald;
  const fillHex = quest.needsReview ? colors.reviewFill : colors.completedFill;

  const frame = new Graphics({ eventMode: 'none' });
  drawPolygonGlow(frame, outerVerts, {
    color: parseHexColor(glowToken.color),
    baseWidth: 1.9,
    glowOpacity: glowToken.opacity * 1.3,
  });
  frame
    .poly(outerVerts, true)
    .fill({ color: parseHexColor(fillHex) })
    .stroke({ color: accentColor, width: 1.9 })
    .poly(innerVerts, true)
    .fill({ color: parseHexColor(colors.innerFill), alpha: 0.55 })
    .stroke({ color: accentColor, width: 1.1, alpha: 0.38 });

  const iconSprite = textureCache.createIconSprite({
    innerSvg: theme.shapes.buildFallbackBadgeSvg(quest.label),
    color: accentHex,
    size: 46,
  });
  const labelPill = buildQuestLabelPill({
    quest,
    accentHex,
    bgHex: colors.completedLabelBg,
    borderHex: accentHex,
    borderAlpha: 0.6,
    theme,
  });
  const { hoverFrame, selectionFrame } = buildSelectionOverlays({
    vertices: outerVerts,
    color: accentColor,
    hoverWidth: 3.1,
    selectionWidth: 3.6,
    hoverAlpha: 0.55,
    isSelected,
  });

  const container = new Container({ x: quest.x, y: quest.y, alpha: opacity });
  container.addChild(halo, dotA, dotB, frame, iconSprite, labelPill, hoverFrame, selectionFrame);

  if (quest.needsReview) {
    const rev = buildQuestReviewBadge({ x: 36, y: -27, theme });
    container.addChild(rev);
    pulsingTargets.push(rev);
  }

  const halfHitW = Math.max(70, Math.ceil(getQuestLabelPillWidth(quest.label) / 2));
  bindInteractiveNode({
    container,
    hitArea: new Rectangle(-halfHitW, -44, halfHitW * 2, 110),
    type: 'quest',
    id: quest.id,
    hoverFrame,
    handlers,
  });

  return { container, selectionFrame, hoverFrame };
}

export { buildCompletedQuestNode };
export type { BuildCompletedQuestOptions };
