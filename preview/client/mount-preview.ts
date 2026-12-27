import '../../src/styles/fonts.css';
import '../../src/styles/base.css';
import '../../src/styles/tailwind.css';

import { DEFAULT_SETTINGS } from '../../src/config/plugin-config.ts';
import type { RoadmapPluginSettings, VaultFolderOption } from '../../src/model/roadmap-types.ts';
import { createSkillTreeRuntime } from '../../src/runtime/create-skill-tree-runtime.ts';

import { fetchNotePreview, fetchPreviewConfig, fetchPreviewRoadmap } from './preview-api.ts';
import { renderPreviewMarkdown } from './render-preview-markdown.ts';

async function startPreviewApp(): Promise<void> {
  const rootEl = document.getElementById('app');
  if (!rootEl) return;

  const config = await fetchPreviewConfig();
  if (config.vaultError) {
    console.error('[preview] Vault read error:', config.vaultError);
    showVaultErrorBanner(config.vaultError);
  }

  const settings: RoadmapPluginSettings = {
    ...DEFAULT_SETTINGS,
    roadmapBasePath: config.defaultBasePath,
    folderVisibility: {},
  };
  let folderOptions: VaultFolderOption[] = config.folders;

  const runtime = createSkillTreeRuntime({
    containerEl: rootEl,
    adapter: {
      getSettings: () => settings,
      async loadRoadmap() {
        const result = await fetchPreviewRoadmap(settings);
        folderOptions = result.folders;
        return result.data;
      },
      getFolderOptions: () => folderOptions,
      loadPreview: options => fetchNotePreview(options),
      renderMarkdown: async ({ markdown, containerEl }) => {
        renderPreviewMarkdown({ markdown, containerEl });
      },
      openLink: (linkTarget, sourcePath, newLeaf) => {
        console.debug('[preview] openLinkText', { linkTarget, sourcePath, newLeaf });
        showPreviewToast(`Open in Obsidian: ${linkTarget}`);
      },
      async onSettingsChange({ refresh }) {
        if (refresh) await runtime.reload(false);
      },
    },
  });

  await runtime.mount();
  connectLiveReload();
}

function showVaultErrorBanner(message: string): void {
  const banner = document.createElement('div');
  banner.textContent = message;
  banner.style.cssText = [
    'position:fixed',
    'left:16px',
    'right:16px',
    'bottom:16px',
    'z-index:10000',
    'padding:10px 14px',
    'background:rgba(26,27,38,0.98)',
    'border:1px solid #f7768e',
    'color:#f7768e',
    'font-family:"JetBrains Mono",ui-monospace,monospace',
    'font-size:12px',
    'line-height:1.45',
  ].join(';');
  document.body.appendChild(banner);
}

function showPreviewToast(message: string): void {
  let toastEl = document.getElementById('cr-preview-toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'cr-preview-toast';
    toastEl.className = 'cr-preview-toast';
    document.body.appendChild(toastEl);
  }

  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  window.clearTimeout(Number(toastEl.dataset.timerId || '0'));
  const timerId = window.setTimeout(() => {
    toastEl?.classList.remove('is-visible');
  }, 2400);
  toastEl.dataset.timerId = String(timerId);
}

function connectLiveReload(): void {
  const source = new EventSource('/api/events');
  source.addEventListener('reload', () => {
    window.location.reload();
  });
}

void startPreviewApp();

export { startPreviewApp };
