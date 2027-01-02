import { Container, Graphics, Polygon } from 'pixi.js';

import { CENTER_HUB_RADIUS, CENTER_ICON_SCALE } from '../../../config/layout-config.ts';
import { CENTER_ICON_SVG } from '../../../config/topic-icons.ts';
import type { Point2D } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import type { SvgTextureCache } from '../../draw/create-svg-texture-cache.ts';
import { buildSelectionOverlays, drawPolygonGlow } from '../../draw/draw-node-primitives.ts';
import { parseHexColor, parseSvgPathVertices } from '../../draw/parse-graph-geometry.ts';
import type { NodesLayerEventHandlers, NodeVisualRef } from '../../scene/scene-types.ts';
import { bindInteractiveNode } from '../bind-node-interaction.ts';

interface BuildCenterHubOptions {
  corePos?: Point2D;
  isSelected: boolean;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
}

function buildCenterHubNode({
  corePos = { x: 0, y: 0 },
  isSelected,
  theme,
  textureCache,
  handlers,
}: BuildCenterHubOptions): NodeVisualRef {
  const radius = CENTER_HUB_RADIUS;
  const { center, glows } = theme.palette;
  const strokeColor = parseHexColor(center.stroke);

  const outerVerts = parseSvgPathVertices(theme.shapes.centerOuterFrame(radius));
  const innerVerts = parseSvgPathVertices(theme.shapes.centerInnerFrame(radius));
  const mainVerts = parseSvgPathVertices(theme.shapes.centerMainFrame(radius));

  const frame = new Graphics({ eventMode: 'none' })
    .poly(outerVerts, true)
    .fill({ color: parseHexColor(center.innerFill), alpha: 0.92 })
    .stroke({ color: parseHexColor(center.outerStroke), width: 1.8, alpha: 0.85 })
    .poly(innerVerts, true)
    .stroke({ color: strokeColor, width: 1.2, alpha: 0.32 });

  drawPolygonGlow(frame, mainVerts, {
    color: parseHexColor(glows.cyan.color),
    baseWidth: 2.6,
    glowOpacity: glows.cyan.opacity * 1.35,
  });
  frame
    .poly(mainVerts, true)
    .fill({ color: parseHexColor(center.fill) })
    .stroke({ color: strokeColor, width: 2.6 });

  const iconSprite = textureCache.createIconSprite({
    innerSvg: CENTER_ICON_SVG,
    color: center.iconColor,
    strokeOutlineColor: center.fill,
    size: 100 * CENTER_ICON_SCALE,
  });
  const { hoverFrame, selectionFrame } = buildSelectionOverlays({
    vertices: mainVerts,
    color: strokeColor,
    hoverWidth: 3.4,
    selectionWidth: 3.8,
    hoverAlpha: 0.55,
    isSelected,
  });

  const container = new Container({
    x: corePos.x,
    y: corePos.y,
    children: [frame, iconSprite, hoverFrame, selectionFrame],
  });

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

export { buildCenterHubNode };
export type { BuildCenterHubOptions };
