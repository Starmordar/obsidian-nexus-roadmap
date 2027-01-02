import type { LayoutComputedEvent } from '../../src/runtime/runtime-types.ts';
import { auditLayoutInvariants } from '../fixtures/audit-invariants.ts';
import type { LayoutAuditReport } from '../fixtures/audit-invariants.ts';
import { getMockRoadmapPreset } from '../fixtures/mock-roadmaps.ts';

interface LayoutLabParams {
  fixture: string;
}

interface LayoutLabTelemetry {
  regime: string;
  computeMs: number;
  width: number;
  height: number;
  aspectRatio: number;
  fitZoom1080p: number;
  domainCount: number;
  visiblePillCount: number;
  totalPillCount: number;
  questCount: number;
  audit: LayoutAuditReport;
}

interface LayoutLabStore {
  fixture: string;
  hasRealVault: boolean;
  telemetry: LayoutLabTelemetry | null;
}

const REAL_FIXTURE_ID = 'real';

function createLayoutLabStore(initial: LayoutLabParams, hasRealVault: boolean): LayoutLabStore {
  const store = $state<LayoutLabStore>({
    fixture: initial.fixture,
    hasRealVault,
    telemetry: null,
  });
  return store;
}

function readLayoutLabParams(search: string): LayoutLabParams {
  const params = new URLSearchParams(search);
  const rawFixture = params.get('fixture')?.trim() ?? '';
  const fixture =
    rawFixture && rawFixture !== REAL_FIXTURE_ID && getMockRoadmapPreset(rawFixture)
      ? rawFixture
      : REAL_FIXTURE_ID;

  return { fixture };
}

function writeLayoutLabParams({ fixture }: LayoutLabParams): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('algo');
  url.searchParams.delete('mode');
  url.searchParams.set('fixture', fixture);
  window.history.replaceState(null, '', url.toString());
}

function buildLayoutLabTelemetry({
  data,
  metrics,
  collapsedTopics,
}: LayoutComputedEvent): LayoutLabTelemetry {
  const collapsedSet = new Set(collapsedTopics);
  const audit = auditLayoutInvariants(data, metrics, collapsedSet);
  let visiblePillCount = 0;
  let totalPillCount = 0;

  for (const topic of data.topics) {
    totalPillCount += topic.sections.length;
    if (!collapsedSet.has(topic.id)) visiblePillCount += topic.sections.length;
  }

  const width = Math.round(metrics.bounds?.width ?? metrics.maxRadius * 2);
  const height = Math.round(metrics.bounds?.height ?? metrics.maxRadius * 2);

  return {
    regime: metrics.regime ?? 'KERNEL',
    computeMs: metrics.computeMs ?? 0,
    width,
    height,
    aspectRatio: audit.aspectRatio,
    fitZoom1080p: audit.fitZoom1080p,
    domainCount: data.topics.length,
    visiblePillCount,
    totalPillCount,
    questCount: data.sideQuests.length,
    audit,
  };
}

function formatAuditBreakdown(audit: LayoutAuditReport): string {
  return [
    `Hub overlaps: ${audit.hubOverlaps}`,
    `Pill–Hub overlaps: ${audit.pillHubOverlaps}`,
    `Pill–Pill overlaps: ${audit.pillOverlaps}`,
    `Quest overlaps: ${audit.questOverlaps}`,
    `Wire–Pill clips: ${audit.wirePillClips}`,
    `Trunk crossings: ${audit.trunkCrossings}`,
    `Non-finite coords: ${audit.nanCoords}`,
    `1080p fit zoom: ${(audit.fitZoom1080p * 100).toFixed(0)}%`,
    `Aspect ratio: ${audit.aspectRatio.toFixed(2)}:1`,
  ].join('\n');
}

export {
  REAL_FIXTURE_ID,
  buildLayoutLabTelemetry,
  createLayoutLabStore,
  formatAuditBreakdown,
  readLayoutLabParams,
  writeLayoutLabParams,
};
export type { LayoutLabParams, LayoutLabStore, LayoutLabTelemetry };
