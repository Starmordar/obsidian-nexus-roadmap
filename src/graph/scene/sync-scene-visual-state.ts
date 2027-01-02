import {
  areHighlightModesEqual,
  getSideQuestOpacity,
} from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type { SelectedTarget, VaultRoadmapData } from '../../model/roadmap-types.ts';
import { buildNodeKey } from '../nodes/bind-node-interaction.ts';
import { resolveTopicGroupOpacity } from '../pcb/build-distribution-vias.ts';
import { resolveSilkscreenZoneOpacity } from '../pcb/build-silkscreen-zones.ts';

import type {
  NodeVisualRef,
  PcbLayerBuildResult,
  PillLodRef,
  SyncPixiVisualStateOptions,
} from './scene-types.ts';
import { syncSceneZoomLod } from './sync-scene-lod.ts';
import { syncTopicOpacities } from './sync-topic-opacities.ts';

interface HoveredNodeTarget {
  type: SelectedTarget['type'];
  id: string;
}

interface SceneVisualIndex {
  pcb: PcbLayerBuildResult;
  nodeRefs: Map<string, NodeVisualRef>;
  pillLodRefs: PillLodRef[];
  reviewTopicIds: Set<string>;
  sectionToTopicId: Map<string, string>;
  lastSelectedKey: string | null;
  lastHighlightMode: GraphHighlightMode;
  hoveredTarget: HoveredNodeTarget | null;
  lastLodScale: number;
  lodZoneBoost: number;
}

function syncSceneVisualState(scene: SceneVisualIndex, options: SyncPixiVisualStateOptions): void {
  const { data, selectedTarget, highlightMode, collapsedTopics } = options;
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

  syncTopicOpacities(scene, { data, highlightMode, collapsedTopics });
  syncQuestOpacities(scene, data, highlightMode);
  syncExtendedPcbOpacities(scene);
}

function syncSceneHoverState(scene: SceneVisualIndex, hoveredTarget: HoveredNodeTarget | null): void {
  const prev = scene.hoveredTarget;
  if (prev?.type === hoveredTarget?.type && prev?.id === hoveredTarget?.id) return;

  scene.hoveredTarget = hoveredTarget;
  syncExtendedPcbOpacities(scene);
}

function applySceneZoomLod(scene: SceneVisualIndex, zoomScale: number): void {
  syncSceneZoomLod(scene, zoomScale, () => syncSilkscreenOpacities(scene));
}

function syncQuestOpacities(
  scene: SceneVisualIndex,
  data: VaultRoadmapData,
  highlightMode: GraphHighlightMode,
): void {
  for (const quest of data.sideQuests) {
    const questRef = scene.nodeRefs.get(buildNodeKey('quest', quest.id));
    if (!questRef) continue;
    questRef.container.alpha = getSideQuestOpacity({
      mode: highlightMode,
      questId: quest.id,
      needsReview: quest.needsReview,
      relatedTopicId: quest.relatedTopicId ?? null,
    });
  }
}

function syncExtendedPcbOpacities(scene: SceneVisualIndex): void {
  const hoveredTopicId = resolveHoveredTopicId(scene);
  const mode = scene.lastHighlightMode;

  for (const { container, trace } of scene.pcb.layoutTrunks) {
    if (container.destroyed) continue;
    container.alpha = resolveTopicGroupOpacity({
      mode,
      topicIds: trace.topicIds,
      isReview: trace.isReview,
      statusKey: trace.statusKey,
      reviewTopicIds: scene.reviewTopicIds,
      hoveredTopicId,
    });
  }

  for (const { container, via } of scene.pcb.distributionVias) {
    if (container.destroyed) continue;
    container.alpha = resolveTopicGroupOpacity({
      mode,
      topicIds: via.topicIds,
      isReview: via.isReview,
      statusKey: via.statusKey,
      reviewTopicIds: scene.reviewTopicIds,
      hoveredTopicId,
    });
  }

  syncSilkscreenOpacities(scene);
}

function syncSilkscreenOpacities(scene: SceneVisualIndex): void {
  const hoveredTopicId = resolveHoveredTopicId(scene);
  for (const entry of scene.pcb.silkscreenZones) {
    if (entry.container.destroyed) continue;
    entry.container.alpha = resolveSilkscreenZoneOpacity({
      zone: entry.zone,
      baseAlpha: entry.baseAlpha,
      mode: scene.lastHighlightMode,
      reviewTopicIds: scene.reviewTopicIds,
      hoveredTopicId,
      lodBoost: scene.lodZoneBoost,
    });
  }
}

function resolveHoveredTopicId(scene: SceneVisualIndex): string | null {
  const target = scene.hoveredTarget;
  if (!target) return null;
  if (target.type === 'topic') return target.id;
  if (target.type === 'section') return scene.sectionToTopicId.get(target.id) ?? null;
  return null;
}

export { applySceneZoomLod as syncSceneZoomLod, syncSceneHoverState, syncSceneVisualState };
export type { HoveredNodeTarget, SceneVisualIndex };
