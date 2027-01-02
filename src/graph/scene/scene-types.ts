import type { Container, Graphics } from 'pixi.js';

import type { FocusBounds } from '../../layout/get-topic-focus-bounds.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type {
  ComputedLayoutMetrics,
  LayoutDistributionVia,
  LayoutSilkscreenZone,
  LayoutTrunkTrace,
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
  sourceContainer?: Container;
}

interface NodeVisualRef {
  container: Container;
  selectionFrame: Graphics;
  hoverFrame: Graphics;
}

interface PillLodRef {
  detail: Container;
  macroBlock: Graphics;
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

interface LayoutTrunkVisual {
  container: Container;
  trace: LayoutTrunkTrace;
}

interface DistributionViaVisual {
  container: Container;
  via: LayoutDistributionVia;
}

interface SilkscreenZoneVisual {
  container: Container;
  zone: LayoutSilkscreenZone;
  baseAlpha: number;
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
  silkscreenLayer: Container;
  outerOrbitLayer: Container;
  pcbLayer: Container;
  layoutTrunks: LayoutTrunkVisual[];
  distributionVias: DistributionViaVisual[];
  silkscreenZones: SilkscreenZoneVisual[];
  busTracesByTopic: Map<string, Graphics[]>;
  busJunctionsByTopic: Map<string, Graphics[]>;
  pulseTracks: PulseTrack[];
  syncOuterOrbitBackdrop: (highlightMode: GraphHighlightMode) => void;
}

interface NodesLayerBuildResult {
  pillsLayer: Container;
  hubsLayer: Container;
  centerLayer: Container;
  questsLayer: Container;
  nodeRefs: Map<string, NodeVisualRef>;
  pillLodRefs: PillLodRef[];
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
  DistributionViaVisual,
  LayoutTrunkVisual,
  NodesLayerBuildResult,
  NodesLayerEventHandlers,
  NodeVisualRef,
  OrbitingDotRef,
  PcbLayerBuildResult,
  PillLodRef,
  PixiGraphEngine,
  PixiGraphEngineOptions,
  PulseTrack,
  RebuildPixiGraphOptions,
  SampledPolyline,
  SilkscreenZoneVisual,
  SyncPixiVisualStateOptions,
};
