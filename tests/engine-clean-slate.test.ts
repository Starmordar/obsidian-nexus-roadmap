import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { auditLayoutInvariants } from '../preview/fixtures/audit-invariants.ts';
import { MOCK_ROADMAP_PRESETS, getMockRoadmapPreset } from '../preview/fixtures/mock-roadmaps.ts';
import { calculateGraphLayout } from '../src/layout/calculate-graph-layout.ts';
import {
  analyzeStructuralCounts,
  selectCleanSlateRegime,
} from '../src/layout/floorplan/select-regime.ts';
import type { RoadmapTopic, VaultRoadmapData } from '../src/model/roadmap-types.ts';
import { DEFAULT_THEME } from '../src/theme/theme-registry.ts';

function runLayout(data: VaultRoadmapData, collapsed = new Set<string>(), previousRegime?: string | null) {
  return calculateGraphLayout(data, collapsed, DEFAULT_THEME, { previousRegime });
}

function makeSyntheticRoadmap(domainCount: number, pillsPerDomain: number): VaultRoadmapData {
  const topics: RoadmapTopic[] = Array.from({ length: domainCount }, (_, d) => ({
    id: `topic-d${d}`,
    label: `Domain ${d + 1}`,
    shortLabel: `DOM-${d + 1}`,
    serial: `D${String(d + 1).padStart(2, '0')}`,
    folder: `Domain ${d + 1}`,
    sourcePath: `Domain ${d + 1}/- Roadmap.md`,
    hasRoadmapFile: true,
    sections: Array.from({ length: pillsPerDomain }, (__, s) => ({
      id: `topic-d${d}__${s}`,
      topicId: `topic-d${d}`,
      label: `${String(s + 1).padStart(2, '0')}. Section ${s + 1}`,
      rawHeading: `Section ${s + 1} #must`,
      priority: 'required',
      sourcePath: `Domain ${d + 1}/- Roadmap.md`,
      items: [{ done: false, partTag: '', title: 'Task 1', details: '', isDense: false, links: [] }],
      linkedNotes: [],
      needsReview: false,
      x: 0,
      y: 0,
    })),
    angle: 0,
    x: 0,
    y: 0,
  }));

  return { topics, sideQuests: [] };
}

describe('Silicon Floorplan layout engine', () => {
  it('passes zero invariant violations across all 12 mock presets and emits no quest tethers', () => {
    for (const preset of MOCK_ROADMAP_PRESETS) {
      const data = preset.build();
      const metrics = runLayout(data);
      const report = auditLayoutInvariants(data, metrics);

      assert.ok(metrics.regime, `${preset.id}: regime populated`);
      assert.ok(metrics.corePos, `${preset.id}: corePos populated`);
      assert.ok(metrics.bounds && metrics.bounds.width > 0 && metrics.bounds.height > 0);
      assert.equal('questTethers' in metrics, false, `${preset.id}: questTethers removed`);
      assert.equal(report.totalViolations, 0, `${preset.id} (${metrics.regime}): ${JSON.stringify(report)}`);
      assert.equal(metrics.questGuides?.length ?? 0, data.sideQuests.length === 0 ? 0 : 1);
    }
  });

  it('selects all 4 regimes accurately and enforces hysteresis deadbands', () => {
    assert.equal(runLayout(getMockRoadmapPreset('01-single-core')!.build()).regime, 'KERNEL');
    assert.equal(runLayout(getMockRoadmapPreset('02-tiny-2-domains')!.build()).regime, 'DUAL_WING');
    assert.equal(runLayout(getMockRoadmapPreset('03-one-domain-80')!.build()).regime, 'KERNEL');
    assert.equal(runLayout(getMockRoadmapPreset('04-radial-8x10')!.build()).regime, 'QUAD_DIE');
    assert.equal(runLayout(getMockRoadmapPreset('05-roadmap-18')!.build()).regime, 'QUAD_DIE');

    const m7 = runLayout(getMockRoadmapPreset('07-wide-60x1')!.build());
    assert.equal(m7.regime, 'BACKPLANE');
    assert.ok((m7.distributionVias?.length ?? 0) > 0);

    const m11 = runLayout(getMockRoadmapPreset('11-ultra-1000')!.build());
    assert.equal(m11.regime, 'BACKPLANE');
    assert.ok((m11.distributionVias?.length ?? 0) > 0);
    assert.ok((m11.computeMs ?? 0) < 50, `Expected < 50ms, got ${m11.computeMs}ms`);

    const c6x10 = analyzeStructuralCounts(makeSyntheticRoadmap(6, 10).topics);
    assert.equal(selectCleanSlateRegime({ counts: c6x10 }), 'QUAD_DIE');
    assert.equal(selectCleanSlateRegime({ counts: c6x10, previousRegime: 'DUAL_WING' }), 'DUAL_WING');

    const c6x9 = analyzeStructuralCounts(makeSyntheticRoadmap(6, 9).topics);
    assert.equal(selectCleanSlateRegime({ counts: c6x9, previousRegime: 'QUAD_DIE' }), 'QUAD_DIE');

    const c22x16 = analyzeStructuralCounts(makeSyntheticRoadmap(22, 16).topics);
    assert.equal(selectCleanSlateRegime({ counts: c22x16 }), 'QUAD_DIE');
    assert.equal(selectCleanSlateRegime({ counts: c22x16, previousRegime: 'BACKPLANE' }), 'BACKPLANE');
  });

  it('maintains 0 px coordinate drift on checkbox edits', () => {
    const data = getMockRoadmapPreset('05-roadmap-18')!.build();
    runLayout(data);
    const snap = new Map<string, { x: number; y: number }>();
    for (const t of data.topics) {
      snap.set(t.id, { x: t.x, y: t.y });
      for (const s of t.sections) snap.set(s.id, { x: s.x, y: s.y });
    }
    for (const q of data.sideQuests) snap.set(q.id, { x: q.x, y: q.y });

    for (const t of data.topics) {
      for (const s of t.sections) for (const item of s.items) item.done = !item.done;
    }
    runLayout(data, new Set(), 'QUAD_DIE');

    for (const t of data.topics) {
      assert.deepEqual({ x: t.x, y: t.y }, snap.get(t.id));
      for (const s of t.sections) assert.deepEqual({ x: s.x, y: s.y }, snap.get(s.id));
    }
    for (const q of data.sideQuests) assert.deepEqual({ x: q.x, y: q.y }, snap.get(q.id));
  });

  it('preserves regime, wings, stub promotion, reading order, and 0 violations on collapse', () => {
    for (const presetId of ['05-roadmap-18', '06-extreme-skew', '09b-stubs-mixed', '11-ultra-1000']) {
      const data = getMockRoadmapPreset(presetId)!.build();
      const exp = runLayout(data);
      const wingSigns = new Map(data.topics.filter(t => t.hasRoadmapFile).map(t => [t.id, Math.sign(t.x)]));

      for (const collapsed of [
        new Set(data.topics.filter((_, idx) => idx % 2 === 0).map(t => t.id)),
        new Set(data.topics.map(t => t.id)),
      ]) {
        const res = runLayout(data, collapsed, exp.regime);
        assert.equal(res.regime, exp.regime);
        assert.equal(auditLayoutInvariants(data, res, collapsed).totalViolations, 0);
        for (const t of data.topics.filter(topic => topic.hasRoadmapFile)) {
          assert.equal(Math.sign(t.x), wingSigns.get(t.id));
        }
      }
    }

    const mixed = getMockRoadmapPreset('09b-stubs-mixed')!.build();
    const mixedMetrics = runLayout(mixed);
    assert.ok(mixedMetrics.silkscreenZones?.some(z => z.label.includes('EXPANSION') && z.dashed));

    const allStubs = getMockRoadmapPreset('09a-stubs-all-12')!.build();
    const stubMetrics = runLayout(allStubs);
    assert.equal(stubMetrics.silkscreenZones?.find(z => z.label.includes('EXPANSION')), undefined);
    assert.equal(auditLayoutInvariants(allStubs, stubMetrics).totalViolations, 0);
  });
});
