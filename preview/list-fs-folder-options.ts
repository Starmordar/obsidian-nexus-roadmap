import type { VaultFolderOption } from '../src/model/roadmap-types.ts';
import {
  getGraphDisplayName,
  isDefaultHiddenFolder,
  normalizeBasePathKey,
} from '../src/model/topic-visibility.ts';

import { buildFsVaultIndex, joinVirtualPath } from './fs-vault-index.ts';
import type { FsFolderEntry, FsVaultIndex } from './fs-vault-index.ts';

interface ListFsFolderOptionsArgs {
  vaultRootDir: string;
  roadmapFilename: string;
  sideQuestsFolder: string;
  activeBasePath: string;
}

async function listFsFolderOptions({
  vaultRootDir,
  roadmapFilename,
  sideQuestsFolder,
  activeBasePath,
}: ListFsFolderOptionsArgs): Promise<VaultFolderOption[]> {
  const index = await buildFsVaultIndex(vaultRootDir);
  const activeKey = normalizeBasePathKey(activeBasePath);
  const sideQuestsKey = sideQuestsFolder.trim().toLowerCase();
  const filename = roadmapFilename.trim() || '- Roadmap.md';

  const options: VaultFolderOption[] = [];
  const seenPaths = new Set<string>();

  for (const folder of index.folders.values()) {
    const folderPath = normalizeBasePathKey(folder.virtualPath);
    if (!folderPath || seenPaths.has(folderPath)) continue;
    if (folderPath !== activeKey && hasDotPathSegment(folderPath)) continue;

    const inspection = inspectFolderStructure({
      index,
      folder,
      roadmapFilename: filename,
      sideQuestsKey,
    });
    const isActive = activeKey.length > 0 && folderPath === activeKey;
    const hasExpectedStructure = inspection.roadmapCount > 0 || inspection.hasSideQuests;

    if (!isActive && !hasExpectedStructure) continue;

    seenPaths.add(folderPath);
    options.push({
      path: folderPath,
      name: getGraphDisplayName(folderPath),
      roadmapCount: inspection.roadmapCount,
      subfolderCount: inspection.subfolderCount,
    });
  }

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
  index,
  folder,
  roadmapFilename,
  sideQuestsKey,
}: {
  index: FsVaultIndex;
  folder: FsFolderEntry;
  roadmapFilename: string;
  sideQuestsKey: string;
}): { roadmapCount: number; subfolderCount: number; hasSideQuests: boolean } {
  let roadmapCount = 0;
  let subfolderCount = 0;
  let hasSideQuests = false;

  for (const childPath of folder.childFolders) {
    const child = index.folders.get(childPath);
    if (!child) continue;

    if (sideQuestsKey && child.name.toLowerCase() === sideQuestsKey) {
      hasSideQuests = child.childFolders.length > 0 || child.childFiles.length > 0;
      continue;
    }

    if (isDefaultHiddenFolder(child.name)) continue;

    subfolderCount++;
    const roadmapPath = joinVirtualPath(folder.virtualPath, child.name, roadmapFilename);
    if (index.files.has(roadmapPath)) {
      roadmapCount++;
    }
  }

  return { roadmapCount, subfolderCount, hasSideQuests };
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

export { listFsFolderOptions };
export type { ListFsFolderOptionsArgs };
