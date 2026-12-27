import { Setting } from 'obsidian';

import type { RoadmapPluginHost } from '../../model/roadmap-types.ts';
import { normalizeBasePathKey } from '../../model/topic-visibility.ts';
import { getAvailableThemes, getThemeById } from '../../theme/theme-registry.ts';

interface RenderSettingsOptions {
  containerEl: HTMLElement;
  plugin: RoadmapPluginHost;
  onRedisplay: () => void;
}

function renderGeneralSettings({ containerEl, plugin, onRedisplay }: RenderSettingsOptions): void {
  new Setting(containerEl)
    .setName('Active graph root folder')
    .setDesc(
      'Vault-relative path whose child folders form the roadmap. Leave empty to start unselected and pick a folder from the HUD.',
    )
    .addText(text =>
      text
        .setPlaceholder('e.g. Roadmaps/2026')
        .setValue(plugin.settings.roadmapBasePath)
        .onChange(async value => {
          plugin.settings.roadmapBasePath = normalizeBasePathKey(value);
          await plugin.saveSettings();
        }),
    );

  new Setting(containerEl)
    .setName('Roadmap filename')
    .setDesc('Markdown file parsed inside each topic folder (and top-level Side Quests).')
    .addText(text =>
      text
        .setPlaceholder('- Roadmap.md')
        .setValue(plugin.settings.roadmapFilename)
        .onChange(async value => {
          plugin.settings.roadmapFilename = value.trim() || '- Roadmap.md';
          await plugin.saveSettings();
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
        .setValue(plugin.settings.sideQuestsFolder)
        .onChange(async value => {
          plugin.settings.sideQuestsFolder = value.trim();
          await plugin.saveSettings();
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
        .setValue(plugin.settings.scrollZoomStep)
        .onChange(async value => {
          plugin.settings.scrollZoomStep = value;
          await plugin.saveSettings();
        }),
    );

  renderSidebarAndThemeSettings({ containerEl, plugin, onRedisplay });
}

function renderSidebarAndThemeSettings({
  containerEl,
  plugin,
  onRedisplay,
}: RenderSettingsOptions): void {
  new Setting(containerEl)
    .setName('Auto-collapse Obsidian left sidebar')
    .setDesc(
      'Automatically collapse Obsidian’s left sidebar while the Nexus Roadmap tab is active, and restore it when switching back to another note.',
    )
    .addToggle(toggle =>
      toggle.setValue(plugin.settings.autoCollapseLeftSidebar).onChange(async value => {
        plugin.settings.autoCollapseLeftSidebar = value;
        await plugin.saveSettings();
      }),
    );

  new Setting(containerEl)
    .setName('Auto-collapse Obsidian right sidebar')
    .setDesc(
      'Automatically collapse Obsidian’s right sidebar while the Nexus Roadmap tab is active, and restore it when switching back to another note.',
    )
    .addToggle(toggle =>
      toggle.setValue(plugin.settings.autoCollapseRightSidebar).onChange(async value => {
        plugin.settings.autoCollapseRightSidebar = value;
        await plugin.saveSettings();
      }),
    );

  const availableThemes = getAvailableThemes();
  if (availableThemes.length <= 1) return;

  const activeTheme = getThemeById(plugin.settings.themeId);
  new Setting(containerEl)
    .setName('Visual theme')
    .setDesc(activeTheme.description)
    .addDropdown(dropdown => {
      for (const theme of availableThemes) {
        dropdown.addOption(theme.id, theme.name);
      }
      dropdown.setValue(activeTheme.id).onChange(async value => {
        plugin.settings.themeId = getThemeById(value).id;
        await plugin.saveSettings();
        onRedisplay();
      });
    });
}

export { renderGeneralSettings };
export type { RenderSettingsOptions };
