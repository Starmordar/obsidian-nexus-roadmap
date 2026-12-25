import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { VaultRoadmapData } from '../src/model/roadmap-types.ts';
import {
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
});
