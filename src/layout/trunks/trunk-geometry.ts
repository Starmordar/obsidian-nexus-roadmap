import type { Point2D } from '../../model/roadmap-types.ts';
import { CORE_RADIUS, TRACE_PITCH } from '../floorplan/constants.ts';
import type { HalfPlane, PlacedModule, PlacedShelf } from '../floorplan/types.ts';

/**
 * Exact Mode A vertical-lane topological ordering (innermost -> outermost |x|):
 * - North: farthest shelf first, outermost domain (j = k-1) down to innermost (j = 0).
 * - South: farthest shelf first, innermost domain (j = 0) up to outermost (j = k-1).
 */
function orderModeAQuadrantTracks(
  shelvesNearToFar: readonly PlacedShelf[],
  halfPlane: HalfPlane,
): Array<{ shelf: PlacedShelf; mod: PlacedModule; slotIndex: number }> {
  const ordered: Array<{ shelf: PlacedShelf; mod: PlacedModule; slotIndex: number }> = [];

  for (let s = shelvesNearToFar.length - 1; s >= 0; s--) {
    const shelf = shelvesNearToFar[s];
    if (halfPlane === 'north') {
      for (let j = shelf.modules.length - 1; j >= 0; j--) {
        ordered.push({ shelf, mod: shelf.modules[j], slotIndex: j });
      }
    } else {
      for (let j = 0; j < shelf.modules.length; j++) {
        ordered.push({ shelf, mod: shelf.modules[j], slotIndex: j });
      }
    }
  }

  return ordered;
}

function computeSpineLaneOffsets(
  count: number,
  startOffset: number,
  preferredPitch: number,
  maxOffset: number,
): number[] {
  if (count <= 0) return [];
  if (count === 1) return [startOffset];

  const pitch = Math.min(preferredPitch, (maxOffset - startOffset) / (count - 1));
  return Array.from({ length: count }, (_, idx) => Number((startOffset + idx * pitch).toFixed(2)));
}

function computeDualWingExitYs(count: number, coreY: number): number[] {
  if (count === 1) return [coreY];
  if (count === 2) return [coreY - 24, coreY + 24];

  const step = Math.min(28, 64 / (count - 1));
  const halfSpan = ((count - 1) * step) / 2;
  return Array.from({ length: count }, (_, idx) => Math.round(coreY - halfSpan + idx * step));
}

function assignRiverTurnXs(
  entries: ReadonlyArray<{ startY: number; targetY: number }>,
  coreX: number,
  sign: 1 | -1,
  spineHalfW: number,
): number[] {
  const result = new Array<number>(entries.length);
  const upIndices: number[] = [];
  const downIndices: number[] = [];

  for (let i = 0; i < entries.length; i++) {
    if (entries[i].targetY < entries[i].startY) upIndices.push(i);
    else downIndices.push(i);
  }

  const innerOffset = CORE_RADIUS + 16;
  const outerOffset = spineHalfW - 14;
  const assignGroup = (indices: number[], reverse: boolean) => {
    const ordered = reverse ? indices.toReversed() : indices;
    const step = ordered.length <= 1 ? 0 : Math.min(TRACE_PITCH, (outerOffset - innerOffset) / (ordered.length - 1));
    for (let k = 0; k < ordered.length; k++) {
      result[ordered[k]] = Math.round(coreX + sign * (innerOffset + k * step));
    }
  };

  assignGroup(upIndices, false);
  assignGroup(downIndices, true);
  return result;
}

/**
 * Bevels every interior 90° corner of an orthogonal polyline with a 45° chamfer
 * clamped to at most 40% of either adjacent leg length so parallel tracks stay disjoint.
 */
function applyCornerChamfers(points: readonly Point2D[], bevel: number): Point2D[] {
  const clean = deduplicatePoints(points);
  if (clean.length <= 2) return clean;

  const out: Point2D[] = [clean[0]];
  for (let i = 1; i < clean.length - 1; i++) {
    const prev = clean[i - 1];
    const curr = clean[i];
    const next = clean[i + 1];
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len1 = Math.hypot(dx1, dy1);
    const len2 = Math.hypot(dx2, dy2);
    const cut = Math.min(bevel, len1 * 0.4, len2 * 0.4);

    if (len1 < 2 || len2 < 2 || Math.abs(dx1 * dy2 - dy1 * dx2) < 1e-3 || cut < 1.5) {
      out.push(curr);
      continue;
    }

    out.push(
      { x: Number((curr.x - (dx1 / len1) * cut).toFixed(2)), y: Number((curr.y - (dy1 / len1) * cut).toFixed(2)) },
      { x: Number((curr.x + (dx2 / len2) * cut).toFixed(2)), y: Number((curr.y + (dy2 / len2) * cut).toFixed(2)) },
    );
  }

  out.push(clean[clean.length - 1]);
  return deduplicatePoints(out);
}

function deduplicatePoints(points: readonly Point2D[]): Point2D[] {
  if (points.length === 0) return [];
  const out: Point2D[] = [points[0]];

  for (let i = 1; i < points.length; i++) {
    const prev = out[out.length - 1];
    if (Math.hypot(points[i].x - prev.x, points[i].y - prev.y) > 0.25) out.push(points[i]);
  }

  return out;
}

export {
  applyCornerChamfers,
  assignRiverTurnXs,
  computeDualWingExitYs,
  computeSpineLaneOffsets,
  deduplicatePoints,
  orderModeAQuadrantTracks,
};
