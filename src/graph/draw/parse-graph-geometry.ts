import { Color } from 'pixi.js';

import type { Point2D } from '../../model/roadmap-types.ts';

interface SampledPolyline {
  points: Point2D[];
  cumulativeLengths: number[];
  totalLength: number;
}

const PAIR_RE = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/g;

function parseHexColor(colorInput: string, fallback = 0x7dcfff): number {
  const cleaned = colorInput.trim();
  if (!cleaned) return fallback;

  try {
    return Color.shared.setValue(cleaned).toNumber();
  } catch {
    return fallback;
  }
}

/**
 * Parses simple `M x,y L x,y ... Z` SVG path strings produced by `theme.shapes`
 * into a flat `[x0, y0, x1, y1, ...]` numeric array suitable for Pixi `Graphics.poly()`.
 */
function parseSvgPathVertices(pathData: string): number[] {
  const vertices: number[] = [];
  PAIR_RE.lastIndex = 0;
  let match = PAIR_RE.exec(pathData);

  while (match !== null) {
    vertices.push(Number(match[1]), Number(match[2]));
    match = PAIR_RE.exec(pathData);
  }

  return vertices;
}

function parsePolylinePoints(pointsStr: string): Point2D[] {
  const points: Point2D[] = [];
  PAIR_RE.lastIndex = 0;
  let match = PAIR_RE.exec(pointsStr);

  while (match !== null) {
    points.push({ x: Number(match[1]), y: Number(match[2]) });
    match = PAIR_RE.exec(pointsStr);
  }

  return points;
}

/**
 * Precomputes cumulative segment lengths once at build time so per-frame pulse
 * sampling runs without re-summing polyline distances every tick.
 */
function createSampledPolyline(points: Point2D[]): SampledPolyline {
  const cumulativeLengths: number[] = [0];
  let totalLength = 0;

  for (let i = 1; i < points.length; i++) {
    totalLength += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    cumulativeLengths.push(totalLength);
  }

  return { points, cumulativeLengths, totalLength };
}

function samplePointAlongPolyline(
  { points, cumulativeLengths, totalLength }: SampledPolyline,
  t: number,
): Point2D {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1 || totalLength <= 0.01) return points[0];

  const targetDist = Math.max(0, Math.min(1, t)) * totalLength;

  for (let i = 0; i < points.length - 1; i++) {
    const startDist = cumulativeLengths[i];
    const endDist = cumulativeLengths[i + 1];
    const segLen = endDist - startDist;
    if (segLen <= 0.001) continue;

    if (targetDist <= endDist || i === points.length - 2) {
      const localT = Math.max(0, Math.min(1, (targetDist - startDist) / segLen));
      const a = points[i];
      const b = points[i + 1];
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
      };
    }
  }

  return points[points.length - 1];
}

export {
  createSampledPolyline,
  parseHexColor,
  parsePolylinePoints,
  parseSvgPathVertices,
  samplePointAlongPolyline,
};
export type { SampledPolyline };
