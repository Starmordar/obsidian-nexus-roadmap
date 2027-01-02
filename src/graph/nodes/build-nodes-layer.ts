import { Container } from 'pixi.js';

import { getSideQuestOpacity } from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type {
  Point2D,
  SelectedTarget,
  VaultRoadmapData,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import type { SvgTextureCache } from '../draw/create-svg-texture-cache.ts';
import type {
  NodesLayerBuildResult,
  NodesLayerEventHandlers,
  NodeVisualRef,
  OrbitingDotRef,
  PillLodRef,
} from '../scene/scene-types.ts';

import { buildNodeKey } from './bind-node-interaction.ts';
import { buildCenterHubNode } from './hubs/build-center-hub.ts';
import { buildTopicHubNode } from './hubs/build-topic-hub.ts';
import { buildSectionPillNode } from './pills/build-section-pill.ts';
import { buildActiveQuestNode } from './quests/build-active-quest.ts';
import { buildCompletedQuestNode } from './quests/build-completed-quest.ts';

interface BuildNodesLayerOptions {
  data: VaultRoadmapData;
  corePos?: Point2D;
  collapsedTopics: Set<string>;
  selectedTarget: SelectedTarget;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
}

function buildNodesLayer({
  data,
  corePos,
  collapsedTopics,
  selectedTarget,
  highlightMode,
  theme,
  textureCache,
  handlers,
}: BuildNodesLayerOptions): NodesLayerBuildResult {
  const pillsLayer = new Container();
  const hubsLayer = new Container();
  const centerLayer = new Container();
  const questsLayer = new Container();
  const nodeRefs = new Map<string, NodeVisualRef>();
  const pillLodRefs: PillLodRef[] = [];
  const pulsingTargets: Container[] = [];
  const orbitingDots: OrbitingDotRef[] = [];

  for (const topic of data.topics) {
    if (!collapsedTopics.has(topic.id)) {
      for (const section of topic.sections) {
        const pill = buildSectionPillNode({
          section,
          selectedTarget,
          highlightMode,
          theme,
          handlers,
          pulsingTargets,
        });
        pillsLayer.addChild(pill.container);
        nodeRefs.set(buildNodeKey('section', section.id), pill);
        pillLodRefs.push(pill.lod);
      }
    }

    const hub = buildTopicHubNode({
      topic,
      isCollapsed: collapsedTopics.has(topic.id),
      isSelected: selectedTarget.type === 'topic' && selectedTarget.id === topic.id,
      highlightMode,
      theme,
      textureCache,
      handlers,
      pulsingTargets,
    });
    hubsLayer.addChild(hub.container);
    nodeRefs.set(buildNodeKey('topic', topic.id), hub);
  }

  const centerHub = buildCenterHubNode({
    corePos,
    isSelected: selectedTarget.type === 'center',
    theme,
    textureCache,
    handlers,
  });
  centerLayer.addChild(centerHub.container);
  nodeRefs.set(buildNodeKey('center', 'center-2026'), centerHub);

  for (const quest of data.sideQuests) {
    const isSelected = selectedTarget.type === 'quest' && selectedTarget.id === quest.id;
    const opacity = getSideQuestOpacity({
      mode: highlightMode,
      questId: quest.id,
      needsReview: quest.needsReview,
      relatedTopicId: quest.relatedTopicId ?? null,
    });

    const questNode =
      quest.lifecycle === 'completed'
        ? buildCompletedQuestNode({
            quest,
            isSelected,
            opacity,
            theme,
            textureCache,
            handlers,
            pulsingTargets,
            orbitingDots,
          })
        : buildActiveQuestNode({
            quest,
            isSelected,
            opacity,
            theme,
            textureCache,
            handlers,
            pulsingTargets,
          });

    questsLayer.addChild(questNode.container);
    nodeRefs.set(buildNodeKey('quest', quest.id), questNode);
  }

  return {
    pillsLayer,
    hubsLayer,
    centerLayer,
    questsLayer,
    nodeRefs,
    pillLodRefs,
    pulsingTargets,
    orbitingDots,
  };
}

export { buildNodesLayer };
export type { BuildNodesLayerOptions };
