import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  PILL_H,
  PILL_W,
  TOPIC_HUB_H,
  TOPIC_HUB_W,
} from '../src/config/layout-config.ts';
import { getTopicFocusBounds } from '../src/layout/get-topic-focus-bounds.ts';
import type { RoadmapTopic } from '../src/model/roadmap-types.ts';

function buildTopic(): RoadmapTopic {
  return {
    id: 'topic-caching',
    label: 'Caching',
    shortLabel: 'CACHING',
    serial: 'CCH_01',
    folder: 'Caching',
    sourcePath: 'Caching/- Roadmap.md',
    hasRoadmapFile: true,
    angle: 0,
    x: 680,
    y: 0,
    sections: [
      {
        id: 'sec-1',
        topicId: 'topic-caching',
        label: '1. Basics',
        rawHeading: '1. Basics',
        priority: 'required',
        sourcePath: 'Caching/- Roadmap.md',
        items: [],
        linkedNotes: [],
        needsReview: false,
        x: 960,
        y: -120,
      },
      {
        id: 'sec-2',
        topicId: 'topic-caching',
        label: '2. Deep Dive',
        rawHeading: '2. Deep Dive',
        priority: 'required',
        sourcePath: 'Caching/- Roadmap.md',
        items: [],
        linkedNotes: [],
        needsReview: false,
        x: 1200,
        y: 140,
      },
    ],
  };
}

describe('getTopicFocusBounds', () => {
  it('encloses the hub and all visible section pills when expanded', () => {
    const topic = buildTopic();
    const bounds = getTopicFocusBounds(topic, false);

    assert.deepEqual(bounds, {
      minX: 680 - TOPIC_HUB_W / 2,
      maxX: 1200 + PILL_W / 2,
      minY: -120 - PILL_H / 2,
      maxY: 140 + PILL_H / 2,
    });
  });

  it('encloses only the topic hub when collapsed', () => {
    const topic = buildTopic();
    const bounds = getTopicFocusBounds(topic, true);

    assert.deepEqual(bounds, {
      minX: 680 - TOPIC_HUB_W / 2,
      maxX: 680 + TOPIC_HUB_W / 2,
      minY: -TOPIC_HUB_H / 2,
      maxY: TOPIC_HUB_H / 2,
    });
  });
});
