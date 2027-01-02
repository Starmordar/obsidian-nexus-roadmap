import { DEFAULT_LAYOUT_METRICS } from '../config/layout-config.ts';
import { createPixiGraphEngine } from '../graph/create-pixi-graph-engine.ts';
import type { PixiGraphEngine } from '../graph/create-pixi-graph-engine.ts';
import { calculateGraphLayout } from '../layout/calculate-graph-layout.ts';
import type { LayoutExecutionOptions } from '../layout/types.ts';
import type { ComputedLayoutMetrics, SelectedTarget } from '../model/roadmap-types.ts';
import { getThemeById } from '../theme/theme-registry.ts';
import type { SkillTreeUiState } from '../ui/state/types.ts';

import { syncThemeClass } from './graph-interaction-helpers.ts';
import { createTooltipHandlers } from './runtime-settings-actions.ts';
import type { LayoutComputedEvent, SkillTreeRuntimeAdapter } from './runtime-types.ts';

interface RuntimeGraphController {
  init: (canvasWrapper: HTMLElement) => Promise<void>;
  rebuild: () => void;
  syncVisualState: () => void;
  fitInitialCamera: (isInitial: boolean) => void;
  fitCamera: (animate?: boolean) => void;
  resetCameraFlag: () => void;
  resetRegime: () => void;
  hasInitializedCamera: () => boolean;
  getLayoutMetrics: () => ComputedLayoutMetrics;
  getLayoutOptions: () => LayoutExecutionOptions;
  getEngine: () => PixiGraphEngine | null;
  destroy: () => void;
}

interface CreateRuntimeGraphControllerOptions {
  containerEl: HTMLElement;
  adapter: SkillTreeRuntimeAdapter;
  collapsedTopics: Set<string>;
  initialLayoutOptions?: LayoutExecutionOptions;
  onLayoutComputed?: (event: LayoutComputedEvent) => void;
  getUiState: () => SkillTreeUiState | null;
  onCanvasClick: () => void;
  onSelectNode: (target: SelectedTarget) => void;
  onToggleCollapse: (topicId: string) => void;
}

function createRuntimeGraphController({
  containerEl,
  adapter,
  collapsedTopics,
  initialLayoutOptions,
  onLayoutComputed,
  getUiState,
  onCanvasClick,
  onSelectNode,
  onToggleCollapse,
}: CreateRuntimeGraphControllerOptions): RuntimeGraphController {
  let layoutMetrics: ComputedLayoutMetrics = { ...DEFAULT_LAYOUT_METRICS };
  let previousRegime: string | null = initialLayoutOptions?.previousRegime ?? null;
  let hasInitializedCamera = false;
  let canvasWrapperEl: HTMLElement | null = null;
  let graphEngine: PixiGraphEngine | null = null;

  async function init(canvasWrapper: HTMLElement): Promise<void> {
    canvasWrapperEl = canvasWrapper;
    const tooltipHandlers = createTooltipHandlers({ getUiState, getCanvasWrapper: () => canvasWrapperEl });

    graphEngine = createPixiGraphEngine({
      canvasWrapper,
      getLayoutMetrics: () => layoutMetrics,
      getScrollZoomStep: () => adapter.getSettings().scrollZoomStep,
      onCanvasClick,
      onSelectNode,
      onToggleCollapse,
      ...tooltipHandlers,
    });
    await graphEngine.init();
  }

  function rebuild(): void {
    const uiState = getUiState();
    if (!uiState) return;

    const theme = getThemeById(adapter.getSettings().themeId);
    syncThemeClass(containerEl, theme);
    uiState.theme = theme;
    layoutMetrics = calculateGraphLayout(uiState.data, collapsedTopics, theme, { previousRegime });
    previousRegime = layoutMetrics.regime ?? null;

    graphEngine?.rebuild({
      data: uiState.data,
      layoutMetrics,
      selectedTarget: uiState.selectedTarget,
      collapsedTopics,
      highlightMode: uiState.highlightMode,
      theme,
    });

    onLayoutComputed?.({ data: uiState.data, metrics: layoutMetrics, collapsedTopics });
  }

  function syncVisualState(): void {
    const uiState = getUiState();
    if (!uiState) return;

    graphEngine?.syncVisualState({
      data: uiState.data,
      selectedTarget: uiState.selectedTarget,
      highlightMode: uiState.highlightMode,
      collapsedTopics,
      theme: getThemeById(adapter.getSettings().themeId),
    });
  }

  function fitCamera(animate = false): void {
    window.requestAnimationFrame(() => {
      graphEngine?.handleResize();
      graphEngine?.resetCamera({ animate });
      hasInitializedCamera = true;
    });
  }

  function destroy(): void {
    graphEngine?.destroy();
    graphEngine = null;
    canvasWrapperEl = null;
  }

  return {
    init,
    rebuild,
    syncVisualState,
    fitInitialCamera: isInitial => { if (isInitial || !hasInitializedCamera) fitCamera(false); },
    fitCamera,
    resetCameraFlag: () => { hasInitializedCamera = false; },
    resetRegime: () => { previousRegime = null; },
    hasInitializedCamera: () => hasInitializedCamera,
    getLayoutMetrics: () => layoutMetrics,
    getLayoutOptions: () => ({ previousRegime }),
    getEngine: () => graphEngine,
    destroy,
  };
}

export { createRuntimeGraphController };
export type { RuntimeGraphController };
