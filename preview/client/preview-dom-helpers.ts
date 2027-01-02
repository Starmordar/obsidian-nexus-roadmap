import { fetchPreviewConfig } from './preview-api.ts';
import type { PreviewConfigResponse } from './preview-api.ts';

async function loadPreviewConfigSafe(): Promise<PreviewConfigResponse> {
  try {
    return await fetchPreviewConfig();
  } catch (err) {
    return {
      vaultRootDir: null,
      defaultBasePath: '',
      folders: [],
      vaultError: err instanceof Error ? err.message : String(err),
    };
  }
}

function buildPreviewShell(rootEl: HTMLElement): {
  toolbarHost: HTMLElement;
  appHost: HTMLElement;
} {
  rootEl.replaceChildren();
  rootEl.classList.add('cr-preview-shell');

  const toolbarHost = document.createElement('div');
  toolbarHost.className = 'cr-lab-bar-host';

  const appHost = document.createElement('div');
  appHost.className = 'cr-preview-app-host';

  rootEl.append(toolbarHost, appHost);
  return { toolbarHost, appHost };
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

export {
  buildPreviewShell,
  connectLiveReload,
  loadPreviewConfigSafe,
  showPreviewToast,
  showVaultErrorBanner,
};
