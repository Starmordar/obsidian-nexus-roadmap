import type { AABB } from '../../src/layout/geometry/hub-bounds.ts';
import type { Point2D } from '../../src/model/roadmap-types.ts';

interface Segment2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const CROSS_T_EPS = 1e-4;
const ENDPOINT_EPS = 1e-2;

function computeProperSegmentCrossing(a: Segment2D, b: Segment2D): Point2D | null {
  if (
    Math.max(a.x1, a.x2) < Math.min(b.x1, b.x2) ||
    Math.max(b.x1, b.x2) < Math.min(a.x1, a.x2) ||
    Math.max(a.y1, a.y2) < Math.min(b.y1, b.y2) ||
    Math.max(b.y1, b.y2) < Math.min(a.y1, a.y2)
  ) {
    return null;
  }

  const dax = a.x2 - a.x1;
  const day = a.y2 - a.y1;
  const dbx = b.x2 - b.x1;
  const dby = b.y2 - b.y1;
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) <= 1e-9) return null;

  const qpx = b.x1 - a.x1;
  const qpy = b.y1 - a.y1;
  const t = (qpx * dby - qpy * dbx) / denom;
  const u = (qpx * day - qpy * dax) / denom;
  if (t <= CROSS_T_EPS || t >= 1 - CROSS_T_EPS || u <= CROSS_T_EPS || u >= 1 - CROSS_T_EPS) {
    return null;
  }

  const ix = a.x1 + t * dax;
  const iy = a.y1 + t * day;
  const nearEndpoint =
    isNearPoint(ix, iy, a.x1, a.y1) ||
    isNearPoint(ix, iy, a.x2, a.y2) ||
    isNearPoint(ix, iy, b.x1, b.y1) ||
    isNearPoint(ix, iy, b.x2, b.y2);

  return nearEndpoint ? null : { x: ix, y: iy };
}

function segmentIntersectsBox(seg: Segment2D, box: AABB): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const checks: Array<[number, number]> = [
    [-dx, seg.x1 - box.left],
    [dx, box.right - seg.x1],
    [-dy, seg.y1 - box.top],
    [dy, box.bottom - seg.y1],
  ];

  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
      continue;
    }
    const ratio = q / p;
    if (p < 0) {
      if (ratio > t1) return false;
      if (ratio > t0) t0 = ratio;
    } else {
      if (ratio < t0) return false;
      if (ratio < t1) t1 = ratio;
    }
  }
  return t1 - t0 > 1e-4;
}

function appendPolylineSegments(points: readonly Point2D[], out: Segment2D[]): void {
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    if (!Number.isFinite(p1.x) || !Number.isFinite(p1.y) || !Number.isFinite(p2.x) || !Number.isFinite(p2.y)) {
      continue;
    }
    out.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
  }
}

function isNearPoint(x1: number, y1: number, x2: number, y2: number): boolean {
  return Math.abs(x1 - x2) <= ENDPOINT_EPS && Math.abs(y1 - y2) <= ENDPOINT_EPS;
}

export { appendPolylineSegments, computeProperSegmentCrossing, segmentIntersectsBox };
export type { Segment2D };
