import type { FolderVisibilityOverrides } from './roadmap-types.ts';

interface IsFolderVisibleOptions {
  folderName: string;
  overrides?: FolderVisibilityOverrides;
}

interface SetFolderVisibilityOptions {
  overrides?: FolderVisibilityOverrides;
  folderName: string;
  isVisible: boolean;
}

/**
 * Folders starting with "." or "-" (e.g. ".agents", "- Overview") are hidden by
 * default and must be explicitly enabled by the user.
 */
function isDefaultHiddenFolder(folderName: string): boolean {
  const trimmed = folderName.trim();

  return trimmed.startsWith('.') || trimmed.startsWith('-');
}

function normalizeBasePathKey(basePath: string): string {
  const cleaned = basePath.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');

  return cleaned === '.' ? '' : cleaned;
}

function getGraphDisplayName(basePath: string): string {
  const normalized = normalizeBasePathKey(basePath);
  if (!normalized) return 'Vault Root';

  const segments = normalized.split('/').filter(Boolean);

  return segments[segments.length - 1] ?? 'Vault Root';
}

function isFolderVisible({ folderName, overrides }: IsFolderVisibleOptions): boolean {
  const hiddenSet = new Set(overrides?.hidden ?? []);
  const shownSet = new Set(overrides?.shown ?? []);

  if (isDefaultHiddenFolder(folderName)) {
    return shownSet.has(folderName);
  }

  return !hiddenSet.has(folderName);
}

/**
 * Returns a minimal immutable visibility override entry: only stores deviations from
 * the folder's default rule so persisted settings stay compact across devices.
 */
function setFolderVisibility({
  overrides,
  folderName,
  isVisible,
}: SetFolderVisibilityOptions): FolderVisibilityOverrides {
  const hiddenSet = new Set(overrides?.hidden ?? []);
  const shownSet = new Set(overrides?.shown ?? []);
  const isDefaultHidden = isDefaultHiddenFolder(folderName);

  hiddenSet.delete(folderName);
  shownSet.delete(folderName);

  if (isDefaultHidden && isVisible) {
    shownSet.add(folderName);
  } else if (!isDefaultHidden && !isVisible) {
    hiddenSet.add(folderName);
  }

  return {
    hidden: [...hiddenSet].toSorted((a, b) => a.localeCompare(b)),
    shown: [...shownSet].toSorted((a, b) => a.localeCompare(b)),
  };
}

function normalizeFolderVisibility(
  raw: unknown,
): Record<string, FolderVisibilityOverrides> {
  if (!raw || typeof raw !== 'object') return {};

  const result: Record<string, FolderVisibilityOverrides> = {};
  for (const [rawKey, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;

    const entry = value as { hidden?: unknown; shown?: unknown };
    const hidden = Array.isArray(entry.hidden)
      ? [...new Set(entry.hidden.filter((item): item is string => typeof item === 'string'))]
          .toSorted((a, b) => a.localeCompare(b))
      : [];
    const shown = Array.isArray(entry.shown)
      ? [...new Set(entry.shown.filter((item): item is string => typeof item === 'string'))]
          .toSorted((a, b) => a.localeCompare(b))
      : [];

    if (hidden.length > 0 || shown.length > 0) {
      result[normalizeBasePathKey(rawKey)] = { hidden, shown };
    }
  }

  return result;
}

export {
  getGraphDisplayName,
  isDefaultHiddenFolder,
  isFolderVisible,
  normalizeBasePathKey,
  normalizeFolderVisibility,
  setFolderVisibility,
};
export type { IsFolderVisibleOptions, SetFolderVisibilityOptions };
