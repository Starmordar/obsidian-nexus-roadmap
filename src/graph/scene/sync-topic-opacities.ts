import { getTopicStats } from '../../model/get-roadmap-stats.ts';
import {
  getBusSegmentOpacity,
  getJunctionOpacity,
  getSectionPillOpacity,
  getTopicHubOpacity,
} from '../../model/resolve-graph-highlight.ts';
import { buildNodeKey } from '../nodes/bind-node-interaction.ts';

import type { SyncPixiVisualStateOptions } from './scene-types.ts';
import type { SceneVisualIndex } from './sync-scene-visual-state.ts';

function syncTopicOpacities(
  scene: SceneVisualIndex,
  {
    data,
    highlightMode,
    collapsedTopics,
  }: Omit<SyncPixiVisualStateOptions, 'selectedTarget' | 'theme'>,
): void {
  for (const topic of data.topics) {
    const hasReview = getTopicStats(topic).reviewCount > 0;
    const hubRef = scene.nodeRefs.get(buildNodeKey('topic', topic.id));
    if (hubRef) {
      hubRef.container.alpha = getTopicHubOpacity({
        mode: highlightMode,
        topicId: topic.id,
        hasReview,
      });
    }

    if (collapsedTopics.has(topic.id)) continue;

    for (const section of topic.sections) {
      const pillRef = scene.nodeRefs.get(buildNodeKey('section', section.id));
      if (!pillRef) continue;
      pillRef.container.alpha = getSectionPillOpacity({
        mode: highlightMode,
        topicId: section.topicId,
        needsReview: section.needsReview,
      });
    }

    const traces = topic.busTraces ?? [];
    const traceGraphics = scene.pcb.busTracesByTopic.get(topic.id) ?? [];
    for (let i = 0; i < traceGraphics.length && i < traces.length; i++) {
      const { isReview, isSpine, isOptional } = traces[i];
      traceGraphics[i].alpha = getBusSegmentOpacity({
        mode: highlightMode,
        topicId: topic.id,
        isReview,
        isSpine,
        isOptional,
      });
    }

    const junctions = topic.busJunctions ?? [];
    const junctionGraphics = scene.pcb.busJunctionsByTopic.get(topic.id) ?? [];
    for (let i = 0; i < junctionGraphics.length && i < junctions.length; i++) {
      junctionGraphics[i].alpha = getJunctionOpacity({
        mode: highlightMode,
        topicId: topic.id,
        isReview: junctions[i].isReview,
      });
    }
  }
}

export { syncTopicOpacities };
