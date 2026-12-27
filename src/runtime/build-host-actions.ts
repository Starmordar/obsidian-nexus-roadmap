import { CAMERA_CONFIG } from '../config/layout-config.ts';
import type { PixiGraphEngine } from '../graph/create-pixi-graph-engine.ts';
import { getTopicFocusBounds } from '../layout/get-topic-focus-bounds.ts';
import { findTopicById } from '../model/find-roadmap-target.ts';
import type { SelectedTarget } from '../model/roadmap-types.ts';
import type { SkillTreeHostActions, SkillTreeUiState } from '../ui/state/types.ts';

import type { SkillTreeRuntimeAdapter } from './runtime-types.ts';

interface BuildHostActionsOptions {
  adapter: SkillTreeRuntimeAdapter;
  getUiState: () => SkillTreeUiState;
  getGraphEngine: () => PixiGraphEngine | null;
  hasInitializedCamera: () => boolean;
  collapsedTopics: Set<string>;
  onCanvasReady: (el: HTMLElement) => void;
  onSelectTarget: (target: SelectedTarget, options?: { resetTab?: boolean }) => void;
  onClearHighlight: () => void;
  onToggleAllTopics: () => void;
  onExpandTopic: (topicId: string) => void;
  onSwitchRootFolder: (folderPath: string) => Promise<void>;
  onSetTopicVisibility: (folderName: string, isVisible: boolean) => Promise<void>;
}

function buildHostActions({
  adapter,
  getUiState,
  getGraphEngine,
  hasInitializedCamera,
  collapsedTopics,
  onCanvasReady,
  onSelectTarget,
  onClearHighlight,
  onToggleAllTopics,
  onExpandTopic,
  onSwitchRootFolder,
  onSetTopicVisibility,
}: BuildHostActionsOptions): SkillTreeHostActions {
  return {
    isMac: adapter.isMac,
    onCanvasReady,
    onSelectTarget,
    onClearHighlight,
    onZoomIn: () => getGraphEngine()?.zoomIn(),
    onZoomOut: () => getGraphEngine()?.zoomOut(),
    onResetView: () => {
      onClearHighlight();
      getGraphEngine()?.resetCamera({ animate: true });
    },
    onToggleAllTopics,
    onDrawerWidthCommit: width => {
      const uiState = getUiState();
      const settings = adapter.getSettings();
      uiState.drawerWidth = width;
      if (settings.drawerWidth === width) return;
      settings.drawerWidth = width;
      void adapter.onSettingsChange({ refresh: false });
    },
    onCanvasResize: () => {
      const engine = getGraphEngine();
      engine?.handleResize();
      if (!hasInitializedCamera()) {
        engine?.resetCamera({ animate: false });
      }
    },
    onGetFolderOptions: () => adapter.getFolderOptions(),
    onSwitchRootFolder: folderPath => {
      void onSwitchRootFolder(folderPath);
    },
    onSetTopicVisibility: (folderName, isVisible) => {
      void onSetTopicVisibility(folderName, isVisible);
    },
    onExpandTopic,
    onFocusNode: (x, y, scale) => {
      window.requestAnimationFrame(() => {
        const engine = getGraphEngine();
        engine?.handleResize();
        engine?.focusOn(x, y, scale);
      });
    },
    onFocusTopic: topicId => {
      const topic = findTopicById(getUiState().data, topicId);
      if (!topic) return;

      const bounds = getTopicFocusBounds(topic, collapsedTopics.has(topicId));
      window.requestAnimationFrame(() => {
        const engine = getGraphEngine();
        engine?.handleResize();
        engine?.focusBounds(bounds, { maxScale: CAMERA_CONFIG.defaultFocusScale });
      });
    },
    onOpenLink: adapter.openLink,
    loadPreview: adapter.loadPreview,
    renderMarkdown: adapter.renderMarkdown,
    onDisposePreview: adapter.onDisposePreview,
  };
}

export { buildHostActions };
export type { BuildHostActionsOptions };
