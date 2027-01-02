import { Container } from 'pixi.js';

import { getTopicStats } from '../../model/get-roadmap-stats.ts';
import type { VaultRoadmapData } from '../../model/roadmap-types.ts';
import type { SvgTextureCache } from '../draw/create-svg-texture-cache.ts';
import { buildNodeKey } from '../nodes/bind-node-interaction.ts';
import { buildNodesLayer } from '../nodes/build-nodes-layer.ts';
import { buildPcbLayer } from '../pcb/build-pcb-layer.ts';

import { createPulseAnimator } from './create-pulse-animator.ts';
import type { PulseAnimator } from './create-pulse-animator.ts';
import type {
  NodesLayerEventHandlers,
  RebuildPixiGraphOptions,
  SyncPixiVisualStateOptions,
} from './scene-types.ts';
import {
  syncSceneHoverState,
  syncSceneVisualState,
  syncSceneZoomLod,
} from './sync-scene-visual-state.ts';
import type { SceneVisualIndex } from './sync-scene-visual-state.ts';

interface GraphSceneController {
  container: Container;
  rebuild: (options: RebuildPixiGraphOptions) => void;
  syncVisualState: (options: SyncPixiVisualStateOptions) => void;
  syncZoom: (zoomScale: number) => void;
  tick: (deltaSeconds: number) => void;
  isPointerOverInteractiveNode: () => boolean;
  clearHover: () => void;
  destroy: () => void;
}

interface CreateGraphSceneOptions {
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
}

function createGraphScene({ textureCache, handlers }: CreateGraphSceneOptions): GraphSceneController {
  const container = new Container();
  let visualIndex: SceneVisualIndex | null = null;
  let pulseAnimator: PulseAnimator | null = null;
  let hoveredNodeKey: string | null = null;
  let elapsedSeconds = 0;

  function clearHover(): void {
    if (!hoveredNodeKey) return;
    hoveredNodeKey = null;
    if (visualIndex) syncSceneHoverState(visualIndex, null);
    handlers.onLeaveNode();
  }

  function rebuild(options: RebuildPixiGraphOptions): void {
    const { data, layoutMetrics, selectedTarget, collapsedTopics, highlightMode, theme } = options;
    hoveredNodeKey = null;
    handlers.onLeaveNode();

    for (const child of container.removeChildren()) child.destroy({ children: true });

    const pcb = buildPcbLayer({ data, layoutMetrics, collapsedTopics, highlightMode, theme });
    const nodes = buildNodesLayer({
      data,
      corePos: layoutMetrics.corePos,
      collapsedTopics,
      selectedTarget,
      highlightMode,
      theme,
      textureCache,
      handlers: {
        ...handlers,
        onHoverNode: (type, id, event) => {
          hoveredNodeKey = buildNodeKey(type, id);
          if (visualIndex) syncSceneHoverState(visualIndex, { type, id });
          handlers.onHoverNode(type, id, event);
        },
        onLeaveNode: () => {
          hoveredNodeKey = null;
          if (visualIndex) syncSceneHoverState(visualIndex, null);
          handlers.onLeaveNode();
        },
      },
    });

    pulseAnimator = createPulseAnimator({
      pulseTracks: pcb.pulseTracks,
      pulsingTargets: nodes.pulsingTargets,
      orbitingDots: nodes.orbitingDots,
    });

    container.addChild(
      pcb.guideLayer,
      pcb.silkscreenLayer,
      pcb.outerOrbitLayer,
      pcb.pcbLayer,
      pulseAnimator.layer,
      nodes.pillsLayer,
      nodes.hubsLayer,
      nodes.centerLayer,
      nodes.questsLayer,
    );

    const { reviewTopicIds, sectionToTopicId } = buildLookupMaps(data);
    visualIndex = {
      pcb, nodeRefs: nodes.nodeRefs, pillLodRefs: nodes.pillLodRefs, reviewTopicIds, sectionToTopicId,
      lastSelectedKey: buildNodeKey(selectedTarget.type, selectedTarget.id),
      lastHighlightMode: highlightMode, hoveredTarget: null, lastLodScale: -1, lodZoneBoost: 1,
    };
  }

  function destroy(): void {
    hoveredNodeKey = null;
    visualIndex = null;
    pulseAnimator = null;
    if (!container.destroyed) container.destroy({ children: true });
  }

  return {
    container,
    rebuild,
    syncVisualState: options => { if (visualIndex) syncSceneVisualState(visualIndex, options); },
    syncZoom: zoomScale => { if (visualIndex) syncSceneZoomLod(visualIndex, zoomScale); },
    tick: deltaSeconds => {
      elapsedSeconds += deltaSeconds;
      pulseAnimator?.tick(elapsedSeconds);
    },
    isPointerOverInteractiveNode: () => hoveredNodeKey !== null,
    clearHover,
    destroy,
  };
}

function buildLookupMaps(data: VaultRoadmapData) {
  const reviewTopicIds = new Set<string>();
  const sectionToTopicId = new Map<string, string>();
  for (const topic of data.topics) {
    if (getTopicStats(topic).reviewCount > 0) reviewTopicIds.add(topic.id);
    for (const section of topic.sections) sectionToTopicId.set(section.id, topic.id);
  }
  return { reviewTopicIds, sectionToTopicId };
}

export { createGraphScene };
export type { CreateGraphSceneOptions, GraphSceneController };
