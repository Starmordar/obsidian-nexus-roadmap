import { Container } from 'pixi.js';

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
import { syncSceneVisualState } from './sync-scene-visual-state.ts';
import type { SceneVisualIndex } from './sync-scene-visual-state.ts';

interface GraphSceneController {
  container: Container;
  rebuild: (options: RebuildPixiGraphOptions) => void;
  syncVisualState: (options: SyncPixiVisualStateOptions) => void;
  tick: (deltaSeconds: number) => void;
  isPointerOverInteractiveNode: () => boolean;
  clearHover: () => void;
  destroy: () => void;
}

interface CreateGraphSceneOptions {
  textureCache: SvgTextureCache;
  handlers: NodesLayerEventHandlers;
}

function createGraphScene({
  textureCache,
  handlers,
}: CreateGraphSceneOptions): GraphSceneController {
  const container = new Container();
  let visualIndex: SceneVisualIndex | null = null;
  let pulseAnimator: PulseAnimator | null = null;
  let hoveredNodeKey: string | null = null;
  let elapsedSeconds = 0;

  function clearHover(): void {
    if (!hoveredNodeKey) return;
    hoveredNodeKey = null;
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
      collapsedTopics,
      selectedTarget,
      highlightMode,
      theme,
      textureCache,
      handlers: {
        onSelectNode: handlers.onSelectNode,
        onToggleCollapse: handlers.onToggleCollapse,
        onHoverNode: (type, id, event) => {
          hoveredNodeKey = buildNodeKey(type, id);
          handlers.onHoverNode(type, id, event);
        },
        onMoveTooltip: handlers.onMoveTooltip,
        onLeaveNode: () => {
          hoveredNodeKey = null;
          handlers.onLeaveNode();
        },
      },
    });

    pulseAnimator = createPulseAnimator({
      pulseTracks: pcb.pulseTracks,
      trunkContainersByTopic: pcb.trunkContainersByTopic,
      pulsingTargets: nodes.pulsingTargets,
      orbitingDots: nodes.orbitingDots,
    });

    container.addChild(
      pcb.guideLayer,
      pcb.outerOrbitLayer,
      pcb.pcbLayer,
      pulseAnimator.layer,
      nodes.pillsLayer,
      nodes.hubsLayer,
      nodes.centerLayer,
      nodes.questsLayer,
    );

    visualIndex = {
      pcb,
      nodeRefs: nodes.nodeRefs,
      lastSelectedKey: buildNodeKey(selectedTarget.type, selectedTarget.id),
      lastHighlightMode: highlightMode,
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
    syncVisualState: options => {
      if (visualIndex) syncSceneVisualState(visualIndex, options);
    },
    tick: deltaSeconds => {
      elapsedSeconds += deltaSeconds;
      pulseAnimator?.tick(elapsedSeconds);
    },
    isPointerOverInteractiveNode: () => hoveredNodeKey !== null,
    clearHover,
    destroy,
  };
}

export { createGraphScene };
export type { CreateGraphSceneOptions, GraphSceneController };
