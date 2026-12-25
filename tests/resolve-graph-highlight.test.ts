import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  NONE_HIGHLIGHT_MODE,
  deriveHighlightModeForTarget,
  getBusSegmentOpacity,
  getJunctionOpacity,
  getOuterOrbitBackdropState,
  getQuestTetherOpacity,
  getSectionPillOpacity,
  getSideQuestOpacity,
  getTopicHubOpacity,
  getTrunkOpacity,
  getWireRenderPriority,
  reconcileHighlightMode,
  toggleHighlightMode,
} from '../src/model/resolve-graph-highlight.ts';
import type { VaultRoadmapData } from '../src/model/roadmap-types.ts';

function buildFixtureData(): VaultRoadmapData {
  return {
    topics: [
      {
        id: 'topic-api',
        label: 'API Design',
        shortLabel: 'API DESIGN',
        serial: 'FNC_01',
        folder: 'API Design',
        sourcePath: 'API Design/- Roadmap.md',
        hasRoadmapFile: true,
        sections: [
          {
            id: 'topic-api__0_rest',
            topicId: 'topic-api',
            label: 'REST',
            rawHeading: 'REST',
            priority: 'required',
            sourcePath: 'API Design/- Roadmap.md',
            items: [],
            linkedNotes: [],
            needsReview: true,
            x: 0,
            y: 0,
          },
        ],
        angle: 0,
        x: 0,
        y: 0,
      },
      {
        id: 'topic-aws',
        label: 'AWS',
        shortLabel: 'AWS',
        serial: 'FNC_02',
        folder: 'AWS',
        sourcePath: 'AWS/- Roadmap.md',
        hasRoadmapFile: true,
        sections: [],
        angle: 1,
        x: 100,
        y: 0,
      },
    ],
    sideQuests: [
      {
        id: 'quest-1',
        label: 'Rate Limiter Spike',
        serial: 'SQ_01',
        folderPath: '- Side Quests',
        sourcePath: '- Side Quests/- Roadmap.md',
        archived: false,
        lifecycle: 'in_progress',
        hasChecklist: true,
        items: [],
        linkedNotes: [],
        done: 1,
        total: 2,
        pct: 0.5,
        needsReview: false,
        relatedTopicId: 'topic-api',
        x: 200,
        y: 0,
      },
      {
        id: 'quest-2',
        label: 'Incident Review',
        serial: 'SQ_02',
        folderPath: '- Side Quests',
        sourcePath: '- Side Quests/- Roadmap.md',
        archived: false,
        lifecycle: 'new',
        hasChecklist: true,
        items: [],
        linkedNotes: [],
        done: 0,
        total: 1,
        pct: 0,
        needsReview: true,
        x: -200,
        y: 0,
      },
    ],
  };
}

describe('resolve-graph-highlight', () => {
  it('derives exclusive spotlight modes from selection targets', () => {
    const data = buildFixtureData();

    assert.deepEqual(
      deriveHighlightModeForTarget(data, { type: 'center', id: 'center-2026' }),
      NONE_HIGHLIGHT_MODE,
    );
    assert.deepEqual(
      deriveHighlightModeForTarget(data, { type: 'quests-log', id: 'quests-log' }),
      { kind: 'outer-orbit' },
    );
    assert.deepEqual(
      deriveHighlightModeForTarget(data, { type: 'reviews-log', id: 'reviews-log' }),
      { kind: 'review' },
    );
    assert.deepEqual(
      deriveHighlightModeForTarget(data, { type: 'topic', id: 'topic-api' }),
      { kind: 'topic', topicId: 'topic-api' },
    );
    assert.deepEqual(
      deriveHighlightModeForTarget(data, { type: 'section', id: 'topic-api__0_rest' }),
      { kind: 'topic', topicId: 'topic-api' },
    );
    assert.deepEqual(
      deriveHighlightModeForTarget(data, { type: 'quest', id: 'quest-1' }),
      { kind: 'quest', questId: 'quest-1', relatedTopicId: 'topic-api' },
    );
    assert.deepEqual(
      deriveHighlightModeForTarget(data, { type: 'topic', id: 'missing-topic' }),
      NONE_HIGHLIGHT_MODE,
    );
  });

  it('toggles matching modes off and switches exclusively between modes', () => {
    const review = toggleHighlightMode(NONE_HIGHLIGHT_MODE, { kind: 'review' });
    assert.deepEqual(review, { kind: 'review' });

    assert.deepEqual(toggleHighlightMode(review, { kind: 'review' }), NONE_HIGHLIGHT_MODE);
    assert.deepEqual(
      toggleHighlightMode(review, { kind: 'topic', topicId: 'topic-api' }),
      { kind: 'topic', topicId: 'topic-api' },
    );
  });

  it('reconciles removed topics and quests back to none', () => {
    const data = buildFixtureData();

    assert.deepEqual(
      reconcileHighlightMode(data, { kind: 'topic', topicId: 'topic-api' }),
      { kind: 'topic', topicId: 'topic-api' },
    );
    assert.deepEqual(
      reconcileHighlightMode(data, { kind: 'topic', topicId: 'deleted-topic' }),
      NONE_HIGHLIGHT_MODE,
    );
    assert.deepEqual(
      reconcileHighlightMode(data, {
        kind: 'quest',
        questId: 'quest-1',
        relatedTopicId: null,
      }),
      { kind: 'quest', questId: 'quest-1', relatedTopicId: 'topic-api' },
    );
    assert.deepEqual(
      reconcileHighlightMode(data, {
        kind: 'quest',
        questId: 'deleted-quest',
        relatedTopicId: null,
      }),
      NONE_HIGHLIGHT_MODE,
    );
  });

  it('computes consistent opacities across hubs, pills, quests, traces, and tethers', () => {
    const reviewMode = { kind: 'review' } as const;
    assert.equal(getTopicHubOpacity({ mode: reviewMode, topicId: 'topic-api', hasReview: true }), 1);
    assert.equal(getTopicHubOpacity({ mode: reviewMode, topicId: 'topic-aws', hasReview: false }), 0.14);
    assert.equal(getSectionPillOpacity({ mode: reviewMode, topicId: 'topic-api', needsReview: false }), 0.14);
    assert.equal(getSideQuestOpacity({ mode: reviewMode, questId: 'quest-2', needsReview: true, relatedTopicId: null }), 1);
    assert.equal(getSideQuestOpacity({ mode: reviewMode, questId: 'quest-1', needsReview: false, relatedTopicId: 'topic-api' }), 0.14);
    assert.equal(getQuestTetherOpacity({ mode: reviewMode, questId: 'quest-1', needsReview: false, relatedTopicId: 'topic-api' }), 0.08);
    assert.equal(getQuestTetherOpacity({ mode: reviewMode, questId: 'quest-2', needsReview: true, relatedTopicId: null }), 0.85);

    const topicMode = { kind: 'topic', topicId: 'topic-api' } as const;
    assert.equal(getTopicHubOpacity({ mode: topicMode, topicId: 'topic-api', hasReview: false }), 1);
    assert.equal(getTopicHubOpacity({ mode: topicMode, topicId: 'topic-aws', hasReview: true }), 0.14);
    assert.equal(getSideQuestOpacity({ mode: topicMode, questId: 'quest-1', needsReview: false, relatedTopicId: 'topic-api' }), 1);
    assert.equal(getSideQuestOpacity({ mode: topicMode, questId: 'quest-2', needsReview: true, relatedTopicId: null }), 0.14);
    assert.equal(getTrunkOpacity({ mode: topicMode, topicId: 'topic-api', hasReview: false, statusKey: 'not_started' }), 0.95);
    assert.equal(getTrunkOpacity({ mode: topicMode, topicId: 'topic-aws', hasReview: true, statusKey: 'review' }), 0.1);
    assert.equal(getBusSegmentOpacity({ mode: topicMode, topicId: 'topic-aws', isReview: true, isSpine: true, isOptional: false }), 0.08);
    assert.equal(getJunctionOpacity({ mode: topicMode, topicId: 'topic-aws', isReview: true }), 0.08);

    const questMode = { kind: 'quest', questId: 'quest-1', relatedTopicId: 'topic-api' } as const;
    assert.equal(getSideQuestOpacity({ mode: questMode, questId: 'quest-1', needsReview: false, relatedTopicId: 'topic-api' }), 1);
    assert.equal(getSideQuestOpacity({ mode: questMode, questId: 'quest-2', needsReview: true, relatedTopicId: null }), 0.14);
    assert.equal(getTopicHubOpacity({ mode: questMode, topicId: 'topic-api', hasReview: false }), 1);
    assert.equal(getTopicHubOpacity({ mode: questMode, topicId: 'topic-aws', hasReview: false }), 0.14);
    assert.equal(getQuestTetherOpacity({ mode: questMode, questId: 'quest-1', needsReview: false, relatedTopicId: 'topic-api' }), 0.85);
    assert.deepEqual(getOuterOrbitBackdropState(questMode), {
      highlightOuterOrbit: true,
      isTopicFocused: false,
    });
  });

  it('orders PCB wires by status priority: unmapped -> completed -> not_started -> in_progress -> review', () => {
    const statuses = [
      'review',
      'in_progress',
      'not_started',
      'completed',
      'unmapped',
    ] as const;
    const sorted = statuses.toSorted(
      (a, b) => getWireRenderPriority(a) - getWireRenderPriority(b),
    );

    assert.deepEqual(sorted, [
      'unmapped',
      'completed',
      'not_started',
      'in_progress',
      'review',
    ]);
  });
});
