import { Application, Container, Graphics } from 'pixi.js';

import type { FocusBounds } from '../layout/get-topic-focus-bounds.ts';
import { getTopicStats } from '../model/get-roadmap-stats.ts';
import {
  areHighlightModesEqual,
  getBusSegmentOpacity,
  getJunctionOpacity,
  getQuestTetherOpacity,
  getSectionPillOpacity,
  getSideQuestOpacity,
  getTopicHubOpacity,
  getTrunkOpacity,
} from '../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../model/resolve-graph-highlight.ts';
import type {
  ComputedLayoutMetrics,
  SelectedTarget,
  VaultRoadmapData,
} from '../model/roadmap-types.ts';
import type { GraphTheme } from '../theme/theme-types.ts';

import { buildNodeKey, buildPixiNodesLayer } from './build-pixi-nodes-layer.ts';
import type {
  NodeVisualRef,
  OrbitingDotRef,
} from './build-pixi-nodes-layer.ts';
import { buildPixiPcbLayer } from './build-pixi-pcb-layer.ts';
import type { PcbLayerBuildResult, PulseTrack } from './build-pixi-pcb-layer.ts';
import { createPixiCamera } from './create-pixi-camera.ts';
import type { FocusBoundsOptions, PixiCameraController } from './create-pixi-camera.ts';
import { createSvgTextureCache } from './create-svg-texture-cache.ts';
import { samplePointAlongPolyline } from './pixi-draw-helpers.ts';

interface PixiGraphEngineOptions {
  canvasWrapper: HTMLElement;
  getLayoutMetrics: () => ComputedLayoutMetrics;
  getScrollZoomStep: () => number;
  onCanvasClick: () => void;
  onSelectNode: (target: SelectedTarget) => void;
  onToggleCollapse: (topicId: string) => void;
  onHoverNode: (type: SelectedTarget['type'], id: string, event: MouseEvent) => void;
  onMoveTooltip: (event: MouseEvent) => void;
  onLeaveNode: () => void;
}

interface RebuildPixiGraphOptions {
  data: VaultRoadmapData;
  layoutMetrics: ComputedLayoutMetrics;
  selectedTarget: SelectedTarget;
  collapsedTopics: Set<string>;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}

interface SyncPixiVisualStateOptions {
  data: VaultRoadmapData;
  selectedTarget: SelectedTarget;
  highlightMode: GraphHighlightMode;
  collapsedTopics: Set<string>;
  theme: GraphTheme;
}

interface PixiGraphEngine {
  init: () => Promise<void>;
  rebuild: (options: RebuildPixiGraphOptions) => void;
  syncVisualState: (options: SyncPixiVisualStateOptions) => void;
  handleResize: () => void;
  resetCamera: (options?: { animate?: boolean }) => void;
  focusOn: (worldX: number, worldY: number, targetScale?: number) => void;
  focusBounds: (bounds: FocusBounds, options?: FocusBoundsOptions) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  destroy: () => void;
}

interface SceneIndex {
  pcb: PcbLayerBuildResult;
  nodeRefs: Map<string, NodeVisualRef>;
  pulsingTargets: Container[];
  orbitingDots: OrbitingDotRef[];
  pulseTracks: PulseTrack[];
  lastSelectedKey: string | null;
  lastHighlightMode: GraphHighlightMode;
}

function createPixiGraphEngine({
  canvasWrapper,
  getLayoutMetrics,
  getScrollZoomStep,
  onCanvasClick,
  onSelectNode,
  onToggleCollapse,
  onHoverNode,
  onMoveTooltip,
  onLeaveNode,
}: PixiGraphEngineOptions): PixiGraphEngine {
  const app = new Application();
  const worldContainer = new Container();
  const sceneRoot = new Container();
  const pulseGraphics = new Graphics();
  pulseGraphics.eventMode = 'none';

  const textureCache = createSvgTextureCache();
  let camera: PixiCameraController | null = null;
  let sceneIndex: SceneIndex | null = null;
  let hoveredNodeKey: string | null = null;
  let elapsedSeconds = 0;
  let isInitialized = false;
  let isDestroyed = false;

  function handleCanvasMouseLeave() {
    if (!hoveredNodeKey) return;
    hoveredNodeKey = null;
    onLeaveNode();
  }

  async function init(): Promise<void> {
    if (isInitialized || isDestroyed) return;

    const hostWin = canvasWrapper.ownerDocument.defaultView ?? window;
    await Promise.all([
      preloadDocumentFonts(canvasWrapper.ownerDocument),
      app.init({
        width: Math.max(1, canvasWrapper.clientWidth),
        height: Math.max(1, canvasWrapper.clientHeight),
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(hostWin.devicePixelRatio || 1, 2),
        preference: 'webgl',
      }),
    ]);

    if (isDestroyed) {
      app.destroy(true, { children: true });
      return;
    }

    app.canvas.classList.add('cr-skill-canvas');
    app.canvas.addEventListener('mouseleave', handleCanvasMouseLeave);
    canvasWrapper.insertBefore(app.canvas, canvasWrapper.firstChild);

    worldContainer.addChild(sceneRoot);
    app.stage.addChild(worldContainer);

    camera = createPixiCamera({
      canvas: app.canvas,
      canvasWrapper,
      worldContainer,
      getLayoutMetrics,
      getScrollZoomStep,
      isPointerOverInteractiveNode: () => hoveredNodeKey !== null,
      onCanvasClick,
    });

    app.ticker.add(ticker => {
      if (isDestroyed || canvasWrapper.ownerDocument.hidden) return;
      const dt = ticker.deltaMS / 1000;
      elapsedSeconds += dt;
      camera?.tick(dt);
      animateScene(elapsedSeconds);
    });

    isInitialized = true;
  }

  function rebuild({
    data,
    layoutMetrics,
    selectedTarget,
    collapsedTopics,
    highlightMode,
    theme,
  }: RebuildPixiGraphOptions): void {
    if (!isInitialized || isDestroyed) return;

    hoveredNodeKey = null;
    onLeaveNode();

    const oldChildren = sceneRoot.removeChildren();
    for (const child of oldChildren) {
      if (child !== pulseGraphics) {
        child.destroy({ children: true });
      }
    }
    pulseGraphics.clear();

    const pcb = buildPixiPcbLayer({
      data,
      layoutMetrics,
      collapsedTopics,
      highlightMode,
      theme,
    });

    const nodes = buildPixiNodesLayer({
      data,
      collapsedTopics,
      selectedTarget,
      highlightMode,
      theme,
      textureCache,
      handlers: {
        onSelectNode,
        onToggleCollapse,
        onHoverNode: (type, id, event) => {
          hoveredNodeKey = buildNodeKey(type, id);
          onHoverNode(type, id, event);
        },
        onMoveTooltip,
        onLeaveNode: () => {
          hoveredNodeKey = null;
          onLeaveNode();
        },
      },
    });

    sceneRoot.addChild(
      pcb.guideLayer,
      pcb.outerOrbitLayer,
      pcb.pcbLayer,
      pulseGraphics,
      nodes.pillsLayer,
      nodes.hubsLayer,
      nodes.centerLayer,
      nodes.questsLayer,
    );

    sceneIndex = {
      pcb,
      nodeRefs: nodes.nodeRefs,
      pulsingTargets: nodes.pulsingTargets,
      orbitingDots: nodes.orbitingDots,
      pulseTracks: pcb.pulseTracks,
      lastSelectedKey: buildNodeKey(selectedTarget.type, selectedTarget.id),
      lastHighlightMode: highlightMode,
    };
  }

  function syncVisualState({
    data,
    selectedTarget,
    highlightMode,
    collapsedTopics,
    theme,
  }: SyncPixiVisualStateOptions): void {
    if (!sceneIndex || isDestroyed) return;

    const nextKey = buildNodeKey(selectedTarget.type, selectedTarget.id);
    if (nextKey !== sceneIndex.lastSelectedKey) {
      if (sceneIndex.lastSelectedKey) {
        const prevRef = sceneIndex.nodeRefs.get(sceneIndex.lastSelectedKey);
        if (prevRef) prevRef.selectionFrame.visible = false;
      }
      const nextRef = sceneIndex.nodeRefs.get(nextKey);
      if (nextRef) nextRef.selectionFrame.visible = true;
      sceneIndex.lastSelectedKey = nextKey;
    }

    if (areHighlightModesEqual(sceneIndex.lastHighlightMode, highlightMode)) return;
    sceneIndex.lastHighlightMode = highlightMode;

    sceneIndex.pcb.syncOuterOrbitBackdrop(highlightMode);

    for (const topic of data.topics) {
      const stats = getTopicStats(topic);
      const hasReview = stats.reviewCount > 0;
      const statusTheme = theme.palette.getStatusTheme({
        done: stats.totalDone,
        total: stats.totalItems,
        needsReview: hasReview,
        isTopicHub: true,
      });

      const trunk = sceneIndex.pcb.trunkContainersByTopic.get(topic.id);
      if (trunk) {
        trunk.alpha = getTrunkOpacity({
          mode: highlightMode,
          topicId: topic.id,
          hasReview,
          statusKey: statusTheme.key,
        });
      }

      const hubRef = sceneIndex.nodeRefs.get(buildNodeKey('topic', topic.id));
      if (hubRef) {
        hubRef.container.alpha = getTopicHubOpacity({
          mode: highlightMode,
          topicId: topic.id,
          hasReview,
        });
      }

      if (collapsedTopics.has(topic.id)) continue;

      for (const section of topic.sections) {
        const pillRef = sceneIndex.nodeRefs.get(buildNodeKey('section', section.id));
        if (!pillRef) continue;
        pillRef.container.alpha = getSectionPillOpacity({
          mode: highlightMode,
          topicId: section.topicId,
          needsReview: section.needsReview,
        });
      }

      const traces = topic.busTraces ?? [];
      const traceGraphics = sceneIndex.pcb.busTracesByTopic.get(topic.id);
      if (traceGraphics) {
        for (let i = 0; i < traceGraphics.length && i < traces.length; i++) {
          const segment = traces[i];
          traceGraphics[i].alpha = getBusSegmentOpacity({
            mode: highlightMode,
            topicId: topic.id,
            isReview: segment.isReview,
            isSpine: segment.isSpine,
            isOptional: segment.isOptional,
          });
        }
      }

      const junctions = topic.busJunctions ?? [];
      const junctionGraphics = sceneIndex.pcb.busJunctionsByTopic.get(topic.id);
      if (junctionGraphics) {
        for (let i = 0; i < junctionGraphics.length && i < junctions.length; i++) {
          junctionGraphics[i].alpha = getJunctionOpacity({
            mode: highlightMode,
            topicId: topic.id,
            isReview: junctions[i].isReview,
          });
        }
      }
    }

    for (const quest of data.sideQuests) {
      const questRef = sceneIndex.nodeRefs.get(buildNodeKey('quest', quest.id));
      if (questRef) {
        questRef.container.alpha = getSideQuestOpacity({
          mode: highlightMode,
          questId: quest.id,
          needsReview: quest.needsReview,
          relatedTopicId: quest.relatedTopicId ?? null,
        });
      }

      const tether = sceneIndex.pcb.tethersByQuest.get(quest.id);
      if (tether) {
        tether.alpha = getQuestTetherOpacity({
          mode: highlightMode,
          questId: quest.id,
          needsReview: quest.needsReview,
          relatedTopicId: quest.relatedTopicId ?? null,
        });
      }
    }
  }

  function animateScene(t: number): void {
    if (!sceneIndex) return;

    // 1. Subtle pulse on REV badges & NEW quest beacons
    const pulseAlpha = 0.72 + 0.28 * Math.sin(t * 3.1);
    for (const target of sceneIndex.pulsingTargets) {
      if (!target.destroyed) {
        target.alpha = pulseAlpha;
      }
    }

    // 2. Orbiting constellation dots on completed Side Quests
    for (const dot of sceneIndex.orbitingDots) {
      if (dot.graphics.destroyed) continue;
      const theta = dot.baseAngle + t * dot.speed;
      const lx = Math.cos(theta) * dot.rx;
      const ly = Math.sin(theta) * dot.ry;
      const cosR = Math.cos(dot.rotationRad);
      const sinR = Math.sin(dot.rotationRad);
      dot.graphics.position.set(lx * cosR - ly * sinR, lx * sinR + ly * cosR);
    }

    // 3. Glowing energy packets traveling along active/review PCB trunks
    pulseGraphics.clear();
    for (const track of sceneIndex.pulseTracks) {
      const trunkAlpha = sceneIndex.pcb.trunkContainersByTopic.get(track.topicId)?.alpha ?? 0.5;
      if (trunkAlpha < 0.25) continue;

      const progress = (track.phase + t * track.speed) % 1;
      const head = samplePointAlongPolyline(track.points, progress);
      const trail = samplePointAlongPolyline(track.points, Math.max(0, progress - 0.045));
      const packetAlpha = Math.min(1, trunkAlpha * 0.95);

      pulseGraphics.moveTo(trail.x, trail.y);
      pulseGraphics.lineTo(head.x, head.y);
      pulseGraphics.stroke({ color: track.color, width: 3.4, alpha: packetAlpha * 0.55 });

      pulseGraphics.circle(head.x, head.y, 4.8);
      pulseGraphics.fill({ color: track.color, alpha: packetAlpha * 0.28 });

      pulseGraphics.circle(head.x, head.y, 2.3);
      pulseGraphics.fill({ color: 0xffffff, alpha: packetAlpha * 0.9 });
    }
  }

  function handleResize(): void {
    if (!isInitialized || isDestroyed) return;
    const width = canvasWrapper.clientWidth;
    const height = canvasWrapper.clientHeight;
    if (width <= 0 || height <= 0) return;
    if (width === app.screen.width && height === app.screen.height) return;

    app.renderer.resize(width, height);
    camera?.handleResize();
    // Synchronously redraw into the resized WebGL buffer before browser paint to prevent flicker
    app.render();
  }

  function resetCamera(options?: { animate?: boolean }): void {
    camera?.reset(options);
  }

  function focusOn(worldX: number, worldY: number, targetScale?: number): void {
    camera?.focusOn(worldX, worldY, targetScale);
  }

  function focusBounds(bounds: FocusBounds, options?: FocusBoundsOptions): void {
    camera?.focusBounds(bounds, options);
  }

  function zoomIn(): void {
    camera?.zoomIn();
  }

  function zoomOut(): void {
    camera?.zoomOut();
  }

  function destroy(): void {
    if (isDestroyed) return;
    isDestroyed = true;

    camera?.dispose();
    camera = null;
    sceneIndex = null;
    textureCache.destroy();

    if (isInitialized) {
      app.canvas.removeEventListener('mouseleave', handleCanvasMouseLeave);
      app.destroy(true, { children: true });
      isInitialized = false;
    }
  }

  return {
    init,
    rebuild,
    syncVisualState,
    handleResize,
    resetCamera,
    focusOn,
    focusBounds,
    zoomIn,
    zoomOut,
    destroy,
  };
}

async function preloadDocumentFonts(doc: Document): Promise<void> {
  const fontSet = doc.fonts;
  if (!fontSet) return;

  const loadTasks = Promise.allSettled([
    fontSet.load('700 12px "Nexus Chakra Petch"'),
    fontSet.load('600 12px "Nexus Inter"'),
    fontSet.load('700 12px "Nexus JetBrains Mono"'),
    fontSet.ready,
  ]);
  const timeout = new Promise<void>(resolve => {
    const hostWin = doc.defaultView ?? window;
    hostWin.setTimeout(resolve, 800);
  });

  await Promise.race([loadTasks, timeout]);
}

export { createPixiGraphEngine };
export type {
  PixiGraphEngine,
  PixiGraphEngineOptions,
  RebuildPixiGraphOptions,
  SyncPixiVisualStateOptions,
};
