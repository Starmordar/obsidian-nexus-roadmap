import type { RoadmapTopic } from '../../model/roadmap-types.ts';
import { measureChiplet } from '../chiplet/measure-chiplet.ts';

import {
  BOARD_TARGET_ASPECT,
  CHIPLET_TARGET_ASPECT,
  MODULE_GAP_X,
  SPINE_ESTIMATE_W,
  TIER_HEAVY_MIN_H,
  TIER_STANDARD_MIN_H,
} from './constants.ts';
import { estimateWingHeight, packWingShelves } from './pack-shelves.ts';
import type { HeightTier, StructuralModule } from './types.ts';

interface SelectWingWidthOptions {
  east: readonly StructuralModule[];
  west: readonly StructuralModule[];
  extraAuxHeight: number;
}

const FIT_VIEWPORT_W = 1872;
const FIT_VIEWPORT_H = 960;

/**
 * Computes collapse-invariant expanded footprints and quantized height tiers
 * (`T2 Heavy`, `T1 Standard`, `T0 Compact`) for Phase 1 slot allocation.
 */
function buildStructuralModules(
  topics: readonly RoadmapTopic[],
  canonicalIndexById: ReadonlyMap<string, number>,
  maxCols: number,
): StructuralModule[] {
  return topics.map(topic => {
    const expanded = measureChiplet({
      pillCount: topic.sections.length,
      maxCols,
      targetAspect: CHIPLET_TARGET_ASPECT,
    });
    const tier: HeightTier =
      expanded.height > TIER_HEAVY_MIN_H ? 2 : expanded.height > TIER_STANDARD_MIN_H ? 1 : 0;

    return {
      topic,
      canonicalIndex: canonicalIndexById.get(topic.id) ?? 0,
      tier,
      expanded,
      structuralArea: (expanded.width + MODULE_GAP_X) * (expanded.height + 88),
    };
  });
}

function balanceIntoWings(
  modules: readonly StructuralModule[],
  maxPerWing = Number.POSITIVE_INFINITY,
): { east: StructuralModule[]; west: StructuralModule[] } {
  const ordered = modules.toSorted((a, b) => b.tier - a.tier || a.canonicalIndex - b.canonicalIndex);
  const east: StructuralModule[] = [];
  const west: StructuralModule[] = [];
  let eastArea = 0;
  let westArea = 0;

  for (const mod of ordered) {
    const eastCanTake = east.length < maxPerWing;
    const westCanTake = west.length < maxPerWing;
    const chooseEast = eastCanTake && (!westCanTake || eastArea <= westArea);

    if (chooseEast) {
      east.push(mod);
      eastArea += mod.structuralArea;
    } else {
      west.push(mod);
      westArea += mod.structuralArea;
    }
  }

  return { east, west };
}

/**
 * Evaluates deterministic Phase-1 structural wing widths (collapse-invariant)
 * and selects the width maximizing widescreen 1080p fit zoom.
 */
function selectOptimalWingWidth({ east, west, extraAuxHeight }: SelectWingWidthOptions): number {
  const all = [...east, ...west];
  if (all.length === 0) return 600;

  let totalArea = 0;
  let maxModW = 0;
  let sumW = 0;
  for (const mod of all) {
    totalArea += mod.structuralArea;
    sumW += mod.expanded.width;
    if (mod.expanded.width > maxModW) maxModW = mod.expanded.width;
  }

  const avgW = sumW / all.length;
  const baseWingW = Math.max(maxModW, (Math.sqrt(totalArea * BOARD_TARGET_ASPECT) - SPINE_ESTIMATE_W) / 2);
  const candidates = new Set<number>([baseWingW, baseWingW * 1.25, baseWingW * 1.55, baseWingW * 1.85]);

  for (let cols = 1; cols <= 5; cols++) {
    candidates.add(Math.max(maxModW, cols * avgW + (cols - 1) * MODULE_GAP_X));
    candidates.add(Math.max(maxModW, cols * maxModW + (cols - 1) * MODULE_GAP_X));
  }

  let bestW = baseWingW;
  let bestScore = -1;

  for (const candW of candidates) {
    const eastDrafts = packWingShelves(east, candW);
    const westDrafts = packWingShelves(west, candW);
    const estEastW = Math.max(0, ...eastDrafts.map(d => d.width));
    const estWestW = Math.max(0, ...westDrafts.map(d => d.width));
    const estBoardW = estEastW + estWestW + SPINE_ESTIMATE_W + 48;
    const estBoardH =
      Math.max(estimateWingHeight(eastDrafts), estimateWingHeight(westDrafts)) + extraAuxHeight + 48;

    const fitZoom = Math.min(1, FIT_VIEWPORT_W / estBoardW, FIT_VIEWPORT_H / estBoardH);
    const ar = estBoardW / Math.max(1, estBoardH);
    const score = fitZoom * (ar < 1.15 || ar > 2.25 ? 0.96 : 1);

    if (score > bestScore + 1e-6) {
      bestScore = score;
      bestW = candW;
    }
  }

  return bestW;
}

export { balanceIntoWings, buildStructuralModules, selectOptimalWingWidth };
export type { SelectWingWidthOptions };
