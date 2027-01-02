import {
  MIN_SPINE_HALF_W,
  MITER_SIZE,
  MODE_B_PITCH,
  MODULE_GAP_X,
  SHELF_GAP_Y,
  SHELF_OVERFLOW_TOLERANCE,
  SPINE_MARGIN_X,
  TRACE_PITCH,
} from './constants.ts';
import type {
  CleanSlateRegime,
  HeightTier,
  PlannedShelfAssignment,
  StructuralModule,
  WingShelfDraft,
  WingSide,
} from './types.ts';

function packWingShelves(modules: readonly StructuralModule[], wingTargetW: number): WingShelfDraft[] {
  const byTier: Record<HeightTier, StructuralModule[]> = { 2: [], 1: [], 0: [] };
  for (const mod of modules) byTier[mod.tier].push(mod);
  for (const tier of [2, 1, 0] as const) {
    byTier[tier].sort((a, b) => a.canonicalIndex - b.canonicalIndex);
  }

  const maxRowW = wingTargetW * SHELF_OVERFLOW_TOLERANCE;
  const t2Shelves = greedyPackTier(byTier[2], 2, maxRowW);
  const remainingT1 = [...byTier[1]];
  backfillShortShelves(t2Shelves, remainingT1, wingTargetW);

  const t1Shelves = greedyPackTier(remainingT1, 1, maxRowW);
  const remainingT0 = [...byTier[0]];
  backfillShortShelves(t1Shelves, remainingT0, wingTargetW);

  return [...t2Shelves, ...t1Shelves, ...greedyPackTier(remainingT0, 0, maxRowW)];
}

function assignWingShelves(drafts: readonly WingShelfDraft[], wing: WingSide): PlannedShelfAssignment[] {
  const assigned: PlannedShelfAssignment[] = [];
  let northIdx = 0;
  let southIdx = 0;

  for (let i = 0; i < drafts.length; i++) {
    const isNorth = i % 2 === 0;
    assigned.push({
      wing,
      halfPlane: isNorth ? 'north' : 'south',
      shelfIndex: isNorth ? northIdx++ : southIdx++,
      items: drafts[i].items,
    });
  }

  return assigned;
}

function computeBilateralSpineHalfW(
  regime: CleanSlateRegime,
  eastPlan: readonly PlannedShelfAssignment[],
  westPlan: readonly PlannedShelfAssignment[],
): number {
  const quadCounts = { ne: 0, nw: 0, se: 0, sw: 0 };
  const quadShelves = { ne: 0, nw: 0, se: 0, sw: 0 };

  for (const shelf of [...eastPlan, ...westPlan]) {
    const key =
      shelf.halfPlane === 'north'
        ? shelf.wing === 'east' ? 'ne' : 'nw'
        : shelf.wing === 'east' ? 'se' : 'sw';
    quadCounts[key] += shelf.items.length;
    quadShelves[key] += 1;
  }

  if (regime === 'BACKPLANE') {
    const maxShelves = Math.max(quadShelves.ne, quadShelves.nw, quadShelves.se, quadShelves.sw);
    const outermostTrunkX = maxShelves <= 1 ? 14 : Math.min(76, 14 + (maxShelves - 1) * MODE_B_PITCH);
    return Math.max(MIN_SPINE_HALF_W, Math.ceil((outermostTrunkX + MITER_SIZE + 34) / 4) * 4);
  }

  const maxDomains = Math.max(quadCounts.ne, quadCounts.nw, quadCounts.se, quadCounts.sw);
  const outermostLaneX = maxDomains <= 1 ? 14 : Math.min(76, 14 + (maxDomains - 1) * TRACE_PITCH);
  return Math.max(MIN_SPINE_HALF_W, Math.ceil((outermostLaneX + SPINE_MARGIN_X) / 4) * 4);
}

function estimateWingHeight(drafts: readonly WingShelfDraft[]): number {
  let northH = 0;
  let southH = 0;
  let northCount = 0;
  let southCount = 0;

  for (let i = 0; i < drafts.length; i++) {
    const shelf = drafts[i];
    const h = Math.max(...shelf.items.map(m => m.expanded.height));
    const total = h + 28 + Math.max(0, shelf.items.length - 1) * TRACE_PITCH;
    if (i % 2 === 0) {
      northH += total + (northCount > 0 ? SHELF_GAP_Y : 0);
      northCount++;
    } else {
      southH += total + (southCount > 0 ? SHELF_GAP_Y : 0);
      southCount++;
    }
  }

  return northH + southH + (southCount > 0 ? 60 : 0);
}

function backfillShortShelves(
  shelves: readonly WingShelfDraft[],
  candidates: StructuralModule[],
  wingTargetW: number,
): void {
  for (const shelf of shelves) {
    while (candidates.length > 0) {
      const next = candidates[0];
      if (shelf.width + MODULE_GAP_X + next.expanded.width > wingTargetW) break;
      shelf.items.push(next);
      shelf.width += MODULE_GAP_X + next.expanded.width;
      candidates.shift();
    }
  }
}

function greedyPackTier(items: readonly StructuralModule[], tier: HeightTier, maxRowW: number): WingShelfDraft[] {
  const shelves: WingShelfDraft[] = [];
  let current: WingShelfDraft | null = null;

  for (const mod of items) {
    if (!current || current.width + MODULE_GAP_X + mod.expanded.width > maxRowW) {
      current = { tier, items: [mod], width: mod.expanded.width };
      shelves.push(current);
      continue;
    }
    current.items.push(mod);
    current.width += MODULE_GAP_X + mod.expanded.width;
  }

  return shelves;
}

export { assignWingShelves, computeBilateralSpineHalfW, estimateWingHeight, packWingShelves };
