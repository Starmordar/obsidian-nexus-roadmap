import type { RoadmapPluginSettings } from '../model/roadmap-types.ts';
import { DEFAULT_THEME_ID } from '../theme/theme-registry.ts';

import { DRAWER_RESIZE_CONFIG } from './layout-config.ts';

const SKILL_TREE_VIEW_TYPE = 'nexus-roadmap-view';

const DEFAULT_SETTINGS: RoadmapPluginSettings = {
  roadmapBasePath: '',
  roadmapFilename: '- Roadmap.md',
  sideQuestsFolder: '- Side Quests',
  scrollZoomStep: 6,
  autoCollapseLeftSidebar: true,
  autoCollapseRightSidebar: true,
  drawerWidth: DRAWER_RESIZE_CONFIG.defaultWidth,
  themeId: DEFAULT_THEME_ID,
  folderVisibility: {},
};

export { DEFAULT_SETTINGS, SKILL_TREE_VIEW_TYPE };
