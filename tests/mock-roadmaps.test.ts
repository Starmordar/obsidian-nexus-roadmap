import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MOCK_ROADMAP_PRESETS,
  getMockRoadmapPreset,
} from '../preview/fixtures/mock-roadmaps.ts';
import {
  collectReviewNotes,
  getOverallStats,
  getSectionStats,
} from '../src/model/get-roadmap-stats.ts';
import type { VaultRoadmapData } from '../src/model/roadmap-types.ts';

function countTotalNodes(data: VaultRoadmapData): number {
  const sectionCount = data.topics.reduce((sum, topic) => sum + topic.sections.length, 0);

  return 1 + data.topics.length + sectionCount + data.sideQuests.length;
}

describe('MOCK_ROADMAP_PRESETS', () => {
  it('exposes all 12 required presets with unique IDs and working lookup', () => {
    const expectedIds = [
      '01-single-core',
      '02-tiny-2-domains',
      '03-one-domain-80',
      '04-radial-8x10',
      '05-roadmap-18',
      '06-extreme-skew',
      '07-wide-60x1',
      '08-quest-storm-55',
      '09a-stubs-all-12',
      '09b-stubs-mixed',
      '10-mega-500',
      '11-ultra-1000',
    ];

    assert.deepEqual(
      MOCK_ROADMAP_PRESETS.map(preset => preset.id),
      expectedIds,
    );

    for (const id of expectedIds) {
      const preset = getMockRoadmapPreset(id);
      assert.ok(preset, `Preset ${id} should resolve via getMockRoadmapPreset`);
      assert.equal(preset.id, id);
      assert.ok(preset.label.length > 0);
      assert.ok(preset.description.length > 0);
      assert.ok(preset.approxNodes >= 1);
    }

    assert.equal(getMockRoadmapPreset('does-not-exist'), undefined);
  });

  it('builds 100% deterministic, fresh non-aliased objects across repeated calls', () => {
    for (const preset of MOCK_ROADMAP_PRESETS) {
      const first = preset.build();
      const second = preset.build();

      assert.deepEqual(first, second, `${preset.id} must be deterministic`);
      assert.notEqual(first, second, `${preset.id} must return a fresh root object`);
      assert.notEqual(first.topics, second.topics);
      assert.notEqual(first.sideQuests, second.sideQuests);

      if (first.topics.length > 0) {
        assert.notEqual(first.topics[0], second.topics[0]);
        first.topics[0].x = 9999;
        assert.equal(second.topics[0].x, 0, `${preset.id} must not alias topic state`);

        if (first.topics[0].sections.length > 0) {
          assert.notEqual(first.topics[0].sections[0], second.topics[0].sections[0]);
          first.topics[0].sections[0].items[0].done = !first.topics[0].sections[0].items[0].done;
          assert.notEqual(
            first.topics[0].sections[0].items[0].done,
            second.topics[0].sections[0].items[0].done,
            `${preset.id} must not alias bullet items`,
          );
        }
      }

      if (first.sideQuests.length > 0) {
        assert.notEqual(first.sideQuests[0], second.sideQuests[0]);
        first.sideQuests[0].x = 7777;
        assert.equal(second.sideQuests[0].x, 0, `${preset.id} must not alias quest state`);
      }
    }
  });

  it('produces valid unique IDs, references, and stats for every preset', () => {
    for (const preset of MOCK_ROADMAP_PRESETS) {
      const data = preset.build();
      const topicIds = new Set<string>();
      const sectionIds = new Set<string>();
      const questIds = new Set<string>();

      for (const topic of data.topics) {
        assert.ok(topic.id.startsWith('topic-'), `${preset.id} invalid topic id ${topic.id}`);
        assert.ok(!topicIds.has(topic.id), `${preset.id} duplicate topic id ${topic.id}`);
        topicIds.add(topic.id);

        assert.ok(topic.label.length > 0);
        assert.ok(topic.shortLabel.length > 0);
        assert.ok(topic.serial.startsWith('FNC_'));
        assert.ok(topic.folder);

        if (topic.hasRoadmapFile) {
          assert.ok(topic.sourcePath?.endsWith('/- Roadmap.md'));
          assert.ok(topic.sections.length > 0);
        } else {
          assert.equal(topic.sourcePath, null);
          assert.equal(topic.sections.length, 0);
        }

        for (const section of topic.sections) {
          assert.ok(!sectionIds.has(section.id), `${preset.id} duplicate section id ${section.id}`);
          sectionIds.add(section.id);
          assert.equal(section.topicId, topic.id);
          assert.match(section.label, /^\d{2}\. /);
          assert.ok(section.items.length >= 2);
          assert.ok(section.priority === 'required' || section.priority === 'nice_to_have');
        }
      }

      for (const quest of data.sideQuests) {
        assert.ok(!questIds.has(quest.id), `${preset.id} duplicate quest id ${quest.id}`);
        questIds.add(quest.id);
        assert.match(quest.serial, /^SQ_\d{2,}$/);
        assert.equal(quest.total, quest.items.length);
        assert.equal(
          quest.done,
          quest.items.filter(item => item.done).length,
        );
        assert.equal(quest.pct, quest.total > 0 ? quest.done / quest.total : 0);

        if (quest.relatedTopicId) {
          assert.ok(
            topicIds.has(quest.relatedTopicId),
            `${preset.id} quest ${quest.id} links missing topic ${quest.relatedTopicId}`,
          );
        }

        if (quest.archived) {
          assert.equal(quest.lifecycle, 'completed');
        }
      }

      const stats = getOverallStats(data);
      assert.ok(stats.reqDone <= stats.reqTotal);
      assert.ok(stats.niceDone <= stats.niceTotal);
      assert.ok(stats.reqPct >= 0 && stats.reqPct <= 1);
      assert.ok(stats.nicePct >= 0 && stats.nicePct <= 1);
      assert.equal(stats.activeQuests + stats.doneQuests, data.sideQuests.length);
      assert.equal(stats.reviewCount, collectReviewNotes(data).length);
      assert.equal(countTotalNodes(data), preset.approxNodes, `${preset.id} approxNodes should match exact deterministic count`);
    }
  });

  it('matches exact and approximate node counts and structural constraints across all 12 presets', () => {
    const singleCore = getMockRoadmapPreset('01-single-core')!.build();
    assert.equal(countTotalNodes(singleCore), 1);
    assert.equal(singleCore.topics.length, 0);
    assert.equal(singleCore.sideQuests.length, 0);

    const tiny = getMockRoadmapPreset('02-tiny-2-domains')!.build();
    assert.equal(tiny.topics.length, 2);
    assert.deepEqual(
      tiny.topics.map(t => t.sections.length),
      [3, 5],
    );
    assert.equal(tiny.sideQuests.length, 1);
    assert.notEqual(tiny.sideQuests[0].lifecycle, 'completed');
    assert.equal(countTotalNodes(tiny), 12);

    const oneDomain = getMockRoadmapPreset('03-one-domain-80')!.build();
    assert.equal(oneDomain.topics.length, 1);
    assert.equal(oneDomain.topics[0].sections.length, 80);
    assert.equal(oneDomain.sideQuests.length, 0);
    assert.equal(countTotalNodes(oneDomain), 82);

    const radial = getMockRoadmapPreset('04-radial-8x10')!.build();
    assert.equal(radial.topics.length, 8);
    assert.ok(radial.topics.every(t => t.sections.length === 10));
    assert.equal(radial.sideQuests.length, 4);
    assert.equal(radial.sideQuests.filter(q => Boolean(q.relatedTopicId)).length, 2);
    assert.equal(countTotalNodes(radial), 93);

    const roadmap18 = getMockRoadmapPreset('05-roadmap-18')!.build();
    assert.equal(roadmap18.topics.length, 18);
    assert.equal(roadmap18.topics.filter(t => t.hasRoadmapFile).length, 17);
    assert.equal(roadmap18.topics.filter(t => !t.hasRoadmapFile).length, 1);
    assert.equal(roadmap18.sideQuests.length, 6);
    assert.equal(countTotalNodes(roadmap18), 180);

    const skew = getMockRoadmapPreset('06-extreme-skew')!.build();
    assert.equal(skew.topics.length, 16);
    assert.equal(skew.topics[0].sections.length, 40);
    assert.ok(skew.topics.slice(1).every(t => t.sections.length === 2));
    assert.equal(countTotalNodes(skew), 91);

    const wide = getMockRoadmapPreset('07-wide-60x1')!.build();
    assert.equal(wide.topics.length, 60);
    assert.ok(wide.topics.every(t => t.sections.length === 1));
    assert.equal(wide.sideQuests.length, 6);
    assert.equal(countTotalNodes(wide), 127);

    const questStorm = getMockRoadmapPreset('08-quest-storm-55')!.build();
    assert.equal(questStorm.topics.length, 16);
    assert.ok(questStorm.topics.every(t => t.sections.length >= 6 && t.sections.length <= 10));
    assert.equal(questStorm.sideQuests.length, 55);
    const stormStats = getOverallStats(questStorm);
    assert.equal(stormStats.activeQuests, 32);
    assert.equal(stormStats.doneQuests, 23);
    const linkedStormQuests = questStorm.sideQuests.filter(q => Boolean(q.relatedTopicId)).length;
    assert.ok(linkedStormQuests >= 30 && linkedStormQuests <= 36);
    const stormNodes = countTotalNodes(questStorm);
    assert.ok(stormNodes >= 175 && stormNodes <= 220, `expected ~195 nodes, got ${stormNodes}`);

    const stubsAll = getMockRoadmapPreset('09a-stubs-all-12')!.build();
    assert.equal(stubsAll.topics.length, 12);
    assert.ok(stubsAll.topics.every(t => !t.hasRoadmapFile && t.sections.length === 0));
    assert.equal(stubsAll.sideQuests.length, 0);
    assert.equal(countTotalNodes(stubsAll), 13);

    const stubsMixed = getMockRoadmapPreset('09b-stubs-mixed')!.build();
    assert.equal(stubsMixed.topics.filter(t => t.hasRoadmapFile).length, 16);
    assert.equal(stubsMixed.topics.filter(t => !t.hasRoadmapFile).length, 8);
    assert.equal(stubsMixed.sideQuests.length, 4);
    const mixedNodes = countTotalNodes(stubsMixed);
    assert.ok(mixedNodes >= 135 && mixedNodes <= 185, `expected ~155 nodes, got ${mixedNodes}`);

    const mega = getMockRoadmapPreset('10-mega-500')!.build();
    assert.equal(mega.topics.length, 20);
    assert.ok(mega.topics.every(t => t.sections.length >= 22 && t.sections.length <= 26));
    assert.equal(mega.sideQuests.length, 16);
    const megaNodes = countTotalNodes(mega);
    assert.ok(megaNodes >= 475 && megaNodes <= 560, `expected ~500 nodes, got ${megaNodes}`);

    const ultra = getMockRoadmapPreset('11-ultra-1000')!.build();
    assert.equal(ultra.topics.length, 25);
    assert.ok(ultra.topics.every(t => t.sections.length === 38));
    assert.equal(ultra.sideQuests.length, 24);
    assert.equal(countTotalNodes(ultra), 1000);
  });

  it('produces realistic status mix, optional sections, and review notes on large presets', () => {
    const ultra = getMockRoadmapPreset('11-ultra-1000')!.build();
    const sections = ultra.topics.flatMap(topic => topic.sections);

    let notStarted = 0;
    let inProgress = 0;
    let completed = 0;
    let niceToHave = 0;
    let reviewCount = 0;

    for (const section of sections) {
      const stats = getSectionStats(section);
      if (stats.pct === 0) notStarted++;
      else if (stats.pct === 1) completed++;
      else inProgress++;

      if (section.priority === 'nice_to_have') niceToHave++;
      if (section.needsReview) reviewCount++;
    }

    assert.ok(notStarted > 200, `expected substantial not_started mix, got ${notStarted}`);
    assert.ok(inProgress > 200, `expected substantial in_progress mix, got ${inProgress}`);
    assert.ok(completed > 200, `expected substantial completed mix, got ${completed}`);

    const niceRatio = niceToHave / sections.length;
    assert.ok(niceRatio >= 0.14 && niceRatio <= 0.28, `expected ~20% nice_to_have, got ${niceRatio}`);

    const reviewRatio = reviewCount / sections.length;
    assert.ok(
      reviewRatio >= 0.08 && reviewRatio <= 0.2,
      `expected ~10-15% needsReview, got ${reviewRatio}`,
    );

    const topicsWithUnlinkedReview = ultra.topics.filter(
      topic => (topic.unlinkedReviewNotes?.length ?? 0) > 0,
    ).length;
    assert.ok(topicsWithUnlinkedReview > 0, 'expected occasional unlinkedReviewNotes');
  });
});
