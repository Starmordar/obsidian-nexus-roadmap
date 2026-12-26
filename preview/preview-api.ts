import type {
  RoadmapPluginSettings,
  VaultFolderOption,
  VaultRoadmapData,
} from '../src/model/roadmap-types.ts';
import type { PreviewLoadResult } from '../src/ui/state/types.ts';

interface PreviewConfigResponse {
  vaultRootDir: string | null;
  defaultBasePath: string;
  folders: VaultFolderOption[];
  vaultError?: string | null;
}

async function fetchPreviewConfig(): Promise<PreviewConfigResponse> {
  const response = await fetch('/api/config');
  if (!response.ok) {
    throw new Error(`Failed to fetch preview config (${response.status})`);
  }

  return (await response.json()) as PreviewConfigResponse;
}

async function fetchPreviewRoadmap(
  settings: RoadmapPluginSettings,
): Promise<{ data: VaultRoadmapData; folders: VaultFolderOption[] }> {
  const response = await fetch('/api/roadmap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ settings }),
  });
  if (!response.ok) {
    throw new Error(`Failed to load roadmap data (${response.status})`);
  }

  return (await response.json()) as {
    data: VaultRoadmapData;
    folders: VaultFolderOption[];
  };
}

async function fetchNotePreview({
  notePath,
  sourcePath,
  resolvedPath,
}: {
  notePath: string;
  sourcePath: string;
  resolvedPath?: string;
}): Promise<PreviewLoadResult> {
  const params = new URLSearchParams({
    notePath,
    sourcePath,
  });
  if (resolvedPath) params.set('resolvedPath', resolvedPath);

  const response = await fetch(`/api/preview?${params.toString()}`);
  if (!response.ok) {
    return { file: null, markdown: '' };
  }

  return (await response.json()) as PreviewLoadResult;
}

export { fetchNotePreview, fetchPreviewConfig, fetchPreviewRoadmap };
export type { PreviewConfigResponse };
