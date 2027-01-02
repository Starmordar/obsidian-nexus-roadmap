import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { auditLayoutInvariants } from '../preview/fixtures/audit-invariants.ts';
import { getMockRoadmapPreset } from '../preview/fixtures/mock-roadmaps.ts';
import { calculateGraphLayout } from '../src/layout/calculate-graph-layout.ts';
import { getQuestVisualBounds } from '../src/layout/peripherals/quest-footprint.ts';
import type { SideQuest, VaultRoadmapData } from '../src/model/roadmap-types.ts';

function makeLongQuest(
  idx: number,
  label: string,
  lifecycle: SideQuest['lifecycle'],
  needsReview: boolean,
  relatedTopicId?: string,
): SideQuest {
  return {
    id: `sq-long-${idx}`,
    serial: `SQ_${String(idx).padStart(2, '0')}`,
    label,
    folderPath: `- Side Quests/${label}`,
    sourcePath: `- Side Quests/${label}/- Roadmap.md`,
    hasChecklist: true,
    archived: lifecycle === 'completed',
    relatedTopicId,
    items: [
      { done: true, partTag: '', title: 'Step 1', details: '', isDense: false, links: [] },
      { done: lifecycle === 'completed', partTag: '', title: 'Step 2', details: '', isDense: false, links: [] },
    ],
    linkedNotes: [],
    needsReview,
    total: 2,
    done: lifecycle === 'completed' ? 2 : 1,
    pct: lifecycle === 'completed' ? 1 : 0.5,
    lifecycle,
    x: 0,
    y: 0,
  };
}

describe('Side Quest Bay visual spacing & tether removal', () => {
  it('prevents text banner and badge overlaps across 55 quests in 08-quest-storm-55', () => {
    const data = getMockRoadmapPreset('08-quest-storm-55')!.build();
    const metrics = calculateGraphLayout(data);
    const report = auditLayoutInvariants(data, metrics);

    assert.equal(report.questOverlaps, 0, `Expected 0 quest overlaps, got ${report.questOverlaps}`);
    assert.equal(report.totalViolations, 0, `Violations: ${JSON.stringify(report)}`);
    assert.equal('questTethers' in metrics, false, 'Quest-to-domain tethers must be omitted');

    const questZone = metrics.silkscreenZones?.find(z => z.id === 'zone-aux-side-quests');
    assert.ok(questZone, 'Expected AUX // SIDE QUESTS silkscreen zone');

    const headerBottomY = questZone.y + 20;
    for (const quest of data.sideQuests) {
      const box = getQuestVisualBounds(quest);
      assert.ok(
        box.top >= headerBottomY + 18,
        `Quest "${quest.label}" top (${box.top}) too close to AUX header bottom (${headerBottomY})`,
      );
      assert.ok(box.left >= questZone.x, `Quest "${quest.label}" left clips silkscreen zone`);
      assert.ok(box.right <= questZone.x + questZone.width, `Quest "${quest.label}" right clips zone`);
      assert.ok(box.bottom <= questZone.y + questZone.height, `Quest "${quest.label}" bottom clips zone`);
    }
  });

  it('keeps long real-world quest banners and REVIEW badges strictly disjoint with breathing room', () => {
    const base = getMockRoadmapPreset('04-radial-8x10')!.build();
    const topicIds = base.topics.map(t => t.id);
    const longLabels = [
      'Build Raft KV Store',
      'Outbox Pattern Worker',
      'Zero-Copy Log Parser',
      'Circuit Breaker State Machine',
      'OpenTelemetry Collector Pipeline',
      'Kubernetes Pod Disruption Chaos Drill',
      'Multi-Region Active-Active Failover Lab',
      'S3 Multipart Resumable Upload Service',
    ];

    const data: VaultRoadmapData = {
      topics: base.topics,
      sideQuests: longLabels.map((label, idx) =>
        makeLongQuest(
          idx + 1,
          label,
          idx < 5 ? 'in_progress' : 'completed',
          idx % 2 === 0,
          topicIds[idx % topicIds.length],
        ),
      ),
    };

    const metrics = calculateGraphLayout(data);
    const report = auditLayoutInvariants(data, metrics);
    assert.equal(report.totalViolations, 0, `Violations: ${JSON.stringify(report)}`);
    assert.equal('questTethers' in metrics, false);

    // Every pair of side quests must have >= 20 px horizontal or vertical visual separation
    const boxes = data.sideQuests.map(q => ({ label: q.label, box: getQuestVisualBounds(q) }));
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i].box;
        const b = boxes[j].box;
        const gapX = Math.max(a.left - b.right, b.left - a.right);
        const gapY = Math.max(a.top - b.bottom, b.top - a.bottom);
        assert.ok(
          Math.max(gapX, gapY) >= 20,
          `Too tight between "${boxes[i].label}" and "${boxes[j].label}": gapX=${gapX}, gapY=${gapY}`,
        );
      }
    }
  });
});
