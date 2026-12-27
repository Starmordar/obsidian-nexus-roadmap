import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { splitHighlightedText } from '../src/format/highlight-search-text.ts';
import type { VaultRoadmapData } from '../src/model/roadmap-types.ts';
import {
  countSearchFilterMatches,
  createRoadmapSearchIndex,
  searchRoadmapNodes,
} from '../src/model/search-roadmap-nodes.ts';

function buildFixtureData(): VaultRoadmapData {
  return {
    topics: [
      {
        id: 'topic-db',
        label: 'Databases',
        shortLabel: 'DATABASES',
        serial: 'DB_01',
        folder: 'Databases',
        sourcePath: 'Databases/- Roadmap.md',
        hasRoadmapFile: true,
        sections: [
          {
            id: 'topic-db__0_tx',
            topicId: 'topic-db',
            label: 'Transactions & MVCC',
            rawHeading: 'Transactions & MVCC #required',
            priority: 'required',
            sourcePath: 'Databases/- Roadmap.md',
            items: [
              {
                done: true,
                partTag: 'Part 1',
                title: 'Snapshot Isolation and Write Skew',
                details: '',
                isDense: false,
                links: [],
              },
            ],
            linkedNotes: [
              {
                notePath: 'Databases/Postgres Vacuum Internals.md',
                noteName: 'Postgres Vacuum Internals',
                needsReview: false,
                references: [
                  {
                    heading: 'Dead Tuples',
                    alias: 'Vacuum Guide',
                    itemTitle: 'Snapshot Isolation and Write Skew',
                    done: true,
                    linkTarget: 'Databases/Postgres Vacuum Internals',
                  },
                ],
              },
            ],
            needsReview: false,
            x: 120,
            y: 220,
          },
        ],
        angle: 0,
        x: 60,
        y: 60,
      },
      {
        id: 'topic-api',
        label: 'API Design',
        shortLabel: 'API DESIGN',
        serial: 'API_02',
        folder: 'API Design',
        sourcePath: 'API Design/- Roadmap.md',
        hasRoadmapFile: true,
        sections: [
          {
            id: 'topic-api__0_rate',
            topicId: 'topic-api',
            label: 'Rate Limiting',
            rawHeading: 'Rate Limiting #nice_to_have',
            priority: 'nice_to_have',
            sourcePath: 'API Design/- Roadmap.md',
            items: [
              {
                done: false,
                partTag: '',
                title: 'Token Bucket vs Leaky Bucket',
                details: '',
                isDense: false,
                links: [],
              },
            ],
            linkedNotes: [],
            needsReview: true,
            x: 320,
            y: 120,
          },
        ],
        angle: 1,
        x: 200,
        y: 80,
      },
      {
        id: 'topic-cache',
        label: 'Caching',
        shortLabel: 'CACHING',
        serial: 'CCH_03',
        folder: 'Caching',
        sourcePath: 'Caching/- Roadmap.md',
        hasRoadmapFile: true,
        sections: [],
        angle: 2,
        x: 100,
        y: -140,
      },
    ],
    sideQuests: [
      {
        id: 'sq-deadlock',
        serial: 'SQ_01',
        label: 'Postgres Deadlock Investigation',
        folderPath: '- Side Quests/Postgres Deadlock/',
        sourcePath: '- Side Quests/Postgres Deadlock/- Roadmap.md',
        hasChecklist: true,
        archived: false,
        items: [],
        linkedNotes: [],
        needsReview: false,
        total: 3,
        done: 1,
        pct: 1 / 3,
        lifecycle: 'in_progress',
        x: 500,
        y: 300,
      },
    ],
  };
}

describe('search-roadmap-nodes', () => {
  it('returns sorted domains followed by side quests when query is empty', () => {
    const index = createRoadmapSearchIndex(buildFixtureData());
    const results = searchRoadmapNodes(index, { query: '   ' });

    assert.deepEqual(
      results.map(r => `${r.entry.kind}:${r.entry.label}`),
      [
        'topic:API Design',
        'topic:Caching',
        'topic:Databases',
        'quest:Postgres Deadlock Investigation',
      ],
    );
    assert.ok(results.every(r => r.matchHint === null));
  });

  it('fuzzy matches domain and section titles with typos', () => {
    const index = createRoadmapSearchIndex(buildFixtureData());

    const cacheResults = searchRoadmapNodes(index, { query: 'Cahing' });
    assert.equal(cacheResults[0]?.entry.id, 'topic-cache');
    assert.equal(cacheResults[0]?.matchHint, null);

    const sectionResults = searchRoadmapNodes(index, { query: 'api rate' });
    assert.equal(sectionResults[0]?.entry.id, 'topic-api__0_rate');
    assert.equal(sectionResults[0]?.entry.priority, 'nice_to_have');
    assert.equal(sectionResults[0]?.entry.needsReview, true);
  });

  it('matches checklist item titles and exposes an item matchHint', () => {
    const index = createRoadmapSearchIndex(buildFixtureData());
    const results = searchRoadmapNodes(index, { query: 'Write Skew' });

    assert.equal(results[0]?.entry.id, 'topic-db__0_tx');
    assert.deepEqual(results[0]?.matchHint, {
      kind: 'item',
      text: 'Part 1 Snapshot Isolation and Write Skew',
    });
  });

  it('matches linked note titles and headings from metadata and exposes a note matchHint', () => {
    const index = createRoadmapSearchIndex(buildFixtureData());
    const results = searchRoadmapNodes(index, { query: 'Vacuum Internals' });

    assert.equal(results[0]?.entry.id, 'topic-db__0_tx');
    assert.deepEqual(results[0]?.matchHint, {
      kind: 'note',
      text: 'Postgres Vacuum Internals',
    });
  });

  it('matches side quests and respects limit', () => {
    const index = createRoadmapSearchIndex(buildFixtureData());
    const results = searchRoadmapNodes(index, { query: 'Deadlok', limit: 1 });

    assert.equal(results.length, 1);
    assert.equal(results[0]?.entry.kind, 'quest');
    assert.equal(results[0]?.entry.id, 'sq-deadlock');
  });

  it('ranks exact domain matches first and avoids noisy fuzzy matches on short queries', () => {
    const fixture = buildFixtureData();
    fixture.topics.push({
      id: 'topic-aws',
      label: 'AWS',
      shortLabel: 'AWS',
      serial: 'AW_04',
      folder: 'AWS',
      sourcePath: 'AWS/- Roadmap.md',
      hasRoadmapFile: true,
      sections: [
        {
          id: 'topic-aws__0_fargate',
          topicId: 'topic-aws',
          label: '1. AWS Fargate',
          rawHeading: '1. AWS Fargate',
          priority: 'required',
          sourcePath: 'AWS/- Roadmap.md',
          items: [],
          linkedNotes: [],
          needsReview: false,
          x: 0,
          y: 0,
        },
        {
          id: 'topic-aws__1_ecs',
          topicId: 'topic-aws',
          label: '3. Amazon ECS',
          rawHeading: '3. Amazon ECS',
          priority: 'required',
          sourcePath: 'AWS/- Roadmap.md',
          items: [],
          linkedNotes: [
            {
              notePath: 'AWS/Task Definitions, Sidecars, Lifecycle.md',
              noteName: 'Task Definitions, Sidecars, Lifecycle',
              needsReview: false,
              references: [],
            },
          ],
          needsReview: false,
          x: 0,
          y: 0,
        },
      ],
      angle: 3,
      x: 0,
      y: 0,
    });
    fixture.topics[0].sections.push({
      id: 'topic-db__1_hash',
      topicId: 'topic-db',
      label: '11. Storage, Bloat & Hash Indexes',
      rawHeading: '11. Storage, Bloat & Hash Indexes',
      priority: 'required',
      sourcePath: 'Databases/- Roadmap.md',
      items: [],
      linkedNotes: [],
      needsReview: false,
      x: 0,
      y: 0,
    });

    const index = createRoadmapSearchIndex(fixture);
    const results = searchRoadmapNodes(index, { query: 'aws' });

    assert.deepEqual(
      results.map(r => r.entry.id),
      ['topic-aws', 'topic-aws__0_fargate', 'topic-aws__1_ecs'],
    );
    // Parent-matched section should not surface an unrelated note hint
    assert.equal(results[2]?.matchHint, null);
  });

  it('ranks word-boundary short-query matches ahead of mid-word label substrings', () => {
    const fixture = buildFixtureData();
    fixture.topics.push({
      id: 'topic-feedback',
      label: 'Feedback',
      shortLabel: 'FEEDBACK',
      serial: 'FB_05',
      folder: 'Feedback',
      sourcePath: 'Feedback/- Roadmap.md',
      hasRoadmapFile: true,
      sections: [],
      angle: 4,
      x: 0,
      y: 0,
    });
    fixture.topics[0].sections[0].items.push({
      done: false,
      partTag: '',
      title: 'Multi-region DB replication patterns',
      details: '',
      isDense: false,
      links: [],
    });

    const index = createRoadmapSearchIndex(fixture);
    const results = searchRoadmapNodes(index, { query: 'db' });

    const dbTopicIdx = results.findIndex(r => r.entry.id === 'topic-db');
    const dbSectionIdx = results.findIndex(r => r.entry.id === 'topic-db__0_tx');
    const feedbackIdx = results.findIndex(r => r.entry.id === 'topic-feedback');

    assert.ok(dbTopicIdx >= 0 && dbSectionIdx >= 0 && feedbackIdx >= 0);
    assert.ok(dbTopicIdx < feedbackIdx, 'Databases domain should outrank mid-word Feedback match');
    assert.ok(dbSectionIdx < feedbackIdx, 'Word-boundary DB section should outrank Feedback');
  });

  it('supports category and review filters with and without a query', () => {
    const index = createRoadmapSearchIndex(buildFixtureData());

    const reviewOnly = searchRoadmapNodes(index, { query: '', filter: 'review' });
    assert.deepEqual(
      reviewOnly.map(r => r.entry.id),
      ['topic-api', 'topic-api__0_rate'],
    );

    const questsOnly = searchRoadmapNodes(index, { query: '', filter: 'quest' });
    assert.deepEqual(
      questsOnly.map(r => r.entry.id),
      ['sq-deadlock'],
    );

    const sectionsQuery = searchRoadmapNodes(index, { query: 'rate', filter: 'section' });
    assert.deepEqual(
      sectionsQuery.map(r => r.entry.id),
      ['topic-api__0_rate'],
    );
  });

  it('computes accurate per-tab filter counts with and without a query', () => {
    const index = createRoadmapSearchIndex(buildFixtureData());

    assert.deepEqual(countSearchFilterMatches(index, ''), {
      all: 4,
      topic: 3,
      section: 2,
      quest: 1,
      review: 2,
    });

    assert.deepEqual(countSearchFilterMatches(index, 'rate'), {
      all: 1,
      topic: 0,
      section: 1,
      quest: 0,
      review: 1,
    });
  });

  it('hides completed side quests when query is empty but matches them when searching', () => {
    const fixture = buildFixtureData();
    fixture.sideQuests.push({
      id: 'sq-archived-tls',
      serial: 'SQ_02',
      label: 'TLS Certificate Rotation',
      folderPath: '- Side Quests/TLS Rotation/',
      sourcePath: '- Side Quests/TLS Rotation/- Roadmap.md',
      hasChecklist: true,
      archived: false,
      items: [],
      linkedNotes: [],
      needsReview: false,
      total: 2,
      done: 2,
      pct: 1,
      lifecycle: 'completed',
      x: 540,
      y: 340,
    });

    const index = createRoadmapSearchIndex(fixture);

    assert.deepEqual(
      searchRoadmapNodes(index, { query: '' }).map(r => r.entry.id),
      ['topic-api', 'topic-cache', 'topic-db', 'sq-deadlock'],
    );
    assert.deepEqual(
      searchRoadmapNodes(index, { query: '', filter: 'quest' }).map(r => r.entry.id),
      ['sq-deadlock'],
    );
    assert.deepEqual(countSearchFilterMatches(index, ''), {
      all: 4,
      topic: 3,
      section: 2,
      quest: 1,
      review: 2,
    });

    const searched = searchRoadmapNodes(index, { query: 'TLS' });
    assert.deepEqual(
      searched.map(r => r.entry.id),
      ['sq-archived-tls'],
    );
    assert.equal(countSearchFilterMatches(index, 'TLS').quest, 1);
  });

  it('combines multiple filters (OR across kinds, AND with review) and computes faceted counts', () => {
    const index = createRoadmapSearchIndex(buildFixtureData());

    const domainsAndQuests = searchRoadmapNodes(index, {
      query: '',
      filters: ['topic', 'quest'],
    });
    assert.deepEqual(
      domainsAndQuests.map(r => r.entry.id),
      ['topic-db', 'topic-api', 'topic-cache', 'sq-deadlock'],
    );

    const reviewSections = searchRoadmapNodes(index, {
      query: '',
      filters: ['section', 'review'],
    });
    assert.deepEqual(
      reviewSections.map(r => r.entry.id),
      ['topic-api__0_rate'],
    );

    const reviewQuests = searchRoadmapNodes(index, {
      query: '',
      filters: ['quest', 'review'],
    });
    assert.deepEqual(reviewQuests, []);

    assert.deepEqual(countSearchFilterMatches(index, '', ['review']), {
      all: 4,
      topic: 1,
      section: 1,
      quest: 0,
      review: 2,
    });
    assert.deepEqual(countSearchFilterMatches(index, '', ['topic', 'quest']), {
      all: 4,
      topic: 3,
      section: 2,
      quest: 1,
      review: 1,
    });
  });
});

describe('splitHighlightedText', () => {
  it('highlights case-insensitive multi-token matches cleanly', () => {
    assert.deepEqual(splitHighlightedText('1. AWS Fargate & SQS', 'aws sqs'), [
      { text: '1. ', isMatch: false },
      { text: 'AWS', isMatch: true },
      { text: ' Fargate & ', isMatch: false },
      { text: 'SQS', isMatch: true },
    ]);
    assert.deepEqual(splitHighlightedText('Databases', '   '), [
      { text: 'Databases', isMatch: false },
    ]);
  });
});
