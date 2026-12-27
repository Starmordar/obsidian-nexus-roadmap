import type { Container, Graphics } from 'pixi.js';

import type { FocusBounds } from '../../layout/get-topic-focus-bounds.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type {
  ComputedLayoutMetrics,
  SelectedTarget,
  VaultRoadmapData,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import type { FocusBoundsOptions } from '../camera/camera-types.ts';
import type { SampledPolyline } from '../draw/parse-graph-geometry.ts';

interface PulseTrack {
  polyline: SampledPolyline;
  color: number;
  speed: number;
  phase: number;
  topicId: string;
  isReview: boolean;
}

interface NodeVisualRef {
  container: Container;
  selectionFrame: Graphics;
  hoverFrame: Graphics;
}

interface OrbitingDotRef {
  graphics: Graphics;
  rx: number;
  ry: number;
  cosR: number;
  sinR: number;
  baseAngle: number;
  speed: number;
}

interface NodesLayerEventHandlers {
  onSelectNode: (target: SelectedTarget) => void;
  onToggleCollapse: (topicId: string) => void;
  onHoverNode: (type: SelectedTarget['type'], id: string, event: MouseEvent) => void;
  onMoveTooltip: (event: MouseEvent) => void;
  onLeaveNode: () => void;
}

interface PcbLayerBuildResult {
  guideLayer: Container;
  outerOrbitLayer: Container;
  pcbLayer: Container;
  trunkContainersByTopic: Map<string, Container>;
  busTracesByTopic: Map<string, Graphics[]>;
  busJunctionsByTopic: Map<string, Graphics[]>;
  tethersByQuest: Map<string, Graphics>;
  pulseTracks: PulseTrack[];
  syncOuterOrbitBackdrop: (highlightMode: GraphHighlightMode) => void;
}

interface NodesLayerBuildResult {
  pillsLayer: Container;
  hubsLayer: Container;
  centerLayer: Container;
  questsLayer: Container;
  nodeRefs: Map<string, NodeVisualRef>;
  pulsingTargets: Container[];
  orbitingDots: OrbitingDotRef[];
}

interface PixiGraphEngineOptions extends NodesLayerEventHandlers {
  canvasWrapper: HTMLElement;
  getLayoutMetrics: () => ComputedLayoutMetrics;
  getScrollZoomStep: () => number;
  onCanvasClick: () => void;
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

export type {
  NodesLayerBuildResult,
  NodesLayerEventHandlers,
  NodeVisualRef,
  OrbitingDotRef,
  PcbLayerBuildResult,
  PixiGraphEngine,
  PixiGraphEngineOptions,
  PulseTrack,
  RebuildPixiGraphOptions,
  SampledPolyline,
  SyncPixiVisualStateOptions,
};
