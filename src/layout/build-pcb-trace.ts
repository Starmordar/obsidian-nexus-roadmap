import type { Point2D } from '../model/roadmap-types.ts';

interface BuildPcbRibbonOptions {
  from: Point2D;
  to: Point2D;
  offsets: number[];
}

function buildPcbTracePathPoints(from: Point2D, to: Point2D): Point2D[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);

  let raw: Point2D[];
  if (adx > ady) {
    const diag = ady;
    const mx = from.x + Math.sign(dx) * (adx - diag) * 0.55;
    const my = from.y;
    const nx = mx + Math.sign(dx) * diag;
    const ny = to.y;
    raw = [from, { x: mx, y: my }, { x: nx, y: ny }, to];
  } else {
    const diag = adx;
    const mx = from.x;
    const my = from.y + Math.sign(dy) * (ady - diag) * 0.55;
    const nx = to.x;
    const ny = my + Math.sign(dy) * diag;
    raw = [from, { x: mx, y: my }, { x: nx, y: ny }, to];
  }

  return deduplicateAdjacentPoints(raw);
}

function buildPcbTracePoints(from: Point2D, to: Point2D): string {
  return formatCleanPolyline(buildPcbTracePathPoints(from, to));
}

/**
 * Generates parallel mitered 45-degree PCB ribbon wire strands between two points.
 * Falls back to a straight bundle if any interior segment is too short for the ribbon width.
 */
function buildPcbRibbonStrands({
  from,
  to,
  offsets,
}: BuildPcbRibbonOptions): { center: string; strands: string[] } {
  let basePoints = buildPcbTracePathPoints(from, to);
  const maxAbsOffset = Math.max(0, ...offsets.map(offset => Math.abs(offset)));

  if (basePoints.length > 2 && maxAbsOffset > 0 && hasShortSegment(basePoints, maxAbsOffset * 1.35)) {
    basePoints = [from, to];
  }

  return {
    center: formatFixedPolyline(basePoints),
    strands: offsets.map(offset => formatFixedPolyline(offsetPolyline(basePoints, offset))),
  };
}

function formatCleanPolyline(points: Point2D[]): string {
  if (points.length === 0) return '';

  return deduplicateAdjacentPoints(points)
    .map(point => `${Math.round(point.x)},${Math.round(point.y)}`)
    .join(' ');
}

function deduplicateAdjacentPoints(points: Point2D[]): Point2D[] {
  const cleaned: Point2D[] = [points[0]];

  for (let i = 1; i < points.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    if (Math.hypot(points[i].x - prev.x, points[i].y - prev.y) > 0.5) {
      cleaned.push(points[i]);
    }
  }

  return cleaned;
}

function hasShortSegment(points: Point2D[], minLength: number): boolean {
  for (let i = 0; i < points.length - 1; i++) {
    const segLen = Math.hypot(
      points[i + 1].x - points[i].x,
      points[i + 1].y - points[i].y,
    );
    if (segLen < minLength) return true;
  }

  return false;
}

/**
 * Offsets a polyline by perpendicular distance `offset` using exact miter joints
 * so parallel 45-degree PCB ribbon wires keep constant spacing around every bend.
 */
function offsetPolyline(points: Point2D[], offset: number): Point2D[] {
  if (points.length < 2 || Math.abs(offset) < 1e-6) return points;

  const normals: Point2D[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy) || 1;
    normals.push({ x: -dy / len, y: dx / len });
  }

  const out: Point2D[] = [
    {
      x: points[0].x + normals[0].x * offset,
      y: points[0].y + normals[0].y * offset,
    },
  ];

  for (let i = 1; i < points.length - 1; i++) {
    const nPrev = normals[i - 1];
    const nNext = normals[i];
    const bx = nPrev.x + nNext.x;
    const by = nPrev.y + nNext.y;
    const denom = bx * nNext.x + by * nNext.y;

    if (Math.abs(denom) < 0.2) {
      out.push({
        x: points[i].x + nNext.x * offset,
        y: points[i].y + nNext.y * offset,
      });
    } else {
      const scale = offset / denom;
      out.push({
        x: points[i].x + bx * scale,
        y: points[i].y + by * scale,
      });
    }
  }

  const lastNormal = normals[normals.length - 1];
  const lastPoint = points[points.length - 1];
  out.push({
    x: lastPoint.x + lastNormal.x * offset,
    y: lastPoint.y + lastNormal.y * offset,
  });

  return out;
}

function formatFixedPolyline(points: Point2D[]): string {
  return points.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
}

export {
  buildPcbRibbonStrands,
  buildPcbTracePathPoints,
  buildPcbTracePoints,
  formatCleanPolyline,
};
export type { BuildPcbRibbonOptions };
