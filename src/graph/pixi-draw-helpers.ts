import { Graphics, Text, TextStyle } from 'pixi.js';
import type { TextStyleOptions } from 'pixi.js';

import type { Point2D } from '../model/roadmap-types.ts';

interface DashedStrokeStyle {
  color: number;
  width: number;
  alpha: number;
  dash: number;
  gap: number;
}

interface GlowStrokeOptions {
  color: number;
  baseWidth: number;
  glowOpacity: number;
  layers?: number;
}

interface CrispTextOptions {
  text: string;
  style: TextStyleOptions;
  anchorX?: number;
  anchorY?: number;
  x?: number;
  y?: number;
  resolution?: number;
}

const DEFAULT_TEXT_RESOLUTION = 3;

function parseHexColor(hex: string, fallback = 0x7dcfff): number {
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    const expanded = cleaned
      .split('')
      .map(ch => ch + ch)
      .join('');
    const parsed = Number.parseInt(expanded, 16);
    return Number.isNaN(parsed) ? fallback : parsed;
  }

  const parsed = Number.parseInt(cleaned.slice(0, 6), 16);
  return Number.isNaN(parsed) ? fallback : parsed;
}

/**
 * Parses simple `M x,y L x,y ... Z` SVG path strings produced by `theme.shapes`
 * into a flat `[x0, y0, x1, y1, ...]` numeric array suitable for Pixi `Graphics.poly()`.
 */
function parseSvgPathVertices(pathData: string): number[] {
  const vertices: number[] = [];
  const pairRe = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/g;
  let match: RegExpExecArray | null = pairRe.exec(pathData);

  while (match !== null) {
    vertices.push(Number(match[1]), Number(match[2]));
    match = pairRe.exec(pathData);
  }

  return vertices;
}

function parsePolylinePoints(pointsStr: string): Point2D[] {
  const points: Point2D[] = [];
  const pairRe = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/g;
  let match: RegExpExecArray | null = pairRe.exec(pointsStr);

  while (match !== null) {
    points.push({ x: Number(match[1]), y: Number(match[2]) });
    match = pairRe.exec(pointsStr);
  }

  return points;
}

function drawPolyline(
  graphics: Graphics,
  points: Point2D[],
  { color, width, alpha }: { color: number; width: number; alpha: number },
): void {
  if (points.length < 2 || alpha <= 0) return;

  graphics.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    graphics.lineTo(points[i].x, points[i].y);
  }
  graphics.stroke({ color, width, alpha, join: 'miter', cap: 'butt' });
}

function drawDashedPolyline(
  graphics: Graphics,
  points: Point2D[],
  { color, width, alpha, dash, gap }: DashedStrokeStyle,
): void {
  if (points.length < 2 || alpha <= 0) return;

  const patternLen = Math.max(1, dash + gap);
  let patternOffset = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 0.01) continue;

    const ux = dx / segLen;
    const uy = dy / segLen;
    let dist = 0;

    while (dist < segLen) {
      const phase = patternOffset % patternLen;
      if (phase < dash) {
        const drawLen = Math.min(dash - phase, segLen - dist);
        const x1 = start.x + ux * dist;
        const y1 = start.y + uy * dist;
        const x2 = start.x + ux * (dist + drawLen);
        const y2 = start.y + uy * (dist + drawLen);
        graphics.moveTo(x1, y1);
        graphics.lineTo(x2, y2);
        dist += drawLen;
        patternOffset += drawLen;
      } else {
        const skipLen = Math.min(patternLen - phase, segLen - dist);
        dist += skipLen;
        patternOffset += skipLen;
      }
    }
  }

  graphics.stroke({ color, width, alpha, cap: 'butt' });
}

function drawDashedPolygon(
  graphics: Graphics,
  vertices: number[],
  style: DashedStrokeStyle,
): void {
  if (vertices.length < 6) return;

  const points: Point2D[] = [];
  for (let i = 0; i < vertices.length; i += 2) {
    points.push({ x: vertices[i], y: vertices[i + 1] });
  }
  points.push(points[0]);

  drawDashedPolyline(graphics, points, style);
}

function drawDashedCircle(
  graphics: Graphics,
  cx: number,
  cy: number,
  radius: number,
  { color, width, alpha, dash, gap }: DashedStrokeStyle,
): void {
  if (radius <= 0 || alpha <= 0) return;

  const circumference = Math.PI * 2 * radius;
  const stepAngle = ((dash + gap) / circumference) * Math.PI * 2;
  const dashAngle = (dash / circumference) * Math.PI * 2;
  const count = Math.max(1, Math.floor((Math.PI * 2) / stepAngle));

  for (let i = 0; i < count; i++) {
    const startAngle = i * stepAngle;
    const endAngle = startAngle + dashAngle;
    const sx = cx + Math.cos(startAngle) * radius;
    const sy = cy + Math.sin(startAngle) * radius;
    graphics.moveTo(sx, sy);
    graphics.arc(cx, cy, radius, startAngle, endAngle);
  }

  graphics.stroke({ color, width, alpha });
}

function drawDashedEllipse(
  graphics: Graphics,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotationRad: number,
  style: DashedStrokeStyle,
): void {
  const segments = 64;
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);
  const points: Point2D[] = [];

  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const lx = Math.cos(theta) * rx;
    const ly = Math.sin(theta) * ry;
    points.push({
      x: cx + lx * cosR - ly * sinR,
      y: cy + lx * sinR + ly * cosR,
    });
  }

  drawDashedPolyline(graphics, points, style);
}

function drawRotatedEllipse(
  graphics: Graphics,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotationRad: number,
  { color, width, alpha }: { color: number; width: number; alpha: number },
): void {
  const segments = 64;
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);
  const points: Point2D[] = [];

  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const lx = Math.cos(theta) * rx;
    const ly = Math.sin(theta) * ry;
    points.push({
      x: cx + lx * cosR - ly * sinR,
      y: cy + lx * sinR + ly * cosR,
    });
  }

  drawPolyline(graphics, points, { color, width, alpha });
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
    graphics.poly(vertices, true);
    graphics.stroke({ color, width, alpha, join: 'miter' });
  }
}

function drawStarSparkle(
  graphics: Graphics,
  cx: number,
  cy: number,
  radius: number,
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
  graphics.poly(pts, true);
  graphics.fill({ color, alpha });
}

function createCrispText({
  text,
  style,
  anchorX = 0,
  anchorY = 0,
  x = 0,
  y = 0,
  resolution = DEFAULT_TEXT_RESOLUTION,
}: CrispTextOptions): Text {
  const label = new Text({
    text,
    style: new TextStyle(style),
    resolution,
  });
  label.anchor.set(anchorX, anchorY);
  label.position.set(x, y);

  return label;
}

function computePolylineLength(points: Point2D[]): number {
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    total += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
  }

  return total;
}

function samplePointAlongPolyline(points: Point2D[], t: number): Point2D {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];

  const totalLen = computePolylineLength(points);
  if (totalLen <= 0.01) return points[0];

  const clampedT = Math.max(0, Math.min(1, t));
  let targetDist = clampedT * totalLen;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen <= 0.001) continue;

    if (targetDist <= segLen || i === points.length - 2) {
      const localT = Math.max(0, Math.min(1, targetDist / segLen));
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
      };
    }

    targetDist -= segLen;
  }

  return points[points.length - 1];
}

export {
  computePolylineLength,
  createCrispText,
  drawDashedCircle,
  drawDashedEllipse,
  drawDashedPolygon,
  drawDashedPolyline,
  drawPolygonGlow,
  drawPolyline,
  drawRotatedEllipse,
  drawStarSparkle,
  parseHexColor,
  parsePolylinePoints,
  parseSvgPathVertices,
  samplePointAlongPolyline,
};
export type { CrispTextOptions, DashedStrokeStyle, GlowStrokeOptions };
