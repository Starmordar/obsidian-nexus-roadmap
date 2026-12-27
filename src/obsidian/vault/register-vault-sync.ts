import type { App, Component } from 'obsidian';

import type { RoadmapPluginSettings } from '../../model/roadmap-types.ts';
import { isPathRelevantToRoadmap } from '../../vault/vault-source.ts';

interface RegisterVaultSyncOptions {
  app: App;
  getSettings: () => RoadmapPluginSettings;
  onRelevantChange: () => void;
}

function registerVaultSyncEvents(
  component: Component,
  { app, getSettings, onRelevantChange }: RegisterVaultSyncOptions,
): void {
  function handlePathChange(path: string) {
    if (isPathRelevantToRoadmap(path, getSettings())) {
      onRelevantChange();
    }
  }

  component.registerEvent(app.vault.on('modify', file => handlePathChange(file.path)));
  component.registerEvent(app.vault.on('create', file => handlePathChange(file.path)));
  component.registerEvent(app.vault.on('delete', file => handlePathChange(file.path)));
  component.registerEvent(
    app.vault.on('rename', (file, oldPath) => {
      const settings = getSettings();
      const isRelevant =
        isPathRelevantToRoadmap(file.path, settings) ||
        isPathRelevantToRoadmap(oldPath, settings);

      if (isRelevant) onRelevantChange();
    }),
  );
}

export { registerVaultSyncEvents };
export type { RegisterVaultSyncOptions };
