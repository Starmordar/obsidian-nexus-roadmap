import { PluginSettingTab, Setting } from 'obsidian';
import type { App, Plugin } from 'obsidian';

import { DEFAULT_SETTINGS } from '../config/plugin-config.ts';
import type { RoadmapPluginHost } from '../model/roadmap-types.ts';
import { getGraphDisplayName, normalizeBasePathKey } from '../model/topic-visibility.ts';
import { getAvailableThemes, getThemeById } from '../theme/theme-registry.ts';

class RoadmapSettingTab extends PluginSettingTab {
  private plugin: Plugin & RoadmapPluginHost;

  constructor(app: App, plugin: Plugin & RoadmapPluginHost) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass('cyber-roadmap-settings');

    containerEl.createEl('p', {
      text: 'Strictly read-only mirror of your Obsidian vault folders. Domains are discovered automatically from child folders (folders starting with "." or "-" are disabled by default and can be toggled in the right panel).',
      cls: 'setting-item-description',
    });

    this.renderGeneralSettings(containerEl);
    this.renderVisibilitySection(containerEl);
    this.renderResetControl(containerEl);
  }

  private renderGeneralSettings(containerEl: HTMLElement): void {
    new Setting(containerEl)
      .setName('Active graph root folder')
      .setDesc(
        'Vault-relative path whose child folders form the roadmap. Leave empty to start unselected and pick a folder from the HUD.',
      )
      .addText(text =>
        text
          .setPlaceholder('e.g. Roadmaps/2026')
          .setValue(this.plugin.settings.roadmapBasePath)
          .onChange(async value => {
            this.plugin.settings.roadmapBasePath = normalizeBasePathKey(value);
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName('Roadmap filename')
      .setDesc('Markdown file parsed inside each topic folder (and top-level Side Quests).')
      .addText(text =>
        text
          .setPlaceholder('- Roadmap.md')
          .setValue(this.plugin.settings.roadmapFilename)
          .onChange(async value => {
            this.plugin.settings.roadmapFilename = value.trim() || '- Roadmap.md';
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName('Side Quests folder')
      .setDesc(
        'Subfolder under the active root folder for Outer Orbit quests (supports a top-level - Roadmap.md, subfolders with - Roadmap.md, freeform note folders, and _Archive/).',
      )
      .addText(text =>
        text
          .setPlaceholder('- Side Quests')
          .setValue(this.plugin.settings.sideQuestsFolder)
          .onChange(async value => {
            this.plugin.settings.sideQuestsFolder = value.trim();
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName('Scroll zoom step (%)')
      .setDesc(
        'Zoom percentage per standard wheel notch (proportional on trackpads). Lower = slower, finer control.',
      )
      .addSlider(slider =>
        slider
          .setLimits(1, 25, 1)
          .setValue(this.plugin.settings.scrollZoomStep)
          .setDynamicTooltip()
          .onChange(async value => {
            this.plugin.settings.scrollZoomStep = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName('Auto-collapse Obsidian left sidebar')
      .setDesc(
        'Automatically collapse Obsidian’s left sidebar while the Nexus Roadmap tab is active, and restore it when switching back to another note.',
      )
      .addToggle(toggle =>
        toggle
          .setValue(this.plugin.settings.autoCollapseLeftSidebar)
          .onChange(async value => {
            this.plugin.settings.autoCollapseLeftSidebar = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName('Auto-collapse Obsidian right sidebar')
      .setDesc(
        'Automatically collapse Obsidian’s right sidebar while the Nexus Roadmap tab is active, and restore it when switching back to another note.',
      )
      .addToggle(toggle =>
        toggle
          .setValue(this.plugin.settings.autoCollapseRightSidebar)
          .onChange(async value => {
            this.plugin.settings.autoCollapseRightSidebar = value;
            await this.plugin.saveSettings();
          }),
      );

    const availableThemes = getAvailableThemes();
    if (availableThemes.length > 1) {
      const activeTheme = getThemeById(this.plugin.settings.themeId);
      new Setting(containerEl)
        .setName('Visual theme')
        .setDesc(activeTheme.description)
        .addDropdown(dropdown => {
          for (const theme of availableThemes) {
            dropdown.addOption(theme.id, theme.name);
          }
          dropdown.setValue(activeTheme.id).onChange(async value => {
            this.plugin.settings.themeId = getThemeById(value).id;
            await this.plugin.saveSettings();
            this.display();
          });
        });
    }
  }

  private renderVisibilitySection(containerEl: HTMLElement): void {
    const activeKey = normalizeBasePathKey(this.plugin.settings.roadmapBasePath);
    const activeName = activeKey ? getGraphDisplayName(activeKey) : 'No roadmap selected';
    const activeOverrides = activeKey ? this.plugin.settings.folderVisibility[activeKey] : undefined;
    const hiddenCount = activeOverrides?.hidden.length ?? 0;
    const shownCount = activeOverrides?.shown.length ?? 0;

    new Setting(containerEl)
      .setName(`Domain visibility overrides (${activeName})`)
      .setDesc(
        activeKey
          ? `Stored in plugin data.json (syncs across devices with your vault plugins). Current graph: ${hiddenCount} hidden, ${shownCount} dot/dash shown.`
          : 'Select a roadmap folder to manage per-graph domain visibility overrides.',
      )
      .addButton(btn =>
        btn
          .setButtonText('Reset current graph')
          .setDisabled(!activeKey || (hiddenCount === 0 && shownCount === 0))
          .onClick(async () => {
            if (!activeKey) return;
            delete this.plugin.settings.folderVisibility[activeKey];
            await this.plugin.saveSettings();
            this.display();
          }),
      );
  }

  private renderResetControl(containerEl: HTMLElement): void {
    new Setting(containerEl)
      .setName('Reset to defaults')
      .setDesc('Restore default root folder, filenames, zoom step, and clear all visibility overrides.')
      .addButton(btn =>
        btn
          .setButtonText('Reset defaults')
          .setWarning()
          .onClick(async () => {
            this.plugin.settings = {
              ...DEFAULT_SETTINGS,
              folderVisibility: {},
            };
            await this.plugin.saveSettings();
            this.display();
          }),
      );
  }
}

export { RoadmapSettingTab };
