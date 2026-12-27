import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { joinVaultPath, normalizeVaultPath } from '../../src/vault/vault-source.ts';
import type {
  VaultFileEntry,
  VaultFolderEntry,
  VaultSource,
} from '../../src/vault/vault-source.ts';

import { formatFsError, resolveFsNoteLink } from './fs-note-resolver.ts';
import type { IndexedFile } from './fs-note-resolver.ts';

interface IndexedFolder extends VaultFolderEntry {
  childFolders: VaultFolderEntry[];
  childFiles: VaultFileEntry[];
}

interface FsVaultSourceResult {
  source: VaultSource;
  rootLabel: string;
  rootReadError: string | null;
}

const IGNORED_DIRECTORIES = new Set(['.git', 'node_modules', '.obsidian', '.trash']);

/**
 * Local filesystem adapter satisfying the read-only `VaultSource` seam for
 * standalone browser preview (`npm run preview`) and integration tests.
 */
async function createFsVaultSource(vaultRootDir: string): Promise<FsVaultSourceResult> {
  const resolvedRoot = path.resolve(vaultRootDir);
  const rootLabel = normalizeVaultPath(path.basename(resolvedRoot) || 'vault');

  const folders = new Map<string, IndexedFolder>();
  const files = new Map<string, IndexedFile>();
  const filesByLowerPath = new Map<string, IndexedFile>();
  const filesByBasename = new Map<string, IndexedFile[]>();
  let rootReadError: string | null = null;

  await scanDirectory(resolvedRoot, rootLabel, rootLabel, true);

  async function scanDirectory(
    diskDir: string,
    virtualDir: string,
    folderName: string,
    isRoot: boolean,
  ): Promise<void> {
    let entries;
    try {
      entries = await readdir(diskDir, { withFileTypes: true });
    } catch (error) {
      if (isRoot) rootReadError = formatFsError(error);
      return;
    }

    const childFolders: VaultFolderEntry[] = [];
    const childFiles: VaultFileEntry[] = [];

    for (const entry of entries) {
      if (IGNORED_DIRECTORIES.has(entry.name)) continue;

      const childDiskPath = path.join(diskDir, entry.name);
      const childVirtualPath = joinVaultPath(virtualDir, entry.name);

      if (entry.isDirectory()) {
        childFolders.push({ path: childVirtualPath, name: entry.name, isRoot: false });
        await scanDirectory(childDiskPath, childVirtualPath, entry.name, false);
        continue;
      }

      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue;

      const basename = entry.name.slice(0, -3);
      const fileEntry: IndexedFile = {
        path: childVirtualPath,
        name: entry.name,
        basename,
        extension: 'md',
        diskPath: childDiskPath,
        folderPath: virtualDir,
      };
      childFiles.push(fileEntry);
      files.set(childVirtualPath, fileEntry);
      filesByLowerPath.set(childVirtualPath.toLowerCase(), fileEntry);

      const bucketKey = basename.toLowerCase();
      const bucket = filesByBasename.get(bucketKey) ?? [];
      bucket.push(fileEntry);
      filesByBasename.set(bucketKey, bucket);
    }

    folders.set(virtualDir, {
      path: virtualDir,
      name: folderName,
      isRoot: false,
      childFolders,
      childFiles,
    });
  }

  function findFile(virtualPath: string): IndexedFile | null {
    const normalized = normalizeVaultPath(virtualPath);
    return files.get(normalized) ?? filesByLowerPath.get(normalized.toLowerCase()) ?? null;
  }

  const source: VaultSource = {
    getFolder: folderPath => folders.get(normalizeVaultPath(folderPath)) ?? null,
    listAllFolders: () => Array.from(folders.values()),
    listChildFolders: folderPath => folders.get(normalizeVaultPath(folderPath))?.childFolders ?? [],
    listChildFiles: folderPath => folders.get(normalizeVaultPath(folderPath))?.childFiles ?? [],
    getFile: filePath => findFile(filePath),
    resolveNoteLink: (notePath, sourcePath) =>
      resolveFsNoteLink({ notePath, sourcePath, rootLabel, findFile, filesByBasename }),
    async readFile(filePath: string): Promise<string> {
      const entry = findFile(filePath);
      return entry ? readFile(entry.diskPath, 'utf8') : '';
    },
  };

  return { source, rootLabel, rootReadError };
}

export { createFsVaultSource };
export type { FsVaultSourceResult };
