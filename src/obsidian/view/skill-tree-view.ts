import { Component, ItemView, MarkdownRenderer, Platform } from 'obsidian';
import type { WorkspaceLeaf } from 'obsidian';

import { VAULT_REFRESH_DEBOUNCE_MS } from '../../config/layout-config.ts';
import { SKILL_TREE_VIEW_TYPE } from '../../config/plugin-config.ts';
import { RIBBON_ICON_ID } from '../../config/topic-icons.ts';
import type { RoadmapPluginHost } from '../../model/roadmap-types.ts';
import { createSkillTreeRuntime } from '../../runtime/create-skill-tree-runtime.ts';
import type { SkillTreeRuntime } from '../../runtime/runtime-types.ts';
import { listFolderOptions, loadNotePreview, loadRoadmap } from '../../vault/index.ts';
import { createObsidianVaultSource } from '../vault/create-obsidian-vault-source.ts';
import { registerVaultSyncEvents } from '../vault/register-vault-sync.ts';

import { createSidebarFocusController } from './create-sidebar-focus-controller.ts';
import type { SidebarFocusController } from './create-sidebar-focus-controller.ts';

class SkillTreeView extends ItemView {
  private plugin: RoadmapPluginHost;
  private runtime: SkillTreeRuntime | null = null;
  private sidebarFocusController: SidebarFocusController | null = null;
  private refreshTimer: number | null = null;
  private previewComponent: Component | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: RoadmapPluginHost) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return SKILL_TREE_VIEW_TYPE;
  }

  getDisplayText(): string {
    return 'Nexus Roadmap';
  }

  getIcon(): string {
    return RIBBON_ICON_ID;
  }

  async onOpen(): Promise<void> {
    const vaultSource = createObsidianVaultSource(this.app);

    this.runtime = createSkillTreeRuntime({
      containerEl: this.contentEl,
      adapter: {
        isMac: Platform.isMacOS,
        getSettings: () => this.plugin.settings,
        loadRoadmap: () => loadRoadmap(vaultSource, this.plugin.settings),
        getFolderOptions: () =>
          listFolderOptions({
            source: vaultSource,
            roadmapFilename: this.plugin.settings.roadmapFilename,
            sideQuestsFolder: this.plugin.settings.sideQuestsFolder,
            activeBasePath: this.plugin.settings.roadmapBasePath,
            folderVisibility: this.plugin.settings.folderVisibility,
          }),
        loadPreview: options => loadNotePreview({ source: vaultSource, ...options }),
        renderMarkdown: async ({ markdown, containerEl, sourcePath }) => {
          const component = this.resetPreviewComponent();
          await MarkdownRenderer.render(this.app, markdown, containerEl, sourcePath, component);
        },
        openLink: (linkTarget, sourcePath, newLeaf) => {
          void this.app.workspace.openLinkText(linkTarget, sourcePath, newLeaf);
        },
        onSettingsChange: options => this.plugin.saveSettings(options),
        onDisposePreview: () => this.disposePreviewComponent(),
      },
    });

    this.sidebarFocusController = createSidebarFocusController({
      app: this.app,
      leaf: this.leaf,
      shouldCollapseLeft: () => this.plugin.settings.autoCollapseLeftSidebar,
      shouldCollapseRight: () => this.plugin.settings.autoCollapseRightSidebar,
    });

    registerVaultSyncEvents(this, {
      app: this.app,
      getSettings: () => this.plugin.settings,
      onRelevantChange: () => this.scheduleRefresh(),
    });

    await this.runtime.mount();
  }

  async onClose(): Promise<void> {
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }

    this.sidebarFocusController?.dispose();
    this.sidebarFocusController = null;

    await this.runtime?.destroy();
    this.runtime = null;
    this.disposePreviewComponent();
    this.contentEl.empty();
  }

  public scheduleRefresh(): void {
    this.sidebarFocusController?.sync();

    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
    }

    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      void this.runtime?.reload(false);
    }, VAULT_REFRESH_DEBOUNCE_MS);
  }

  private resetPreviewComponent(): Component {
    this.disposePreviewComponent();
    const next = new Component();
    this.addChild(next);
    this.previewComponent = next;

    return next;
  }

  private disposePreviewComponent(): void {
    if (!this.previewComponent) return;
    this.removeChild(this.previewComponent);
    this.previewComponent = null;
  }
}

export { SkillTreeView };
