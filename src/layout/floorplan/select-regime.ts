import type { RoadmapTopic } from '../../model/roadmap-types.ts';

import type { CleanSlateRegime } from './types.ts';

interface StructuralCounts {
  mappedTopics: RoadmapTopic[];
  stubTopics: RoadmapTopic[];
  primaryTopics: RoadmapTopic[];
  bankStubs: RoadmapTopic[];
  primaryCount: number;
  structuralNodeCount: number;
}

interface SelectRegimeOptions {
  counts: StructuralCounts;
  previousRegime?: string | null;
}

const VALID_REGIMES = new Set<string>(['KERNEL', 'DUAL_WING', 'QUAD_DIE', 'BACKPLANE']);

/**
 * Computes collapse-invariant structural counts for regime selection and stub promotion.
 * Collapsing or expanding domains never changes these counts.
 */
function analyzeStructuralCounts(topics: readonly RoadmapTopic[]): StructuralCounts {
  const mappedTopics: RoadmapTopic[] = [];
  const stubTopics: RoadmapTopic[] = [];
  let totalSectionCount = 0;

  for (const topic of topics) {
    totalSectionCount += topic.sections.length;
    if (isUnmappedStub(topic)) {
      stubTopics.push(topic);
    } else {
      mappedTopics.push(topic);
    }
  }

  const hasMapped = mappedTopics.length > 0;
  const primaryTopics = hasMapped ? mappedTopics : stubTopics;
  const bankStubs = hasMapped ? stubTopics : [];
  const structuralNodeCount = 1 + mappedTopics.length + stubTopics.length + totalSectionCount;

  return {
    mappedTopics,
    stubTopics,
    primaryTopics,
    bankStubs,
    primaryCount: primaryTopics.length,
    structuralNodeCount,
  };
}

/**
 * Selects the progressive Silicon Floorplan regime (`KERNEL`, `DUAL_WING`, `QUAD_DIE`,
 * `BACKPLANE`) using collapse-invariant structural counts and hysteresis deadbands when
 * `previousRegime` is supplied for incremental updates.
 */
function selectCleanSlateRegime({
  counts,
  previousRegime,
}: SelectRegimeOptions): CleanSlateRegime {
  const { primaryCount: d, structuralNodeCount: n } = counts;
  if (d <= 1) return 'KERNEL';

  const prev = parsePreviousRegime(previousRegime);
  if (!prev || prev === 'KERNEL') return selectFreshRegime(d, n);

  if (prev === 'DUAL_WING') {
    if (d >= 25 || n >= 420) return 'BACKPLANE';
    if (d >= 7 || n >= 75) return 'QUAD_DIE';
    return 'DUAL_WING';
  }

  if (prev === 'QUAD_DIE') {
    if (d >= 25 || n >= 420) return 'BACKPLANE';
    if (d <= 5 && n <= 55) return 'DUAL_WING';
    return 'QUAD_DIE';
  }

  if (d <= 5 && n <= 55) return 'DUAL_WING';
  if (d <= 20 && n <= 340) return 'QUAD_DIE';
  return 'BACKPLANE';
}

function selectFreshRegime(primaryCount: number, structuralNodeCount: number): CleanSlateRegime {
  if (primaryCount <= 1) return 'KERNEL';
  if (primaryCount <= 6 && structuralNodeCount <= 65) return 'DUAL_WING';
  if (primaryCount <= 24 && structuralNodeCount <= 400) return 'QUAD_DIE';

  return 'BACKPLANE';
}

function parsePreviousRegime(value?: string | null): CleanSlateRegime | null {
  if (!value || !VALID_REGIMES.has(value)) return null;

  return value as CleanSlateRegime;
}

function isUnmappedStub(topic: RoadmapTopic): boolean {
  return !topic.hasRoadmapFile;
}

export { analyzeStructuralCounts, isUnmappedStub, selectCleanSlateRegime };
export type { SelectRegimeOptions, StructuralCounts };
