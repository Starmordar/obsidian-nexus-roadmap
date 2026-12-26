import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type {
  InspectorTab,
  RoadmapPluginSettings,
  SelectedTarget,
  VaultRoadmapData,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';

import { createInitialUiState } from './create-initial-ui-state.ts';
import type { ActiveOverlay, SkillTreeUiState, TooltipState } from './types.ts';

/**
 * Reactive UI state backed by Svelte 5 runes: large reassigned snapshots use
 * `$state.raw` to avoid deep-proxying the roadmap tree, while mutated UI state
 * (`tooltip`, `expandedDenseItems`, primitives) uses `$state`.
 */
class ReactiveSkillTreeUiState implements SkillTreeUiState {
  data: VaultRoadmapData;
  settings: RoadmapPluginSettings;
  theme: GraphTheme;
  selectedTarget: SelectedTarget;
  highlightMode: GraphHighlightMode;
  inspectorTab: InspectorTab;
  activeNotePath: string | null;
  highlightedHeading: string | null;
  expandedDenseItems: Record<string, boolean>;
  activeOverlay: ActiveOverlay;
  isLoading: boolean;
  isDrawerOpen: boolean;
  drawerWidth: number;
  allCollapsed: boolean;
  reloadVersion: number;
  tooltip: TooltipState;

  constructor(initial: SkillTreeUiState) {
    this.data = $state.raw(initial.data);
    this.settings = $state.raw(initial.settings);
    this.theme = $state.raw(initial.theme);
    this.selectedTarget = $state.raw(initial.selectedTarget);
    this.highlightMode = $state.raw(initial.highlightMode);
    this.inspectorTab = $state(initial.inspectorTab);
    this.activeNotePath = $state(initial.activeNotePath);
    this.highlightedHeading = $state(initial.highlightedHeading);
    this.expandedDenseItems = $state(initial.expandedDenseItems);
    this.activeOverlay = $state(initial.activeOverlay);
    this.isLoading = $state(initial.isLoading);
    this.isDrawerOpen = $state(initial.isDrawerOpen);
    this.drawerWidth = $state(initial.drawerWidth);
    this.allCollapsed = $state(initial.allCollapsed);
    this.reloadVersion = $state(initial.reloadVersion);
    this.tooltip = $state(initial.tooltip);
  }
}

function createUiState(
  settings: RoadmapPluginSettings,
  theme: GraphTheme,
): SkillTreeUiState {
  return new ReactiveSkillTreeUiState(createInitialUiState(settings, theme));
}

export { createUiState };
