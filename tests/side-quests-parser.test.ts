import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  collectReviewNotes,
  getOverallStats,
  getTopicStats,
} from '../src/model/get-roadmap-stats.ts';
import {
  buildLinkedNotes,
  computeQuestLifecycle,
  parseObsidianBullet,
  parseRoadmapMarkdown,
  parseSideQuestChecklistMarkdown,
  parseSideQuestsRoadmapMarkdown,
} from '../src/parser/index.ts';

describe('Side Quests parsing', () => {
  it('parses top-level - Side Quests/- Roadmap.md and ignores fenced code headings', () => {
    const markdown = [
      '### Rust CLI Tooling',
      '- [ ] Build log parser CLI with `clap` & `tokio`',
      '- [ ] Benchmark against Go equivalent',
      '```md',
      '### Not a quest',
      '- [x] Not a task',
      '```',
      '### Prod Incident: Postgres Deadlock',
      '- [x] Reproduce deadlock locally',
      '  - [ ] Add lock ordering lint rule',
      '### Zero-Downtime DB Migration',
      '- [x] Expand-Contract dual-write',
      '- [x] Batched backfill',
    ].join('\n');

    const quests = parseSideQuestsRoadmapMarkdown({
      markdown,
      sourcePath: '- Side Quests/- Roadmap.md',
    });
    assert.equal(quests.length, 3);
    assert.equal(quests[0].lifecycle, 'new');
    assert.equal(quests[1].lifecycle, 'in_progress');
    assert.equal(quests[1].done, 1);
    assert.equal(quests[1].total, 2);
    assert.equal(quests[2].lifecycle, 'completed');
    assert.equal(quests[2].pct, 1);
  });

  it('handles archived subfolder quests, freeform lifecycle, and excludes quests from progress bars', () => {
    const archivedQuest = parseSideQuestChecklistMarkdown({
      markdown: '- [ ] Still open item',
      label: 'Stripe Webhook Outage',
      folderPath: '- Side Quests/_Archive/Stripe Webhook Outage/- Roadmap.md',
      sourcePath: '- Side Quests/_Archive/Stripe Webhook Outage/- Roadmap.md',
      archived: true,
      seqIndex: 4,
    });
    assert.equal(archivedQuest.lifecycle, 'completed');
    assert.equal(archivedQuest.serial, 'SQ_04');

    assert.equal(
      computeQuestLifecycle({ hasChecklist: false, done: 0, total: 0, archived: false }),
      'completed',
    );

    const quests = parseSideQuestsRoadmapMarkdown({
      markdown: '### Extra Quest\n- [x] Done item\n- [ ] Open item',
      sourcePath: '- Side Quests/- Roadmap.md',
    });
    const stats = getOverallStats({ topics: [], sideQuests: quests });
    assert.deepEqual(
      { reqTotal: stats.reqTotal, niceTotal: stats.niceTotal, activeQuests: stats.activeQuests },
      { reqTotal: 0, niceTotal: 0, activeQuests: 1 },
    );
  });
});

describe('buildLinkedNotes & review stats aggregation', () => {
  it('deduplicates notes and aggregates topic required/nice stats', () => {
    const first = parseObsidianBullet('- [x] One → [[Note A#H1]]');
    const second = parseObsidianBullet('- [ ] Two → [[Note A#H2]]');
    assert.ok(first && second);

    const groups = buildLinkedNotes([first, second]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].references.length, 2);

    const sections = parseRoadmapMarkdown({
      markdown: '### S1 #must\n- [x] A\n- [ ] B\n### S2 #nice\n- [x] C',
      topicId: 'topic-x',
      sourcePath: 'X/- Roadmap.md',
    });
    const stats = getTopicStats({
      id: 'topic-x',
      label: 'X',
      shortLabel: 'X',
      serial: 'FNC_0',
      folder: 'X',
      sourcePath: 'X/- Roadmap.md',
      hasRoadmapFile: true,
      sections,
      angle: 0,
      x: 0,
      y: 0,
    });
    assert.deepEqual(
      { reqDone: stats.reqDone, reqTotal: stats.reqTotal, niceDone: stats.niceDone, niceTotal: stats.niceTotal },
      { reqDone: 1, reqTotal: 2, niceDone: 1, niceTotal: 1 },
    );
  });

  it('deduplicates shared (RR) notes across sections and unlinked folder notes', () => {
    const sharedPath = 'API Design/(RR) Rate Limiting.md';
    const makeSection = (id: string, notePath: string) => ({
      id,
      topicId: 'topic-api',
      label: id,
      rawHeading: id,
      priority: 'required' as const,
      sourcePath: 'API Design/- Roadmap.md',
      items: [],
      linkedNotes: [{ notePath, noteName: notePath, resolvedPath: sharedPath, needsReview: true, references: [] }],
      needsReview: true,
      x: 0,
      y: 0,
    });

    const topicA = {
      id: 'topic-api',
      label: 'API Design',
      shortLabel: 'API',
      serial: 'S1',
      folder: 'API Design',
      sourcePath: 'API Design/- Roadmap.md',
      hasRoadmapFile: true,
      sections: [makeSection('topic-api__0', '(RR) Rate Limiting'), makeSection('topic-api__1', 'Rate Limiting')],
      unlinkedReviewNotes: [{ name: '(RR) Auth Checklist', path: 'API Design/(RR) Auth Checklist.md' }],
      angle: 0,
      x: 0,
      y: 0,
    };

    assert.equal(getTopicStats(topicA).reviewCount, 2);
    assert.equal(collectReviewNotes({ topics: [topicA], sideQuests: [] }).length, 2);
  });
});
