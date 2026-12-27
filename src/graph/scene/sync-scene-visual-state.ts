import { getTopicStats } from '../../model/get-roadmap-stats.ts';
import {
  areHighlightModesEqual,
  getBusSegmentOpacity,
  getJunctionOpacity,
  getQuestTetherOpacity,
  getSectionPillOpacity,
  getSideQuestOpacity,
  getTopicHubOpacity,
  getTrunkOpacity,
} from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type { VaultRoadmapData } from '../../model/roadmap-types.ts';
import { buildNodeKey } from '../nodes/bind-node-interaction.ts';

import type {
  NodeVisualRef,
  PcbLayerBuildResult,
  SyncPixiVisualStateOptions,
} from './scene-types.ts';

interface SceneVisualIndex {
  pcb: PcbLayerBuildResult;
  nodeRefs: Map<string, NodeVisualRef>;
  lastSelectedKey: string | null;
  lastHighlightMode: GraphHighlightMode;
}

interface SyncQuestOpacitiesOptions {
  data: VaultRoadmapData;
  highlightMode: GraphHighlightMode;
}

function syncSceneVisualState(scene: SceneVisualIndex, options: SyncPixiVisualStateOptions): void {
  const { data, selectedTarget, highlightMode, collapsedTopics, theme } = options;
  const nextKey = buildNodeKey(selectedTarget.type, selectedTarget.id);

  if (nextKey !== scene.lastSelectedKey) {
    const prevRef = scene.lastSelectedKey ? scene.nodeRefs.get(scene.lastSelectedKey) : undefined;
    if (prevRef) prevRef.selectionFrame.visible = false;
    const nextRef = scene.nodeRefs.get(nextKey);
    if (nextRef) nextRef.selectionFrame.visible = true;
    scene.lastSelectedKey = nextKey;
  }

  if (areHighlightModesEqual(scene.lastHighlightMode, highlightMode)) return;
  scene.lastHighlightMode = highlightMode;
  scene.pcb.syncOuterOrbitBackdrop(highlightMode);

  syncTopicOpacities(scene, { data, highlightMode, collapsedTopics, theme });
  syncQuestOpacities(scene, { data, highlightMode });
}

function syncTopicOpacities(
  scene: SceneVisualIndex,
  {
    data,
    highlightMode,
    collapsedTopics,
    theme,
  }: Omit<SyncPixiVisualStateOptions, 'selectedTarget'>,
): void {
  for (const topic of data.topics) {
    const stats = getTopicStats(topic);
    const hasReview = stats.reviewCount > 0;
    const statusTheme = theme.palette.getStatusTheme({
      done: stats.totalDone,
      total: stats.totalItems,
      needsReview: hasReview,
      isTopicHub: true,
    });

    const trunk = scene.pcb.trunkContainersByTopic.get(topic.id);
    if (trunk) {
      trunk.alpha = getTrunkOpacity({
        mode: highlightMode,
        topicId: topic.id,
        hasReview,
        statusKey: statusTheme.key,
      });
    }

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

function syncQuestOpacities(
  scene: SceneVisualIndex,
  { data, highlightMode }: SyncQuestOpacitiesOptions,
): void {
  for (const quest of data.sideQuests) {
    const questRef = scene.nodeRefs.get(buildNodeKey('quest', quest.id));
    const params = {
      mode: highlightMode,
      questId: quest.id,
      needsReview: quest.needsReview,
      relatedTopicId: quest.relatedTopicId ?? null,
    };
    if (questRef) questRef.container.alpha = getSideQuestOpacity(params);

    const tether = scene.pcb.tethersByQuest.get(quest.id);
    if (tether) tether.alpha = getQuestTetherOpacity(params);
  }
}

export { syncSceneVisualState };
export type { SceneVisualIndex };
