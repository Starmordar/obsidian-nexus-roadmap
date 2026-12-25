import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  findQuestById,
  findSectionById,
  findTopicById,
  reconcileSelectedTarget,
} from '../src/model/find-roadmap-target.ts';
import type { VaultRoadmapData } from '../src/model/roadmap-types.ts';

function buildSampleData(): VaultRoadmapData {
  return {
    topics: [
      {
        id: 'topic-api',
        label: 'API Design',
        shortLabel: 'API DESIGN',
        serial: 'FNC_9095 7405',
        folder: 'API Design',
        sourcePath: 'API Design/- Roadmap.md',
        hasRoadmapFile: true,
        sections: [
          {
            id: 'topic-api__0_rate-limit',
            topicId: 'topic-api',
            label: 'Rate Limit',
            rawHeading: 'Rate Limit #required',
            priority: 'required',
            sourcePath: 'API Design/- Roadmap.md',
            items: [],
            linkedNotes: [],
            needsReview: false,
            x: 100,
            y: 200,
          },
        ],
        angle: 0,
        x: 50,
        y: 50,
      },
    ],
    sideQuests: [
      {
        id: 'sq-1-deadlock',
        serial: 'SQ_01',
        label: 'Postgres Deadlock',
        folderPath: '- Side Quests/Postgres Deadlock/',
        sourcePath: '- Side Quests/Postgres Deadlock/- Roadmap.md',
        hasChecklist: true,
        archived: false,
        items: [],
        linkedNotes: [],
        needsReview: false,
        total: 2,
        done: 1,
        pct: 0.5,
        lifecycle: 'in_progress',
        x: 400,
        y: 400,
      },
    ],
  };
}

describe('find-roadmap-target', () => {
  it('finds topics, sections, and quests by id', () => {
    const data = buildSampleData();

    assert.equal(findTopicById(data, 'topic-api')?.shortLabel, 'API DESIGN');
    assert.equal(findTopicById(data, 'missing'), undefined);

    const foundSec = findSectionById(data, 'topic-api__0_rate-limit');
    assert.equal(foundSec?.topic.id, 'topic-api');
    assert.equal(foundSec?.section.label, 'Rate Limit');
    assert.equal(findSectionById(data, 'missing-sec'), null);

    assert.equal(findQuestById(data, 'sq-1-deadlock')?.serial, 'SQ_01');
    assert.equal(findQuestById(data, 'missing-quest'), undefined);
  });

  it('reconciles removed targets back to safe defaults', () => {
    const data = buildSampleData();

    assert.deepEqual(
      reconcileSelectedTarget(data, { type: 'section', id: 'topic-api__0_rate-limit' }),
      { type: 'section', id: 'topic-api__0_rate-limit' },
    );
    assert.deepEqual(
      reconcileSelectedTarget(data, { type: 'section', id: 'deleted-section' }),
      { type: 'center', id: 'center-2026' },
    );
    assert.deepEqual(
      reconcileSelectedTarget(data, { type: 'topic', id: 'deleted-topic' }),
      { type: 'center', id: 'center-2026' },
    );
    assert.deepEqual(
      reconcileSelectedTarget(data, { type: 'quest', id: 'deleted-quest' }),
      { type: 'quests-log', id: 'quests-log' },
    );
  });
});
