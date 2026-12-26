import { DRAWER_RESIZE_CONFIG } from '../../config/layout-config.ts';
import { NONE_HIGHLIGHT_MODE } from '../../model/resolve-graph-highlight.ts';
import type { RoadmapPluginSettings } from '../../model/roadmap-types.ts';
import { normalizeBasePathKey } from '../../model/topic-visibility.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';

import type { SkillTreeUiState } from './types.ts';

function createInitialUiState(
  settings: RoadmapPluginSettings,
  theme: GraphTheme,
): SkillTreeUiState {
  const initialWidth = Math.max(
    DRAWER_RESIZE_CONFIG.minWidth,
    Math.round(settings.drawerWidth || DRAWER_RESIZE_CONFIG.defaultWidth),
  );
  const hasActiveRoadmap = normalizeBasePathKey(settings.roadmapBasePath).length > 0;

  return {
    data: { topics: [], hiddenTopics: [], sideQuests: [] },
    settings: { ...settings },
    theme,
    selectedTarget: { type: 'center', id: 'center-2026' },
    highlightMode: NONE_HIGHLIGHT_MODE,
    inspectorTab: 'roadmap',
    activeNotePath: null,
    highlightedHeading: null,
    expandedDenseItems: {},
    activeOverlay: 'none',
    isLoading: hasActiveRoadmap,
    isDrawerOpen: hasActiveRoadmap,
    drawerWidth: initialWidth,
    allCollapsed: false,
    reloadVersion: 0,
    tooltip: {
      visible: false,
      type: 'center',
      id: '',
      x: 0,
      y: 0,
    },
  };
}

export { createInitialUiState };
