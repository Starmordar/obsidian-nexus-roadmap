import type {
  ComputedLayoutMetrics,
  LayoutSilkscreenZone,
  RoadmapTopic,
  VaultRoadmapData,
} from '../model/roadmap-types.ts';
import { DEFAULT_THEME } from '../theme/theme-registry.ts';
import type { GraphTheme } from '../theme/theme-types.ts';

import { realizeChiplet } from './chiplet/build-chiplet.ts';
import {
  CHIPLET_TARGET_ASPECT,
  KERNEL_CHIPLET_ASPECT,
  REGIME_MAX_COLS,
} from './floorplan/constants.ts';
import { planSiliconFloorplan } from './floorplan/plan-floorplan.ts';
import { analyzeStructuralCounts, selectCleanSlateRegime } from './floorplan/select-regime.ts';
import {
  computeLayoutBounds,
  computeRadialSummary,
  expandBoundsWithGeometry,
} from './geometry/layout-bounds.ts';
import { placeNorthQuestBay } from './peripherals/place-quest-bay.ts';
import { placeStubExpansionBank } from './peripherals/place-stub-bank.ts';
import { routeCleanSlateTrunks } from './trunks/route-trunks.ts';
import type { LayoutExecutionOptions } from './types.ts';

/**
 * Computes the Silicon Floorplan layout (`1 -> 1,000+` nodes) with 4-regime
 * progression, collapse-invariant anchor stability, planar PCB routing,
 * South Stub Expansion Bank, and North Honeycomb Side-Quest Bay.
 */
function calculateGraphLayout(
  data: VaultRoadmapData,
  collapsedTopics = new Set<string>(),
  theme: GraphTheme = DEFAULT_THEME,
  options?: LayoutExecutionOptions,
): ComputedLayoutMetrics {
  const startMs = getNowMs();
  const { topics, sideQuests } = data;
  const canonicalIndexById = new Map<string, number>(topics.map((topic, idx) => [topic.id, idx]));

  assignTopicSizeNorms(topics);

  const counts = analyzeStructuralCounts(topics);
  const regime = selectCleanSlateRegime({ counts, previousRegime: options?.previousRegime });
  const questRowsEst = sideQuests.length > 0 ? Math.ceil(sideQuests.length / 10) : 0;
  const extraAuxHeight =
    (questRowsEst > 0 ? questRowsEst * 160 + 110 : 0) + (counts.bankStubs.length > 0 ? 220 : 0);

  const floorplan = planSiliconFloorplan({
    regime,
    primaryTopics: counts.primaryTopics,
    canonicalIndexById,
    collapsedTopics,
    extraAuxHeight,
  });

  const maxCols = REGIME_MAX_COLS[regime];
  const targetAspect = regime === 'KERNEL' ? KERNEL_CHIPLET_ASPECT : CHIPLET_TARGET_ASPECT;
  const silkscreenZones: LayoutSilkscreenZone[] = [];

  for (let i = 0; i < floorplan.modules.length; i++) {
    const mod = floorplan.modules[i];
    const zone = realizeChiplet({
      topic: mod.topic,
      originX: mod.originX,
      originY: mod.originY,
      isCollapsed: mod.isCollapsed,
      maxCols,
      targetAspect,
      corePos: floorplan.corePos,
      theme,
      moduleSerial: `MOD-${String(i + 1).padStart(2, '0')}`,
    });
    if (zone) silkscreenZones.push(zone);
  }

  const { trunkTraces, distributionVias } = routeCleanSlateTrunks({
    regime,
    corePos: floorplan.corePos,
    spineHalfW: floorplan.spineHalfW,
    modules: floorplan.modules,
    shelves: floorplan.shelves,
    theme,
  });

  const stubBank = placeStubExpansionBank({
    bankStubs: counts.bankStubs,
    corePos: floorplan.corePos,
    boardBounds: floorplan.boardBounds,
    theme,
  });
  if (stubBank.silkscreenZone) silkscreenZones.push(stubBank.silkscreenZone);
  trunkTraces.push(...stubBank.trunkTraces);

  const questBay = placeNorthQuestBay({
    sideQuests,
    canonicalIndexById,
    corePos: floorplan.corePos,
    boardBounds: floorplan.boardBounds,
    theme,
  });
  if (questBay.silkscreenZone) silkscreenZones.push(questBay.silkscreenZone);

  const bounds = expandBoundsWithGeometry({
    base: computeLayoutBounds({ topics, sideQuests, collapsedTopics, corePos: floorplan.corePos, padding: 20 }),
    silkscreenZones,
    trunkTraces,
  });

  const computeMs = Number((getNowMs() - startMs).toFixed(3));
  const radialSummary = computeRadialSummary(topics, floorplan.corePos, bounds);

  return {
    ...radialSummary,
    regime,
    computeMs,
    corePos: floorplan.corePos,
    bounds,
    trunkTraces,
    distributionVias,
    silkscreenZones,
    questGuides: questBay.questGuides,
  };
}

function assignTopicSizeNorms(topics: readonly RoadmapTopic[]): void {
  const scores = topics.map(
    topic => topic.sections.reduce((sum, sec) => sum + sec.items.length, 0) + topic.sections.length * 2,
  );
  const maxScore = Math.max(0, ...scores);
  const scaleRef = Math.max(maxScore, 24);
  for (let i = 0; i < topics.length; i++) {
    topics[i].sizeNorm = maxScore > 0 ? Math.min(1, scores[i] / scaleRef) : 0;
  }
}

function getNowMs(): number {
  return typeof globalThis.performance?.now === 'function' ? globalThis.performance.now() : Date.now();
}

export { calculateGraphLayout };
