import { mount } from 'svelte';

import '../../src/styles/fonts.css';
import '../../src/styles/base.css';
import '../../src/styles/tailwind.css';
import './layout-lab.css';

import { DEFAULT_SETTINGS } from '../../src/config/plugin-config.ts';
import type { RoadmapPluginSettings, VaultFolderOption, VaultRoadmapData } from '../../src/model/roadmap-types.ts';
import { createSkillTreeRuntime } from '../../src/runtime/create-skill-tree-runtime.ts';
import { getMockRoadmapPreset } from '../fixtures/mock-roadmaps.ts';

import LayoutLabToolbar from './LayoutLabToolbar.svelte';
import {
  REAL_FIXTURE_ID,
  buildLayoutLabTelemetry,
  createLayoutLabStore,
  readLayoutLabParams,
  writeLayoutLabParams,
} from './layout-lab-state.svelte.ts';
import { fetchNotePreview, fetchPreviewRoadmap } from './preview-api.ts';
import {
  buildPreviewShell,
  connectLiveReload,
  loadPreviewConfigSafe,
  showPreviewToast,
  showVaultErrorBanner,
} from './preview-dom-helpers.ts';
import { renderPreviewMarkdown } from './render-preview-markdown.ts';

const MOCK_BASE_PATH_FALLBACK = 'Layout Lab Fixture';

async function startPreviewApp(): Promise<void> {
  const rootEl = document.getElementById('app');
  if (!rootEl) return;

  const initialParams = readLayoutLabParams(window.location.search);
  writeLayoutLabParams(initialParams);

  const config = await loadPreviewConfigSafe();
  const hasRealVault = Boolean(config.defaultBasePath) && !config.vaultError;
  if (config.vaultError && initialParams.fixture === REAL_FIXTURE_ID) {
    console.error('[preview] Vault read error:', config.vaultError);
    showVaultErrorBanner(config.vaultError);
  }

  const realVaultBasePath = config.defaultBasePath;
  const settings: RoadmapPluginSettings = {
    ...DEFAULT_SETTINGS,
    roadmapBasePath:
      initialParams.fixture === REAL_FIXTURE_ID
        ? realVaultBasePath
        : realVaultBasePath || MOCK_BASE_PATH_FALLBACK,
    folderVisibility: {},
  };
  let folderOptions: VaultFolderOption[] = config.folders;

  const { toolbarHost, appHost } = buildPreviewShell(rootEl);
  const labStore = createLayoutLabStore(initialParams, hasRealVault);

  function syncSingleCoreVisibility(data: VaultRoadmapData): void {
    const isSingleCore =
      labStore.fixture !== REAL_FIXTURE_ID && data.topics.length === 0 && data.sideQuests.length === 0;
    appHost.classList.toggle('cr-preview-show-core', isSingleCore);
  }

  async function loadActiveRoadmap(): Promise<VaultRoadmapData> {
    if (labStore.fixture !== REAL_FIXTURE_ID) {
      const preset = getMockRoadmapPreset(labStore.fixture);
      if (preset) {
        const mockData = preset.build();
        syncSingleCoreVisibility(mockData);
        return mockData;
      }
    }

    syncSingleCoreVisibility({ topics: [], sideQuests: [] });
    if (!hasRealVault) return { topics: [], hiddenTopics: [], sideQuests: [] };

    const result = await fetchPreviewRoadmap(settings);
    folderOptions = result.folders;
    return result.data;
  }

  const runtime = createSkillTreeRuntime({
    containerEl: appHost,
    onLayoutComputed: event => { labStore.telemetry = buildLayoutLabTelemetry(event); },
    adapter: {
      getSettings: () => settings,
      loadRoadmap: loadActiveRoadmap,
      getFolderOptions: () => folderOptions,
      loadPreview: options => fetchNotePreview(options),
      renderMarkdown: async ({ markdown, containerEl }) => { renderPreviewMarkdown({ markdown, containerEl }); },
      openLink: (linkTarget, sourcePath, newLeaf) => {
        console.debug('[preview] openLinkText', { linkTarget, sourcePath, newLeaf });
        showPreviewToast(`Open in Obsidian: ${linkTarget}`);
      },
      async onSettingsChange({ refresh }) { if (refresh) await runtime.reload(false); },
    },
  });

  async function handleSelectFixture(fixture: string): Promise<void> {
    if (labStore.fixture === fixture) return;
    labStore.fixture = fixture;
    writeLayoutLabParams({ fixture });

    if (fixture === REAL_FIXTURE_ID) {
      settings.roadmapBasePath = realVaultBasePath;
      appHost.classList.remove('cr-preview-show-core');
      if (!hasRealVault) {
        if (config.vaultError) showVaultErrorBanner(config.vaultError);
        runtime.setRoadmapData({ topics: [], hiddenTopics: [], sideQuests: [] });
        return;
      }
      const result = await fetchPreviewRoadmap(settings);
      folderOptions = result.folders;
      runtime.setRoadmapData(result.data, { resetCollapse: true, fitCamera: true });
      return;
    }

    settings.roadmapBasePath = realVaultBasePath || MOCK_BASE_PATH_FALLBACK;
    const preset = getMockRoadmapPreset(fixture);
    if (!preset) return;
    const mockData = preset.build();
    syncSingleCoreVisibility(mockData);
    runtime.setRoadmapData(mockData, { resetCollapse: true, fitCamera: true });
  }

  mount(LayoutLabToolbar, {
    target: toolbarHost,
    props: { store: labStore, onSelectFixture: (fixture: string) => { void handleSelectFixture(fixture); } },
  });

  await runtime.mount();
  connectLiveReload();
}

void startPreviewApp();

export { startPreviewApp };
