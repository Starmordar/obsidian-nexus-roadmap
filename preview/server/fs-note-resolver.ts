import {
  getParentVaultPath,
  joinVaultPath,
  normalizeVaultPath,
} from '../../src/vault/vault-source.ts';
import type { VaultFileEntry } from '../../src/vault/vault-source.ts';

interface IndexedFile extends VaultFileEntry {
  diskPath: string;
  folderPath: string;
}

function resolveFsNoteLink({
  notePath,
  sourcePath,
  rootLabel,
  findFile,
  filesByBasename,
}: {
  notePath: string;
  sourcePath: string;
  rootLabel: string;
  findFile: (virtualPath: string) => IndexedFile | null;
  filesByBasename: Map<string, IndexedFile[]>;
}): VaultFileEntry | null {
  const cleanedTarget = normalizeVaultPath(notePath.split('#')[0] ?? '');
  if (!cleanedTarget) return null;

  const withExt = cleanedTarget.toLowerCase().endsWith('.md')
    ? cleanedTarget
    : `${cleanedTarget}.md`;
  const sourceFolder = getParentVaultPath(sourcePath);

  const direct =
    findFile(withExt) ??
    findFile(joinVaultPath(rootLabel, withExt)) ??
    (sourceFolder ? findFile(joinVaultPath(sourceFolder, withExt)) : null);
  if (direct) return direct;

  const leaf = cleanedTarget.includes('/')
    ? cleanedTarget.slice(cleanedTarget.lastIndexOf('/') + 1)
    : cleanedTarget;
  const lowerBase = leaf.replace(/\.md$/i, '').toLowerCase();

  const matches = filesByBasename.get(lowerBase) ?? filesByBasename.get(`(rr) ${lowerBase}`);
  if (!matches || matches.length === 0) return null;

  return matches.find(entry => entry.folderPath === sourceFolder) ?? matches[0];
}

function formatFsError(error: unknown): string {
  if (error instanceof Error) {
    const code = 'code' in error && typeof error.code === 'string' ? `${error.code}: ` : '';
    return `${code}${error.message}`;
  }

  return String(error);
}

export { formatFsError, resolveFsNoteLink };
export type { IndexedFile };
