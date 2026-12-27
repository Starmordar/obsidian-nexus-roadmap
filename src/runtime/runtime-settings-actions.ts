import { NONE_HIGHLIGHT_MODE } from '../model/resolve-graph-highlight.ts';
import type { SelectedTarget } from '../model/roadmap-types.ts';
import { normalizeBasePathKey, setFolderVisibility } from '../model/topic-visibility.ts';
import type { SkillTreeUiState } from '../ui/state/types.ts';

import { computeTooltipPosition, resetInspectorSelection } from './graph-interaction-helpers.ts';
import type { SkillTreeRuntimeAdapter } from './runtime-types.ts';

async function applyRootFolderSwitch({
  adapter,
  uiState,
  collapsedTopics,
  folderPath,
  onResetCameraFlag,
}: {
  adapter: SkillTreeRuntimeAdapter;
  uiState: SkillTreeUiState;
  collapsedTopics: Set<string>;
  folderPath: string;
  onResetCameraFlag: () => void;
}): Promise<void> {
  const settings = adapter.getSettings();
  const nextPath = normalizeBasePathKey(folderPath);
  settings.roadmapBasePath = nextPath;
  collapsedTopics.clear();
  onResetCameraFlag();

  uiState.activeOverlay = 'none';
  uiState.highlightMode = NONE_HIGHLIGHT_MODE;
  uiState.selectedTarget = { type: 'center', id: 'center-2026' };
  uiState.isLoading = nextPath.length > 0;
  uiState.isDrawerOpen = nextPath.length > 0;
  uiState.settings = { ...settings };
  resetInspectorSelection(uiState, adapter.onDisposePreview);

  await adapter.onSettingsChange({ refresh: true });
}

async function applyTopicVisibilityUpdate({
  adapter,
  folderName,
  isVisible,
}: {
  adapter: SkillTreeRuntimeAdapter;
  folderName: string;
  isVisible: boolean;
}): Promise<void> {
  const settings = adapter.getSettings();
  const baseKey = normalizeBasePathKey(settings.roadmapBasePath);
  const next = setFolderVisibility({
    overrides: settings.folderVisibility[baseKey],
    folderName,
    isVisible,
  });

  if (next.hidden.length === 0 && next.shown.length === 0) {
    delete settings.folderVisibility[baseKey];
  } else {
    settings.folderVisibility[baseKey] = next;
  }

  await adapter.onSettingsChange({ refresh: true });
}

function createTooltipHandlers({
  getUiState,
  getCanvasWrapper,
}: {
  getUiState: () => SkillTreeUiState | null;
  getCanvasWrapper: () => HTMLElement | null;
}) {
  return {
    onHoverNode(type: SelectedTarget['type'], id: string, event: MouseEvent) {
      const uiState = getUiState();
      if (!uiState) return;
      const pos = computeTooltipPosition(getCanvasWrapper(), event);
      uiState.tooltip = { visible: true, type, id, x: pos.x, y: pos.y };
    },
    onMoveTooltip(event: MouseEvent) {
      const uiState = getUiState();
      if (!uiState || !uiState.tooltip.visible) return;
      const pos = computeTooltipPosition(getCanvasWrapper(), event);
      uiState.tooltip.x = pos.x;
      uiState.tooltip.y = pos.y;
    },
    onLeaveNode() {
      const uiState = getUiState();
      if (uiState && uiState.tooltip.visible) uiState.tooltip.visible = false;
    },
  };
}

export { applyRootFolderSwitch, applyTopicVisibilityUpdate, createTooltipHandlers };
