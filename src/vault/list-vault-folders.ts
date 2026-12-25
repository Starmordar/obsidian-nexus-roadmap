import { TFile, TFolder } from 'obsidian';
import type { App } from 'obsidian';

import type { VaultFolderOption } from '../model/roadmap-types.ts';
import {
  getGraphDisplayName,
  isDefaultHiddenFolder,
  normalizeBasePathKey,
} from '../model/topic-visibility.ts';

import { joinVaultPath } from './vault-paths.ts';

interface ListVaultFolderOptionsArgs {
  app: App;
  roadmapFilename: string;
  sideQuestsFolder: string;
  activeBasePath: string;
}

/**
 * Lists only vault folders matching the expected skill-tree structure:
 * folders containing at least one child domain folder with `<roadmapFilename>`
 * (or a configured Side Quests folder), plus the currently active root folder.
 */
function listVaultFolderOptions({
  app,
  roadmapFilename,
  sideQuestsFolder,
  activeBasePath,
}: ListVaultFolderOptionsArgs): VaultFolderOption[] {
  const activeKey = normalizeBasePathKey(activeBasePath);
  const sideQuestsKey = sideQuestsFolder.trim().toLowerCase();
  const filename = roadmapFilename.trim() || '- Roadmap.md';

  const options: VaultFolderOption[] = [];
  const seenPaths = new Set<string>();

  for (const file of app.vault.getAllLoadedFiles()) {
    if (!(file instanceof TFolder) || file.isRoot()) continue;

    const path = normalizeBasePathKey(file.path);
    if (!path || seenPaths.has(path)) continue;
    if (path !== activeKey && hasDotPathSegment(path)) continue;

    const inspection = inspectFolderStructure({
      app,
      folder: file,
      roadmapFilename: filename,
      sideQuestsKey,
    });
    const isActive = activeKey.length > 0 && path === activeKey;
    const hasExpectedStructure = inspection.roadmapCount > 0 || inspection.hasSideQuests;

    if (!isActive && !hasExpectedStructure) continue;

    seenPaths.add(path);
    options.push({
      path,
      name: getGraphDisplayName(path),
      roadmapCount: inspection.roadmapCount,
      subfolderCount: inspection.subfolderCount,
    });
  }

  // Ensure a configured non-empty base path remains visible even if not yet created in the vault
  if (activeKey && !seenPaths.has(activeKey)) {
    options.push({
      path: activeKey,
      name: getGraphDisplayName(activeKey),
      roadmapCount: 0,
      subfolderCount: 0,
    });
  }

  return options.toSorted(compareFolderOptions);
}

function inspectFolderStructure({
  app,
  folder,
  roadmapFilename,
  sideQuestsKey,
}: {
  app: App;
  folder: TFolder;
  roadmapFilename: string;
  sideQuestsKey: string;
}): { roadmapCount: number; subfolderCount: number; hasSideQuests: boolean } {
  let roadmapCount = 0;
  let subfolderCount = 0;
  let hasSideQuests = false;
  const folderBasePath = folder.isRoot() ? '' : folder.path;

  for (const child of folder.children) {
    if (!(child instanceof TFolder)) continue;

    if (sideQuestsKey && child.name.toLowerCase() === sideQuestsKey) {
      hasSideQuests = child.children.length > 0;
      continue;
    }

    if (isDefaultHiddenFolder(child.name)) continue;

    subfolderCount++;
    const roadmapPath = joinVaultPath(folderBasePath, child.name, roadmapFilename);
    if (app.vault.getAbstractFileByPath(roadmapPath) instanceof TFile) {
      roadmapCount++;
    }
  }

  return { roadmapCount, subfolderCount, hasSideQuests };
}

function hasDotPathSegment(path: string): boolean {
  if (!path) return false;

  return path.split('/').some(segment => segment.startsWith('.'));
}

function compareFolderOptions(a: VaultFolderOption, b: VaultFolderOption): number {
  if (a.path === '' && b.path !== '') return -1;
  if (b.path === '' && a.path !== '') return 1;

  const byName = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  if (byName !== 0) return byName;

  return a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: 'base' });
}

export { listVaultFolderOptions };
export type { ListVaultFolderOptionsArgs };
