import type { Graphics } from 'pixi.js';

import type { Point2D } from '../../model/roadmap-types.ts';

interface SolidStrokeStyle {
  color: number;
  width: number;
  alpha: number;
}

interface DashedStrokeStyle extends SolidStrokeStyle {
  dash: number;
  gap: number;
}

interface EllipseGeometry {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotationRad: number;
}

const ELLIPSE_SEGMENTS = 64;

function drawPolyline(
  graphics: Graphics,
  points: Point2D[],
  { color, width, alpha }: SolidStrokeStyle,
): void {
  if (points.length < 2 || alpha <= 0) return;

  graphics.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) graphics.lineTo(points[i].x, points[i].y);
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
    const dx = points[i + 1].x - start.x;
    const dy = points[i + 1].y - start.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 0.01) continue;

    const ux = dx / segLen;
    const uy = dy / segLen;
    let dist = 0;

    while (dist < segLen) {
      const phase = patternOffset % patternLen;
      if (phase < dash) {
        const step = Math.min(dash - phase, segLen - dist);
        graphics
          .moveTo(start.x + ux * dist, start.y + uy * dist)
          .lineTo(start.x + ux * (dist + step), start.y + uy * (dist + step));
        dist += step;
        patternOffset += step;
      } else {
        const skip = Math.min(patternLen - phase, segLen - dist);
        dist += skip;
        patternOffset += skip;
      }
    }
  }

  graphics.stroke({ color, width, alpha, cap: 'butt' });
}

function drawDashedPolygon(graphics: Graphics, vertices: number[], style: DashedStrokeStyle): void {
  if (vertices.length < 6) return;

  const points: Point2D[] = [];
  for (let i = 0; i < vertices.length; i += 2) points.push({ x: vertices[i], y: vertices[i + 1] });
  points.push(points[0]);
  drawDashedPolyline(graphics, points, style);
}

function drawDashedCircle(
  graphics: Graphics,
  { cx, cy, radius }: { cx: number; cy: number; radius: number },
  { color, width, alpha, dash, gap }: DashedStrokeStyle,
): void {
  if (radius <= 0 || alpha <= 0) return;

  const circumference = Math.PI * 2 * radius;
  const stepAngle = ((dash + gap) / circumference) * Math.PI * 2;
  const dashAngle = (dash / circumference) * Math.PI * 2;
  const count = Math.max(1, Math.floor((Math.PI * 2) / stepAngle));

  for (let i = 0; i < count; i++) {
    const startAngle = i * stepAngle;
    graphics
      .moveTo(cx + Math.cos(startAngle) * radius, cy + Math.sin(startAngle) * radius)
      .arc(cx, cy, radius, startAngle, startAngle + dashAngle);
  }

  graphics.stroke({ color, width, alpha });
}

function drawDashedEllipse(
  graphics: Graphics,
  ellipse: EllipseGeometry,
  style: DashedStrokeStyle,
): void {
  drawDashedPolyline(graphics, sampleRotatedEllipsePoints(ellipse), style);
}

function drawRotatedEllipse(
  graphics: Graphics,
  ellipse: EllipseGeometry,
  style: SolidStrokeStyle,
): void {
  drawPolyline(graphics, sampleRotatedEllipsePoints(ellipse), style);
}

function sampleRotatedEllipsePoints({ cx, cy, rx, ry, rotationRad }: EllipseGeometry): Point2D[] {
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);
  const points: Point2D[] = [];

  for (let i = 0; i <= ELLIPSE_SEGMENTS; i++) {
    const theta = (i / ELLIPSE_SEGMENTS) * Math.PI * 2;
    const lx = Math.cos(theta) * rx;
    const ly = Math.sin(theta) * ry;
    points.push({ x: cx + lx * cosR - ly * sinR, y: cy + lx * sinR + ly * cosR });
  }

  return points;
}

export {
  drawDashedCircle,
  drawDashedEllipse,
  drawDashedPolygon,
  drawDashedPolyline,
  drawPolyline,
  drawRotatedEllipse,
};
export type { DashedStrokeStyle, EllipseGeometry, SolidStrokeStyle };
