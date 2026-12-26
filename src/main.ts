import { Plugin, addIcon } from 'obsidian';
import type { WorkspaceLeaf } from 'obsidian';

import './styles/fonts.css';
import './styles/base.css';
import './styles/tailwind.css';

import {
  DEFAULT_SETTINGS,
  SKILL_TREE_VIEW_TYPE,
} from './config/plugin-config.ts';
import { RIBBON_ICON_ID, RIBBON_ICON_SVG } from './config/topic-icons.ts';
import type { RoadmapPluginHost, RoadmapPluginSettings } from './model/roadmap-types.ts';
import { normalizeFolderVisibility } from './model/topic-visibility.ts';
import { RoadmapSettingTab } from './settings/roadmap-setting-tab.ts';
import { getThemeById } from './theme/theme-registry.ts';
import { SkillTreeView } from './view/skill-tree-view.ts';

class NexusRoadmapPlugin extends Plugin implements RoadmapPluginHost {
  settings: RoadmapPluginSettings = {
    ...DEFAULT_SETTINGS,
    folderVisibility: {},
  };

  async onload(): Promise<void> {
    await this.loadSettings();

    // Register Swordfish II icon for the Obsidian sidebar ribbon & tab header
    addIcon(RIBBON_ICON_ID, RIBBON_ICON_SVG);

    this.registerView(
      SKILL_TREE_VIEW_TYPE,
      (leaf: WorkspaceLeaf) => new SkillTreeView(leaf, this),
    );

    this.addRibbonIcon(RIBBON_ICON_ID, 'Open Nexus Roadmap', () => {
      void this.activateView();
    });

    this.addCommand({
      id: 'open-nexus-roadmap',
      name: 'Open roadmap',
      callback: () => {
        void this.activateView();
      },
    });

    this.addSettingTab(new RoadmapSettingTab(this.app, this));
  }

  onunload(): void {
    // Workspace leaves are cleaned up by Obsidian automatically
  }

  async activateView(): Promise<void> {
    const { workspace } = this.app;
    const leaves = workspace.getLeavesOfType(SKILL_TREE_VIEW_TYPE);
    let leaf: WorkspaceLeaf | null = leaves[0] ?? null;

    if (!leaf) {
      leaf = workspace.getLeaf('tab');
      await leaf.setViewState({
        type: SKILL_TREE_VIEW_TYPE,
        active: true,
      });
    }

    workspace.revealLeaf(leaf);
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<RoadmapPluginSettings> | null;
    this.settings = {
      ...DEFAULT_SETTINGS,
      roadmapBasePath: saved?.roadmapBasePath ?? DEFAULT_SETTINGS.roadmapBasePath,
      roadmapFilename: saved?.roadmapFilename ?? DEFAULT_SETTINGS.roadmapFilename,
      sideQuestsFolder: saved?.sideQuestsFolder ?? DEFAULT_SETTINGS.sideQuestsFolder,
      scrollZoomStep: saved?.scrollZoomStep ?? DEFAULT_SETTINGS.scrollZoomStep,
      autoCollapseLeftSidebar:
        saved?.autoCollapseLeftSidebar ?? DEFAULT_SETTINGS.autoCollapseLeftSidebar,
      autoCollapseRightSidebar:
        saved?.autoCollapseRightSidebar ?? DEFAULT_SETTINGS.autoCollapseRightSidebar,
      drawerWidth:
        typeof saved?.drawerWidth === 'number' && Number.isFinite(saved.drawerWidth)
          ? saved.drawerWidth
          : DEFAULT_SETTINGS.drawerWidth,
      themeId: getThemeById(saved?.themeId).id,
      folderVisibility: normalizeFolderVisibility(saved?.folderVisibility),
    };
  }

  async saveSettings({ refresh = true }: { refresh?: boolean } = {}): Promise<void> {
    await this.saveData(this.settings);
    if (refresh) this.refreshOpenViews();
  }

  refreshOpenViews(): void {
    const leaves = this.app.workspace.getLeavesOfType(SKILL_TREE_VIEW_TYPE);
    for (const leaf of leaves) {
      if (leaf.view instanceof SkillTreeView) {
        leaf.view.scheduleRefresh();
      }
    }
  }
}

// Obsidian requires the plugin entry module to export the Plugin subclass as default
export default NexusRoadmapPlugin;
