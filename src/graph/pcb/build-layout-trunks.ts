import { Container, Graphics } from 'pixi.js';

import { getWireRenderPriority } from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type { LayoutTrunkTrace, Point2D } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { drawDashedPolyline, drawPolyline } from '../draw/draw-dashed-shapes.ts';
import { createSampledPolyline, parseHexColor } from '../draw/parse-graph-geometry.ts';
import type { LayoutTrunkVisual, PulseTrack } from '../scene/scene-types.ts';

import { resolveTopicGroupOpacity } from './build-distribution-vias.ts';

interface BuildLayoutTrunksOptions {
  traces: LayoutTrunkTrace[];
  highlightMode: GraphHighlightMode;
  reviewTopicIds: ReadonlySet<string>;
  theme: GraphTheme;
}

const RIBBON5_OFFSETS = [-6, -3, 0, 3, 6];
const RIBBON5_WEIGHTS = [0.52, 0.78, 1.0, 0.78, 0.52];
const BUNDLE3_OFFSETS = [-4, 0, 4];
const BUNDLE3_WEIGHTS = [0.72, 1.0, 0.72];
const MAX_PULSE_TRACKS = 36;
const MITER_LIMIT_RATIO = 2.4;

function buildLayoutTrunks({
  traces,
  highlightMode,
  reviewTopicIds,
  theme,
}: BuildLayoutTrunksOptions): {
  visuals: LayoutTrunkVisual[];
  pulseTracks: PulseTrack[];
  entries: Array<{ priority: number; container: Container }>;
} {
  const visuals: LayoutTrunkVisual[] = [];
  const pulseTracks: PulseTrack[] = [];
  const entries: Array<{ priority: number; container: Container }> = [];
  const backingColor = parseHexColor(theme.palette.canvas.traceBacking);

  traces.forEach((trace, idx) => {
    const cleanPoints = deduplicatePoints(trace.points);
    if (cleanPoints.length < 2) return;

    const g = drawLayoutTrunkGraphics(trace, cleanPoints, backingColor);
    const alpha = resolveTopicGroupOpacity({
      mode: highlightMode,
      topicIds: trace.topicIds,
      isReview: trace.isReview,
      statusKey: trace.statusKey,
      reviewTopicIds,
      hoveredTopicId: null,
    });
    const container = new Container({
      alpha,
      eventMode: 'none',
      interactiveChildren: false,
      children: [g],
    });

    visuals.push({ container, trace });
    entries.push({ priority: getWireRenderPriority(trace.statusKey), container });

    const isActive = trace.statusKey === 'in_progress' || trace.isReview;
    if (isActive && pulseTracks.length < MAX_PULSE_TRACKS) {
      pulseTracks.push({
        polyline: createSampledPolyline(cleanPoints),
        color: parseHexColor(trace.color),
        speed: trace.isReview ? 0.34 : 0.22,
        phase: (idx * 0.27) % 1,
        topicId: trace.topicIds[0] ?? trace.id,
        isReview: trace.isReview,
        sourceContainer: container,
      });
    }
  });

  return { visuals, pulseTracks, entries };
}

function drawLayoutTrunkGraphics(
  trace: LayoutTrunkTrace,
  points: Point2D[],
  backingColor: number,
): Graphics {
  const g = new Graphics({ eventMode: 'none' });
  const color = parseHexColor(trace.color);
  const isDashed = Boolean(trace.dashed);

  if (trace.style === 'ribbon5') {
    const strokeWidth = trace.width ?? (trace.isReview ? 1.55 : 1.45);
    const ribbonPoints = hasShortLeg(points, 8.5) ? [points[0], points[points.length - 1]] : points;
    drawPolyline(g, ribbonPoints, { color: backingColor, width: 15, alpha: 0.68 });
    if (trace.isReview) drawPolyline(g, ribbonPoints, { color, width: 18, alpha: 0.14 });
    drawParallelStrands(g, ribbonPoints, {
      offsets: RIBBON5_OFFSETS,
      weights: RIBBON5_WEIGHTS,
      color,
      width: strokeWidth,
      dashed: isDashed,
    });
    return g;
  }

  if (trace.style === 'bundle3') {
    const strokeWidth = trace.width ?? (trace.isReview ? 1.85 : 1.65);
    drawPolyline(g, points, { color: backingColor, width: 11.5, alpha: 0.72 });
    if (trace.isReview) drawPolyline(g, points, { color, width: 15, alpha: 0.18 });
    drawParallelStrands(g, points, {
      offsets: BUNDLE3_OFFSETS,
      weights: BUNDLE3_WEIGHTS,
      color,
      width: strokeWidth,
      dashed: isDashed,
    });
    return g;
  }

  const strokeWidth = trace.width ?? (trace.isReview ? 2.4 : 2.0);
  drawPolyline(g, points, { color: backingColor, width: strokeWidth + 3.4, alpha: 0.56 });
  if (trace.isReview) drawPolyline(g, points, { color, width: strokeWidth + 5, alpha: 0.2 });
  if (isDashed) {
    drawDashedPolyline(g, points, { color, width: strokeWidth, alpha: 0.92, dash: 7, gap: 5 });
  } else {
    drawPolyline(g, points, { color, width: strokeWidth, alpha: 0.94 });
  }

  return g;
}

function drawParallelStrands(
  g: Graphics,
  points: Point2D[],
  options: {
    offsets: readonly number[];
    weights: readonly number[];
    color: number;
    width: number;
    dashed: boolean;
  },
): void {
  const { offsets, weights, color, width, dashed } = options;

  offsets.forEach((offset, idx) => {
    const strand = offsetPolylineSafe(points, offset);
    const alpha = weights[idx] ?? 1;
    if (dashed) {
      drawDashedPolyline(g, strand, { color, width, alpha, dash: 7, gap: 5 });
      return;
    }
    drawPolyline(g, strand, { color, width, alpha });
  });
}

function offsetPolylineSafe(points: Point2D[], offset: number): Point2D[] {
  if (points.length < 2 || Math.abs(offset) < 1e-6) return points;

  const normals: Point2D[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy) || 1;
    normals.push({ x: -dy / len, y: dx / len });
  }

  const maxMiter = Math.abs(offset) * MITER_LIMIT_RATIO;
  const out: Point2D[] = [
    { x: points[0].x + normals[0].x * offset, y: points[0].y + normals[0].y * offset },
  ];

  for (let i = 1; i < points.length - 1; i++) {
    const nPrev = normals[i - 1];
    const nNext = normals[i];
    const bx = nPrev.x + nNext.x;
    const by = nPrev.y + nNext.y;
    const denom = bx * nNext.x + by * nNext.y;

    if (Math.abs(denom) < 0.25) {
      out.push({ x: points[i].x + nNext.x * offset, y: points[i].y + nNext.y * offset });
      continue;
    }

    const scale = offset / denom;
    const ox = bx * scale;
    const oy = by * scale;
    const dist = Math.hypot(ox, oy);
    const clampFactor = dist > maxMiter ? maxMiter / dist : 1;
    out.push({ x: points[i].x + ox * clampFactor, y: points[i].y + oy * clampFactor });
  }

  const lastNormal = normals[normals.length - 1];
  const lastPoint = points[points.length - 1];
  out.push({
    x: lastPoint.x + lastNormal.x * offset,
    y: lastPoint.y + lastNormal.y * offset,
  });

  return out;
}

function deduplicatePoints(points: Point2D[]): Point2D[] {
  if (points.length === 0) return [];
  const cleaned: Point2D[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    if (Math.hypot(points[i].x - prev.x, points[i].y - prev.y) > 0.5) cleaned.push(points[i]);
  }
  return cleaned;
}

function hasShortLeg(points: Point2D[], minLen: number): boolean {
  if (points.length <= 2) return false;
  for (let i = 0; i < points.length - 1; i++) {
    if (Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y) < minLen) {
      return true;
    }
  }
  return false;
}

export { buildLayoutTrunks };
export type { BuildLayoutTrunksOptions };
