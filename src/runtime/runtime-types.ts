import type {
  RoadmapPluginSettings,
  VaultFolderOption,
  VaultRoadmapData,
} from '../model/roadmap-types.ts';
import type { SkillTreeHostActions } from '../ui/state/types.ts';

/**
 * Host seam for mounting the SkillTree graph + Svelte UI runtime.
 * Satisfied by the Obsidian ItemView adapter and the standalone Preview client adapter.
 */
interface SkillTreeRuntimeAdapter {
  isMac?: boolean;
  getSettings: () => RoadmapPluginSettings;
  loadRoadmap: () => Promise<VaultRoadmapData>;
  getFolderOptions: () => VaultFolderOption[];
  loadPreview: SkillTreeHostActions['loadPreview'];
  renderMarkdown: SkillTreeHostActions['renderMarkdown'];
  openLink: SkillTreeHostActions['onOpenLink'];
  onSettingsChange: (options: { refresh: boolean }) => Promise<void> | void;
  onDisposePreview?: () => void;
}

interface CreateSkillTreeRuntimeOptions {
  containerEl: HTMLElement;
  adapter: SkillTreeRuntimeAdapter;
}

interface SkillTreeRuntime {
  mount: () => Promise<void>;
  reload: (isInitial?: boolean) => Promise<void>;
  destroy: () => Promise<void>;
}

export type {
  CreateSkillTreeRuntimeOptions,
  SkillTreeRuntime,
  SkillTreeRuntimeAdapter,
};
