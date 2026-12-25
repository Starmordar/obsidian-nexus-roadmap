import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  FOREIGN_PILL_GAP,
  PILL_H,
  PILL_W,
  TOPIC_HUB_H,
  TOPIC_HUB_TAB_H,
  TOPIC_HUB_W,
} from '../src/config/layout-config.ts';
import {
  buildTopicSerial,
  formatTopicShortLabel,
} from '../src/format/build-element-badge-svg.ts';
import { buildPcbRibbonStrands } from '../src/layout/build-pcb-trace.ts';
import {
  calculateGraphLayout,
  computeTopicSizeScore,
} from '../src/layout/calculate-graph-layout.ts';
import type {
  RoadmapSection,
  RoadmapTopic,
  VaultRoadmapData,
} from '../src/model/roadmap-types.ts';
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
      ? parseRoadmapMarkdown({
          markdown: readFileSync(roadmapPath, 'utf8'),
          topicId,
          sourcePath: roadmapPath,
        })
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

function makeSyntheticTopic(
  id: string,
  sectionCount: number,
  itemsPerSection: number,
): RoadmapTopic {
  const sections: RoadmapSection[] = [];
  for (let s = 0; s < sectionCount; s++) {
    const items = Array.from({ length: itemsPerSection }, (_, i) => ({
      done: false,
      partTag: '',
      title: `Item ${s}-${i}`,
      details: '',
      isDense: false,
      links: [],
    }));
    sections.push({
      id: `${id}-sec-${s}`,
      topicId: id,
      label: `Section ${s}`,
      rawHeading: `Section ${s}`,
      priority: 'required',
      sourcePath: `${id}/- Roadmap.md`,
      items,
      linkedNotes: [],
      needsReview: false,
      x: 0,
      y: 0,
    });
  }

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

function segIntersectsBox({
  x1,
  y1,
  x2,
  y2,
  left,
  right,
  top,
  bottom,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const checks: Array<[number, number]> = [
    [-dx, x1 - left],
    [dx, right - x1],
    [-dy, y1 - top],
    [dy, bottom - y1],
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

describe('calculateGraphLayout', () => {
  it('lays out all real vault roadmap hubs & sections dynamically with zero overlaps', t => {
    const vaultBase = process.env.TEST_VAULT_PATH?.trim();
    if (!vaultBase || !existsSync(vaultBase)) {
      t.skip('TEST_VAULT_PATH is not configured');
      return;
    }

    const topics = loadRealVaultTopics(vaultBase);
    const data: VaultRoadmapData = { topics, sideQuests: [] };
    const metrics = calculateGraphLayout(data);

    assert.ok(
      metrics.topicMaxR - metrics.topicMinR >= 250,
      `Expected dynamic radial spread >= 250px, got ${metrics.topicMinR}..${metrics.topicMaxR}`,
    );

    const byScore = data.topics.toSorted(
      (a, b) => computeTopicSizeScore(a) - computeTopicSizeScore(b),
    );
    const smallest = byScore[0];
    const largest = byScore[byScore.length - 1];
    assert.ok((largest.radius ?? 0) > (smallest.radius ?? 0) + 200);
    assert.ok((largest.sectorSpan ?? 0) > (smallest.sectorSpan ?? 0));
    assert.ok((largest.scale ?? 1) > (smallest.scale ?? 1));

    for (let i = 0; i < data.topics.length; i++) {
      for (let j = i + 1; j < data.topics.length; j++) {
        const a = data.topics[i];
        const b = data.topics[j];
        const sa = a.scale ?? 1;
        const sb = b.scale ?? 1;
        const ox =
          Math.min(a.x + (TOPIC_HUB_W * sa) / 2, b.x + (TOPIC_HUB_W * sb) / 2) -
          Math.max(a.x - (TOPIC_HUB_W * sa) / 2, b.x - (TOPIC_HUB_W * sb) / 2);
        const oy =
          Math.min(a.y + (TOPIC_HUB_H * sa) / 2, b.y + (TOPIC_HUB_H * sb) / 2) -
          Math.max(
            a.y - (TOPIC_HUB_H / 2 + TOPIC_HUB_TAB_H) * sa,
            b.y - (TOPIC_HUB_H / 2 + TOPIC_HUB_TAB_H) * sb,
          );
        assert.ok(
          !(ox > 0 && oy > 0),
          `Hub overlap detected between "${a.shortLabel}" (${a.x},${a.y}) and "${b.shortLabel}" (${b.x},${b.y})`,
        );
      }
    }

    const allSections = data.topics.flatMap(topic => topic.sections);

    for (const sec of allSections) {
      for (const hub of data.topics) {
        const scale = hub.scale ?? 1;
        const ox =
          Math.min(sec.x + PILL_W / 2, hub.x + (TOPIC_HUB_W * scale) / 2) -
          Math.max(sec.x - PILL_W / 2, hub.x - (TOPIC_HUB_W * scale) / 2);
        const oy =
          Math.min(sec.y + PILL_H / 2, hub.y + (TOPIC_HUB_H * scale) / 2) -
          Math.max(
            sec.y - PILL_H / 2,
            hub.y - (TOPIC_HUB_H / 2 + TOPIC_HUB_TAB_H) * scale,
          );
        assert.ok(
          !(ox > 0 && oy > 0),
          `Pill-hub overlap detected between section "${sec.label}" (${sec.x},${sec.y}) and hub "${hub.shortLabel}" (${hub.x},${hub.y})`,
        );
      }
    }

    for (let i = 0; i < allSections.length; i++) {
      for (let j = i + 1; j < allSections.length; j++) {
        const a = allSections[i];
        const b = allSections[j];
        const isForeign = a.topicId !== b.topicId;
        const requiredGap = isForeign ? FOREIGN_PILL_GAP : 0;
        const overlapX = PILL_W + requiredGap - Math.abs(a.x - b.x);
        const overlapY = PILL_H + requiredGap - Math.abs(a.y - b.y);
        assert.ok(
          !(overlapX > 0 && overlapY > 0),
          `${isForeign ? 'Foreign cluster clearance violation' : 'Overlap'} detected between "${a.label}" (${a.x},${a.y}) and "${b.label}" (${b.x},${b.y})`,
        );
      }
    }

    assert.ok(metrics.outerOrbitR >= 1380);
    assert.equal(metrics.completedRimR, metrics.outerOrbitR);
    for (const quest of data.sideQuests) {
      const questR = Math.hypot(quest.x, quest.y);
      assert.ok(
        Math.abs(questR - metrics.outerOrbitR) <= 2,
        `Expected side quest "${quest.label}" on unified outer orbit (${metrics.outerOrbitR}), got ${questR.toFixed(1)}`,
      );
    }

    for (const topic of data.topics) {
      if (topic.sections.length === 0) continue;
      const traces = topic.busTraces ?? [];
      assert.ok(
        traces.length >= topic.sections.length,
        `Expected PCB bus traces for ${topic.shortLabel}`,
      );

      for (const seg of traces) {
        assert.ok(
          !seg.points.includes('NaN'),
          `Unexpected NaN in bus trace for ${topic.shortLabel}`,
        );
        const pts = seg.points.split(' ').map(pair => {
          const [x, y] = pair.split(',').map(Number);
          return { x, y };
        });

        for (let k = 0; k < pts.length - 1; k++) {
          const p1 = pts[k];
          const p2 = pts[k + 1];
          for (const sec of allSections) {
            const hitsInterior = segIntersectsBox({
              x1: p1.x,
              y1: p1.y,
              x2: p2.x,
              y2: p2.y,
              left: sec.x - PILL_W / 2 + 3,
              right: sec.x + PILL_W / 2 - 3,
              top: sec.y - PILL_H / 2 + 3,
              bottom: sec.y + PILL_H / 2 - 3,
            });
            assert.ok(
              !hitsInterior,
              `Bus trace (${p1.x},${p1.y})->(${p2.x},${p2.y}) sliced through "${sec.label}" (${sec.topicId}) from ${topic.shortLabel}`,
            );
          }
        }
      }
    }
  });

  it('relies purely on topic size (swapping sizes swaps radii & spans) and handles all-stub vaults', () => {
    const layoutA: VaultRoadmapData = {
      topics: [
        makeSyntheticTopic('alpha', 12, 5),
        makeSyntheticTopic('beta', 0, 0),
        makeSyntheticTopic('gamma', 4, 4),
        makeSyntheticTopic('delta', 8, 5),
      ],
      sideQuests: [],
    };
    calculateGraphLayout(layoutA);

    const layoutB: VaultRoadmapData = {
      topics: [
        makeSyntheticTopic('alpha', 0, 0),
        makeSyntheticTopic('beta', 12, 5),
        makeSyntheticTopic('gamma', 4, 4),
        makeSyntheticTopic('delta', 8, 5),
      ],
      sideQuests: [],
    };
    calculateGraphLayout(layoutB);

    assert.equal(layoutA.topics[0].radius, layoutB.topics[1].radius);
    assert.equal(layoutA.topics[1].radius, layoutB.topics[0].radius);
    assert.equal(layoutA.topics[0].sectorSpan, layoutB.topics[1].sectorSpan);

    const allStubs: VaultRoadmapData = {
      topics: Array.from({ length: 16 }, (_, i) => makeSyntheticTopic(`stub-${i}`, 0, 0)),
      sideQuests: [],
    };
    const stubMetrics = calculateGraphLayout(allStubs);
    assert.ok(Number.isFinite(stubMetrics.topicRingR));
    for (const topic of allStubs.topics) {
      assert.ok(Number.isFinite(topic.x) && Number.isFinite(topic.y));
    }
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
      assert.ok(!strand.includes('NaN'), `Unexpected NaN in strand: ${strand}`);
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
