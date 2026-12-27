import { PluginSettingTab, Setting } from 'obsidian';
import type { App, Plugin } from 'obsidian';

import { DEFAULT_SETTINGS } from '../../config/plugin-config.ts';
import type { RoadmapPluginHost } from '../../model/roadmap-types.ts';
import { getGraphDisplayName, normalizeBasePathKey } from '../../model/topic-visibility.ts';

import { renderGeneralSettings } from './render-setting-sections.ts';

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

    renderGeneralSettings({
      containerEl,
      plugin: this.plugin,
      onRedisplay: () => this.display(),
    });
    this.renderVisibilitySection(containerEl);
    this.renderResetControl(containerEl);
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
      .setDesc(
        'Restore default root folder, filenames, zoom step, and clear all visibility overrides.',
      )
      .addButton(btn =>
        btn
          .setButtonText('Reset defaults')
          .setClass('mod-warning')
          .onClick(async () => {
            this.plugin.settings = { ...DEFAULT_SETTINGS, folderVisibility: {} };
            await this.plugin.saveSettings();
            this.display();
          }),
      );
  }
}

export { RoadmapSettingTab };
