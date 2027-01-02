import { reconcileSelectedTarget } from '../model/find-roadmap-target.ts';
import { reconcileHighlightMode } from '../model/resolve-graph-highlight.ts';
import type { RoadmapPluginSettings, VaultRoadmapData } from '../model/roadmap-types.ts';
import { getThemeById } from '../theme/theme-registry.ts';
import type { SkillTreeUiState } from '../ui/state/types.ts';

import { syncCollapseAllFlag, syncThemeClass } from './graph-interaction-helpers.ts';

interface ApplyRoadmapSnapshotOptions {
  containerEl: HTMLElement;
  uiState: SkillTreeUiState;
  settings: RoadmapPluginSettings;
  rawData: VaultRoadmapData;
  collapsedTopics: Set<string>;
}

function applyRoadmapSnapshot({
  containerEl,
  uiState,
  settings,
  rawData,
  collapsedTopics,
}: ApplyRoadmapSnapshotOptions): void {
  const theme = getThemeById(settings.themeId);
  syncThemeClass(containerEl, theme);
  Object.assign(uiState, { theme, settings: { ...settings }, drawerWidth: settings.drawerWidth });

  const data: VaultRoadmapData = { ...rawData, hiddenTopics: rawData.hiddenTopics ?? [] };
  uiState.data = data;
  uiState.isLoading = false;
  uiState.selectedTarget = reconcileSelectedTarget(data, uiState.selectedTarget);
  uiState.highlightMode = reconcileHighlightMode(data, uiState.highlightMode);
  uiState.reloadVersion++;

  syncCollapseAllFlag(uiState, collapsedTopics);
}

export { applyRoadmapSnapshot };
export type { ApplyRoadmapSnapshotOptions };
