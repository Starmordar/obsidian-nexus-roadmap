import type {
  FolderVisibilityOverrides,
  VaultFolderOption,
} from '../model/roadmap-types.ts';
import {
  getGraphDisplayName,
  isFolderVisible,
  normalizeBasePathKey,
} from '../model/topic-visibility.ts';

import { joinVaultPath } from './vault-source.ts';
import type { VaultFolderEntry, VaultSource } from './vault-source.ts';

interface ListFolderOptionsArgs {
  source: VaultSource;
  roadmapFilename: string;
  sideQuestsFolder: string;
  activeBasePath: string;
  folderVisibility?: Record<string, FolderVisibilityOverrides>;
}

/**
 * Lists vault folders matching the skill-tree structure: folders containing at
 * least one visible child domain folder with `<roadmapFilename>` (or a non-empty
 * Side Quests folder), plus the currently active root folder.
 *
 * `roadmapCount` reports the visible domain count (including stub domains) so
 * the Folder Picker count matches Core Overview's top-level domain count.
 */
function listFolderOptions({
  source,
  roadmapFilename,
  sideQuestsFolder,
  activeBasePath,
  folderVisibility,
}: ListFolderOptionsArgs): VaultFolderOption[] {
  const activeKey = normalizeBasePathKey(activeBasePath);
  const sideQuestsKey = sideQuestsFolder.trim().toLowerCase();
  const filename = roadmapFilename.trim() || '- Roadmap.md';

  const options: VaultFolderOption[] = [];
  const seenPaths = new Set<string>();

  for (const folder of source.listAllFolders()) {
    if (folder.isRoot) continue;

    const folderPath = normalizeBasePathKey(folder.path);
    if (!folderPath || seenPaths.has(folderPath)) continue;
    if (folderPath !== activeKey && hasDotPathSegment(folderPath)) continue;

    const inspection = inspectFolderStructure({
      source,
      folder,
      roadmapFilename: filename,
      sideQuestsKey,
      overrides: folderVisibility?.[folderPath],
    });
    const isActive = activeKey.length > 0 && folderPath === activeKey;
    const hasExpectedStructure = inspection.mappedRoadmapCount > 0 || inspection.hasSideQuests;

    if (!isActive && !hasExpectedStructure) continue;

    seenPaths.add(folderPath);
    options.push({
      path: folderPath,
      name: getGraphDisplayName(folderPath),
      roadmapCount: inspection.visibleDomainCount,
      subfolderCount: inspection.visibleDomainCount,
    });
  }

  // Keep a configured non-empty base path visible even if not yet created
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
  source,
  folder,
  roadmapFilename,
  sideQuestsKey,
  overrides,
}: {
  source: VaultSource;
  folder: VaultFolderEntry;
  roadmapFilename: string;
  sideQuestsKey: string;
  overrides?: FolderVisibilityOverrides;
}): { mappedRoadmapCount: number; visibleDomainCount: number; hasSideQuests: boolean } {
  let mappedRoadmapCount = 0;
  let visibleDomainCount = 0;
  let hasSideQuests = false;
  const folderBasePath = folder.isRoot ? '' : folder.path;

  for (const child of source.listChildFolders(folder.path)) {
    if (sideQuestsKey && child.name.toLowerCase() === sideQuestsKey) {
      const childSubfolders = source.listChildFolders(child.path);
      const childFiles = source.listChildFiles(child.path);
      hasSideQuests = childSubfolders.length > 0 || childFiles.length > 0;
      continue;
    }

    if (!isFolderVisible({ folderName: child.name, overrides })) continue;

    visibleDomainCount++;
    const roadmapPath = joinVaultPath(folderBasePath, child.name, roadmapFilename);
    if (source.getFile(roadmapPath)) {
      mappedRoadmapCount++;
    }
  }

  return { mappedRoadmapCount, visibleDomainCount, hasSideQuests };
}

function hasDotPathSegment(folderPath: string): boolean {
  if (!folderPath) return false;

  return folderPath.split('/').some(segment => segment.startsWith('.'));
}

function compareFolderOptions(a: VaultFolderOption, b: VaultFolderOption): number {
  if (a.path === '' && b.path !== '') return -1;
  if (b.path === '' && a.path !== '') return 1;

  const byName = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  if (byName !== 0) return byName;

  return a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: 'base' });
}

export { listFolderOptions };
export type { ListFolderOptionsArgs };
