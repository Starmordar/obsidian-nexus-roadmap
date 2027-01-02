import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { auditLayoutInvariants } from '../preview/fixtures/audit-invariants.ts';
import { buildTopicSerial, formatTopicShortLabel } from '../src/format/build-element-badge-svg.ts';
import { calculateGraphLayout } from '../src/layout/calculate-graph-layout.ts';
import { buildPcbRibbonStrands } from '../src/layout/geometry/build-pcb-trace.ts';
import type { RoadmapSection, RoadmapTopic, VaultRoadmapData } from '../src/model/roadmap-types.ts';
import { isDefaultHiddenFolder } from '../src/model/topic-visibility.ts';
import { parseRoadmapMarkdown } from '../src/parser/parse-roadmap-markdown.ts';
import { slugify } from '../src/parser/parse-wikilink.ts';

function loadRealVaultTopics(vaultBase: string): RoadmapTopic[] {
  const entries = readdirSync(vaultBase, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !isDefaultHiddenFolder(entry.name))
    .toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

  return entries.map(entry => {
    const folderName = entry.name;
    const topicId = `topic-${slugify(folderName)}`;
    const roadmapPath = join(vaultBase, folderName, '- Roadmap.md');
    const hasFile = existsSync(roadmapPath);
    const sections = hasFile
      ? parseRoadmapMarkdown({ markdown: readFileSync(roadmapPath, 'utf8'), topicId, sourcePath: roadmapPath })
      : [];

    return {
      id: topicId,
      label: folderName,
      shortLabel: formatTopicShortLabel(folderName),
      serial: buildTopicSerial(folderName),
      folder: folderName,
      sourcePath: hasFile ? roadmapPath : null,
      hasRoadmapFile: hasFile,
      sections,
      angle: 0,
      x: 0,
      y: 0,
    };
  });
}

function makeSyntheticTopic(id: string, sectionCount: number, itemsPerSection: number): RoadmapTopic {
  const sections: RoadmapSection[] = Array.from({ length: sectionCount }, (_, s) => ({
    id: `${id}-sec-${s}`,
    topicId: id,
    label: `Section ${s}`,
    rawHeading: `Section ${s}`,
    priority: 'required',
    sourcePath: `${id}/- Roadmap.md`,
    items: Array.from({ length: itemsPerSection }, (__, i) => ({
      done: false,
      partTag: '',
      title: `Item ${s}-${i}`,
      details: '',
      isDense: false,
      links: [],
    })),
    linkedNotes: [],
    needsReview: false,
    x: 0,
    y: 0,
  }));

  return {
    id,
    label: id,
    shortLabel: id.toUpperCase(),
    serial: 'FNC_0000 0000',
    folder: sectionCount > 0 ? id : null,
    sourcePath: sectionCount > 0 ? `${id}/- Roadmap.md` : null,
    hasRoadmapFile: sectionCount > 0,
    sections,
    angle: 0,
    x: 0,
    y: 0,
  };
}

describe('calculateGraphLayout', () => {
  it('lays out all real vault roadmap hubs & sections with zero invariant violations', t => {
    const vaultBase = process.env.TEST_VAULT_PATH?.trim();
    if (!vaultBase || !existsSync(vaultBase)) {
      t.skip('TEST_VAULT_PATH is not configured');
      return;
    }

    const data: VaultRoadmapData = { topics: loadRealVaultTopics(vaultBase), sideQuests: [] };
    const metrics = calculateGraphLayout(data);
    const report = auditLayoutInvariants(data, metrics);

    assert.equal(report.totalViolations, 0, `Real vault violations: ${JSON.stringify(report)}`);
    assert.ok(metrics.regime, 'Expected regime metadata');
    assert.ok(metrics.bounds && metrics.bounds.width > 0 && metrics.bounds.height > 0);
  });

  it('handles mixed mapped + stub vaults and all-stub vaults cleanly', () => {
    const mixed: VaultRoadmapData = {
      topics: [
        makeSyntheticTopic('alpha', 12, 5),
        makeSyntheticTopic('beta', 0, 0),
        makeSyntheticTopic('gamma', 4, 4),
        makeSyntheticTopic('delta', 8, 5),
      ],
      sideQuests: [],
    };
    assert.equal(auditLayoutInvariants(mixed, calculateGraphLayout(mixed)).totalViolations, 0);

    const allStubs: VaultRoadmapData = {
      topics: Array.from({ length: 16 }, (_, i) => makeSyntheticTopic(`stub-${i}`, 0, 0)),
      sideQuests: [],
    };
    const stubMetrics = calculateGraphLayout(allStubs);
    assert.ok(Number.isFinite(stubMetrics.topicRingR));
    assert.equal(auditLayoutInvariants(allStubs, stubMetrics).totalViolations, 0);
  });

  it('generates parallel 45-degree mitered PCB ribbon strands without NaN', () => {
    const ribbon = buildPcbRibbonStrands({
      from: { x: 0, y: 0 },
      to: { x: 400, y: 180 },
      offsets: [-9.6, -6.4, -3.2, 0, 3.2, 6.4, 9.6],
    });
    assert.equal(ribbon.strands.length, 7);
    assert.equal(ribbon.strands[3], ribbon.center);
    for (const strand of ribbon.strands) {
      assert.ok(!strand.includes('NaN'));
      assert.equal(strand.split(' ').length, 4);
    }

    const shortRibbon = buildPcbRibbonStrands({
      from: { x: 0, y: 0 },
      to: { x: 300, y: 2 },
      offsets: [-7, 0, 7],
    });
    assert.equal(shortRibbon.strands.length, 3);
    assert.equal(shortRibbon.strands[0].split(' ').length, 2);
  });
});
