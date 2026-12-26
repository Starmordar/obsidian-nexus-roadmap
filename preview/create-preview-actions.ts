import { CAMERA_CONFIG } from '../src/config/layout-config.ts';
import type { PixiGraphEngine } from '../src/graph/create-pixi-graph-engine.ts';
import { getTopicFocusBounds } from '../src/layout/get-topic-focus-bounds.ts';
import { findTopicById } from '../src/model/find-roadmap-target.ts';
import type {
  RoadmapPluginSettings,
  SelectedTarget,
  VaultFolderOption,
} from '../src/model/roadmap-types.ts';
import type { SkillTreeHostActions, SkillTreeUiState } from '../src/ui/state/types.ts';

import { fetchNotePreview } from './preview-api.ts';
import { renderPreviewMarkdown } from './render-preview-markdown.ts';

interface CreatePreviewActionsOptions {
  getSettings: () => RoadmapPluginSettings;
  getUiState: () => SkillTreeUiState;
  getGraphEngine: () => PixiGraphEngine | null;
  getFolderOptions: () => VaultFolderOption[];
  hasInitializedCamera: () => boolean;
  collapsedTopics: Set<string>;
  onCanvasReady: (el: HTMLElement) => void;
  onSelectTarget: (target: SelectedTarget, options?: { resetTab?: boolean }) => void;
  onClearHighlight: () => void;
  onToggleAllTopics: () => void;
  onRebuildGraph: () => void;
  onSyncCollapseFlags: () => void;
  onSwitchRootFolder: (folderPath: string) => Promise<void>;
  onUpdateTopicVisibility: (folderName: string, isVisible: boolean) => Promise<void>;
}

function createPreviewActions({
  getSettings,
  getUiState,
  getGraphEngine,
  getFolderOptions,
  hasInitializedCamera,
  collapsedTopics,
  onCanvasReady,
  onSelectTarget,
  onClearHighlight,
  onToggleAllTopics,
  onRebuildGraph,
  onSyncCollapseFlags,
  onSwitchRootFolder,
  onUpdateTopicVisibility,
}: CreatePreviewActionsOptions): SkillTreeHostActions {
  return {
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
      getUiState().drawerWidth = width;
      getSettings().drawerWidth = width;
    },
    onCanvasResize: () => {
      const engine = getGraphEngine();
      if (!hasInitializedCamera()) {
        engine?.handleResize();
        engine?.resetCamera({ animate: false });
        return;
      }
      engine?.handleResize();
    },
    onGetFolderOptions: () => getFolderOptions(),
    onSwitchRootFolder: folderPath => {
      void onSwitchRootFolder(folderPath);
    },
    onSetTopicVisibility: (folderName, isVisible) => {
      void onUpdateTopicVisibility(folderName, isVisible);
    },
    onExpandTopic: topicId => {
      if (!collapsedTopics.delete(topicId)) return;
      onSyncCollapseFlags();
      onRebuildGraph();
    },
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
        engine?.focusBounds(bounds, {
          maxScale: CAMERA_CONFIG.defaultFocusScale,
        });
      });
    },
    onOpenLink: (linkTarget, sourcePath, newLeaf) => {
      console.debug('[preview] openLinkText', { linkTarget, sourcePath, newLeaf });
      showPreviewToast(`Open in Obsidian: ${linkTarget}`);
    },
    loadPreview: options => fetchNotePreview(options),
    renderMarkdown: async ({ markdown, containerEl }) => {
      renderPreviewMarkdown({ markdown, containerEl });
    },
  };
}

function showPreviewToast(message: string): void {
  let toastEl = document.getElementById('cr-preview-toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'cr-preview-toast';
    toastEl.className = 'cr-preview-toast';
    document.body.appendChild(toastEl);
  }

  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  window.clearTimeout(Number(toastEl.dataset.timerId || '0'));
  const timerId = window.setTimeout(() => {
    toastEl?.classList.remove('is-visible');
  }, 2400);
  toastEl.dataset.timerId = String(timerId);
}

export { createPreviewActions };
export type { CreatePreviewActionsOptions };
