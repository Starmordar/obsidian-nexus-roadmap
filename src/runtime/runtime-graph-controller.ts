import { DEFAULT_LAYOUT_METRICS } from '../config/layout-config.ts';
import { createPixiGraphEngine } from '../graph/create-pixi-graph-engine.ts';
import type { PixiGraphEngine } from '../graph/create-pixi-graph-engine.ts';
import { calculateGraphLayout } from '../layout/calculate-graph-layout.ts';
import type { ComputedLayoutMetrics, SelectedTarget } from '../model/roadmap-types.ts';
import { getThemeById } from '../theme/theme-registry.ts';
import type { SkillTreeUiState } from '../ui/state/types.ts';

import { syncThemeClass } from './graph-interaction-helpers.ts';
import { createTooltipHandlers } from './runtime-settings-actions.ts';
import type { SkillTreeRuntimeAdapter } from './runtime-types.ts';

interface RuntimeGraphController {
  init: (canvasWrapper: HTMLElement) => Promise<void>;
  rebuild: () => void;
  syncVisualState: () => void;
  fitInitialCamera: (isInitial: boolean) => void;
  resetCameraFlag: () => void;
  hasInitializedCamera: () => boolean;
  getEngine: () => PixiGraphEngine | null;
  destroy: () => void;
}

interface CreateRuntimeGraphControllerOptions {
  containerEl: HTMLElement;
  adapter: SkillTreeRuntimeAdapter;
  collapsedTopics: Set<string>;
  getUiState: () => SkillTreeUiState | null;
  onCanvasClick: () => void;
  onSelectNode: (target: SelectedTarget) => void;
  onToggleCollapse: (topicId: string) => void;
}

function createRuntimeGraphController({
  containerEl,
  adapter,
  collapsedTopics,
  getUiState,
  onCanvasClick,
  onSelectNode,
  onToggleCollapse,
}: CreateRuntimeGraphControllerOptions): RuntimeGraphController {
  let layoutMetrics: ComputedLayoutMetrics = { ...DEFAULT_LAYOUT_METRICS };
  let hasInitializedCamera = false;
  let canvasWrapperEl: HTMLElement | null = null;
  let graphEngine: PixiGraphEngine | null = null;

  async function init(canvasWrapper: HTMLElement): Promise<void> {
    canvasWrapperEl = canvasWrapper;
    const tooltipHandlers = createTooltipHandlers({
      getUiState,
      getCanvasWrapper: () => canvasWrapperEl,
    });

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
    layoutMetrics = calculateGraphLayout(uiState.data, collapsedTopics, theme);

    graphEngine?.rebuild({
      data: uiState.data,
      layoutMetrics,
      selectedTarget: uiState.selectedTarget,
      collapsedTopics,
      highlightMode: uiState.highlightMode,
      theme,
    });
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

  function fitInitialCamera(isInitial: boolean): void {
    if (!isInitial && hasInitializedCamera) return;
    window.requestAnimationFrame(() => {
      graphEngine?.handleResize();
      graphEngine?.resetCamera({ animate: false });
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
    fitInitialCamera,
    resetCameraFlag: () => {
      hasInitializedCamera = false;
    },
    hasInitializedCamera: () => hasInitializedCamera,
    getEngine: () => graphEngine,
    destroy,
  };
}

export { createRuntimeGraphController };
export type { RuntimeGraphController };
