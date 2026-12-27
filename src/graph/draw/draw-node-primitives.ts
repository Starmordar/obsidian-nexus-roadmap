import { Graphics } from 'pixi.js';

import { drawDashedPolygon } from './draw-dashed-shapes.ts';

interface GlowStrokeOptions {
  color: number;
  baseWidth: number;
  glowOpacity: number;
  layers?: number;
}

interface PolygonFrameOptions {
  vertices: number[];
  fillColor: number;
  borderColor: number;
  strokeWidth: number;
  dashed?: boolean;
  dash?: number;
  gap?: number;
}

interface SelectionOverlaysOptions {
  vertices: number[];
  color: number;
  hoverWidth: number;
  selectionWidth: number;
  hoverAlpha: number;
  isSelected: boolean;
}

interface OutlineOverlayOptions {
  vertices: number[];
  color: number;
  width: number;
  alpha: number;
}

/**
 * Draws a layered neon bloom halo around a closed polygon without allocating
 * expensive per-node WebGL render-target blur filters.
 */
function drawPolygonGlow(
  graphics: Graphics,
  vertices: number[],
  { color, baseWidth, glowOpacity, layers = 3 }: GlowStrokeOptions,
): void {
  if (vertices.length < 6 || glowOpacity <= 0) return;

  for (let layer = layers; layer >= 1; layer--) {
    const width = baseWidth + layer * 3.4;
    const alpha = (glowOpacity * 0.42) / (layer * 1.15);
    graphics.poly(vertices, true).stroke({ color, width, alpha, join: 'miter' });
  }
}

function drawPolygonFrame(
  graphics: Graphics,
  { vertices, fillColor, borderColor, strokeWidth, dashed, dash = 5, gap = 4 }: PolygonFrameOptions,
): void {
  graphics.poly(vertices, true).fill({ color: fillColor });
  if (dashed) {
    drawDashedPolygon(graphics, vertices, {
      color: borderColor,
      width: strokeWidth,
      alpha: 1,
      dash,
      gap,
    });
    return;
  }
  graphics.stroke({ color: borderColor, width: strokeWidth, join: 'miter' });
}

function buildSelectionOverlays({
  vertices,
  color,
  hoverWidth,
  selectionWidth,
  hoverAlpha,
  isSelected,
}: SelectionOverlaysOptions): { hoverFrame: Graphics; selectionFrame: Graphics } {
  const hoverFrame = buildOutlineOverlay({ vertices, color, width: hoverWidth, alpha: hoverAlpha });
  const selectionFrame = buildOutlineOverlay({
    vertices,
    color,
    width: selectionWidth,
    alpha: 0.95,
  });
  selectionFrame.visible = isSelected;

  return { hoverFrame, selectionFrame };
}

function drawStarSparkle(
  graphics: Graphics,
  { cx, cy, radius }: { cx: number; cy: number; radius: number },
  { color, alpha }: { color: number; alpha: number },
): void {
  const inner = radius * 0.24;
  const pts = [
    cx,
    cy - radius,
    cx + inner,
    cy - inner,
    cx + radius,
    cy,
    cx + inner,
    cy + inner,
    cx,
    cy + radius,
    cx - inner,
    cy + inner,
    cx - radius,
    cy,
    cx - inner,
    cy - inner,
  ];
  graphics.poly(pts, true).fill({ color, alpha });
}

function buildOutlineOverlay({ vertices, color, width, alpha }: OutlineOverlayOptions): Graphics {
  const g = new Graphics({ eventMode: 'none', visible: false });
  drawPolygonGlow(g, vertices, { color, baseWidth: width, glowOpacity: alpha * 0.75, layers: 2 });
  g.poly(vertices, true).stroke({ color, width, alpha, join: 'miter' });
  return g;
}

export { buildSelectionOverlays, drawPolygonFrame, drawPolygonGlow, drawStarSparkle };
export type { GlowStrokeOptions, PolygonFrameOptions, SelectionOverlaysOptions };
