import { TFile, TFolder, normalizePath } from 'obsidian';
import type { App } from 'obsidian';

import type {
  VaultFileEntry,
  VaultFolderEntry,
  VaultSource,
} from '../../vault/vault-source.ts';

/**
 * Obsidian Vault adapter satisfying the read-only `VaultSource` seam.
 */
function createObsidianVaultSource(app: App): VaultSource {
  return {
    getFolder(folderPath: string): VaultFolderEntry | null {
      const folder = getTFolder(app, folderPath);
      return folder ? toFolderEntry(folder) : null;
    },

    listAllFolders(): VaultFolderEntry[] {
      const folders: VaultFolderEntry[] = [];
      for (const item of app.vault.getAllLoadedFiles()) {
        if (item instanceof TFolder) {
          folders.push(toFolderEntry(item));
        }
      }

      return folders;
    },

    listChildFolders(folderPath: string): VaultFolderEntry[] {
      const folder = getTFolder(app, folderPath);
      if (!folder) return [];

      return folder.children
        .filter((child): child is TFolder => child instanceof TFolder)
        .map(toFolderEntry);
    },

    listChildFiles(folderPath: string): VaultFileEntry[] {
      const folder = getTFolder(app, folderPath);
      if (!folder) return [];

      return folder.children
        .filter((child): child is TFile => child instanceof TFile)
        .map(toFileEntry);
    },

    getFile(filePath: string): VaultFileEntry | null {
      const file = getTFile(app, filePath);
      return file ? toFileEntry(file) : null;
    },

    resolveNoteLink(notePath: string, sourcePath: string): VaultFileEntry | null {
      const dest = app.metadataCache.getFirstLinkpathDest(notePath, sourcePath);
      return dest ? toFileEntry(dest) : null;
    },

    async readFile(filePath: string): Promise<string> {
      const file = getTFile(app, filePath);
      if (!file) return '';

      return app.vault.cachedRead(file);
    },
  };
}

function getTFolder(app: App, folderPath: string): TFolder | null {
  const trimmed = folderPath.trim();
  if (!trimmed || trimmed === '/' || trimmed === '.') {
    return app.vault.getRoot();
  }

  const normalized = normalizePath(trimmed);
  const abstract = app.vault.getAbstractFileByPath(normalized);

  return abstract instanceof TFolder ? abstract : null;
}

function getTFile(app: App, filePath: string): TFile | null {
  const normalized = normalizePath(filePath.trim());
  const abstract = app.vault.getAbstractFileByPath(normalized);

  return abstract instanceof TFile ? abstract : null;
}

function toFolderEntry(folder: TFolder): VaultFolderEntry {
  return {
    path: folder.isRoot() ? '' : folder.path,
    name: folder.name,
    isRoot: folder.isRoot(),
  };
}

function toFileEntry(file: TFile): VaultFileEntry {
  return {
    path: file.path,
    name: file.name,
    basename: file.basename,
    extension: file.extension.toLowerCase(),
  };
}

export { createObsidianVaultSource };
