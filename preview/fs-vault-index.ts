import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import type { LinkedNoteGroup } from '../src/model/roadmap-types.ts';
import { hasReviewFlag } from '../src/parser/parse-wikilink.ts';

interface FsNoteEntry {
  virtualPath: string;
  diskPath: string;
  basename: string;
  name: string;
  folderPath: string;
}

interface FsFolderEntry {
  virtualPath: string;
  diskPath: string;
  name: string;
  childFolders: string[];
  childFiles: string[];
}

interface FsVaultIndex {
  vaultRootDir: string;
  rootLabel: string;
  folders: Map<string, FsFolderEntry>;
  files: Map<string, FsNoteEntry>;
  byBasename: Map<string, FsNoteEntry[]>;
  rootReadError: string | null;
}

interface ResolveFsNoteOptions {
  index: FsVaultIndex;
  notePath: string;
  sourcePath: string;
}

interface HydrateFsReviewOptions {
  index: FsVaultIndex;
  linkedNotes: LinkedNoteGroup[];
  sourcePath: string;
}

/**
 * Builds a strictly read-only snapshot index of folders and Markdown files
 * under a local vault directory for standalone browser preview.
 */
async function buildFsVaultIndex(vaultRootDir: string): Promise<FsVaultIndex> {
  const resolvedRoot = path.resolve(vaultRootDir);
  const rootLabel = normalizeVirtualPath(path.basename(resolvedRoot) || 'vault');

  const index: FsVaultIndex = {
    vaultRootDir: resolvedRoot,
    rootLabel,
    folders: new Map(),
    files: new Map(),
    byBasename: new Map(),
    rootReadError: null,
  };

  await scanDirectory({
    index,
    diskDir: resolvedRoot,
    virtualDir: rootLabel,
    folderName: rootLabel,
    isRoot: true,
  });

  return index;
}

function normalizeVirtualPath(rawPath: string): string {
  return rawPath
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/+/g, '/');
}

function joinVirtualPath(...segments: Array<string | null | undefined>): string {
  const cleaned = segments
    .map(segment => normalizeVirtualPath(segment ?? ''))
    .filter(segment => segment.length > 0);

  return cleaned.join('/');
}

function resolveFsNote({
  index,
  notePath,
  sourcePath,
}: ResolveFsNoteOptions): FsNoteEntry | null {
  const cleanedTarget = normalizeVirtualPath(notePath.split('#')[0] ?? '');
  if (!cleanedTarget) return null;

  const withExt = cleanedTarget.toLowerCase().endsWith('.md')
    ? cleanedTarget
    : `${cleanedTarget}.md`;

  const direct = findByVirtualPath(index, withExt);
  if (direct) return direct;

  const rooted = findByVirtualPath(index, joinVirtualPath(index.rootLabel, withExt));
  if (rooted) return rooted;

  const sourceFolder = getParentVirtualPath(sourcePath);
  if (sourceFolder) {
    const sibling = findByVirtualPath(index, joinVirtualPath(sourceFolder, withExt));
    if (sibling) return sibling;
  }

  const basename = getBasenameWithoutExt(cleanedTarget);
  if (sourceFolder) {
    const rrSibling = findByVirtualPath(
      index,
      joinVirtualPath(sourceFolder, `(RR) ${basename}.md`),
    );
    if (rrSibling) return rrSibling;
  }

  const lowerBase = basename.toLowerCase();
  const exactMatches = index.byBasename.get(lowerBase);
  if (exactMatches && exactMatches.length > 0) {
    return pickClosestEntry(exactMatches, sourceFolder);
  }

  const rrMatches = index.byBasename.get(`(rr) ${lowerBase}`);
  if (rrMatches && rrMatches.length > 0) {
    return pickClosestEntry(rrMatches, sourceFolder);
  }

  return null;
}

function hydrateReviewStatusFromIndex({
  index,
  linkedNotes,
  sourcePath,
}: HydrateFsReviewOptions): boolean {
  let hasAnyReview = false;

  for (const group of linkedNotes) {
    const resolved = resolveFsNote({ index, notePath: group.notePath, sourcePath });
    if (resolved) {
      group.resolvedPath = resolved.virtualPath;
      if (hasReviewFlag(resolved.basename) || hasReviewFlag(resolved.virtualPath)) {
        group.needsReview = true;
      }
    }

    if (group.needsReview) hasAnyReview = true;
  }

  return hasAnyReview;
}

async function readFsNoteContent(entry: FsNoteEntry): Promise<string> {
  return readFile(entry.diskPath, 'utf8');
}

const IGNORED_DIRECTORIES = new Set(['.git', 'node_modules', '.obsidian', '.trash']);

async function scanDirectory({
  index,
  diskDir,
  virtualDir,
  folderName,
  isRoot = false,
}: {
  index: FsVaultIndex;
  diskDir: string;
  virtualDir: string;
  folderName: string;
  isRoot?: boolean;
}): Promise<void> {
  let entries;
  try {
    entries = await readdir(diskDir, { withFileTypes: true });
  } catch (error) {
    const message = formatFsError(error);
    console.error(`[preview] Failed to read directory "${diskDir}": ${message}`);
    if (isRoot) index.rootReadError = message;
    return;
  }

  const childFolders: string[] = [];
  const childFiles: string[] = [];

  for (const entry of entries) {
    if (IGNORED_DIRECTORIES.has(entry.name)) continue;

    const childDiskPath = path.join(diskDir, entry.name);
    const childVirtualPath = joinVirtualPath(virtualDir, entry.name);

    if (entry.isDirectory()) {
      childFolders.push(childVirtualPath);
      await scanDirectory({
        index,
        diskDir: childDiskPath,
        virtualDir: childVirtualPath,
        folderName: entry.name,
      });
      continue;
    }

    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue;

    const basename = entry.name.slice(0, -3);
    const noteEntry: FsNoteEntry = {
      virtualPath: childVirtualPath,
      diskPath: childDiskPath,
      basename,
      name: entry.name,
      folderPath: virtualDir,
    };

    childFiles.push(childVirtualPath);
    index.files.set(childVirtualPath, noteEntry);

    const key = basename.toLowerCase();
    const bucket = index.byBasename.get(key) ?? [];
    bucket.push(noteEntry);
    index.byBasename.set(key, bucket);
  }

  index.folders.set(virtualDir, {
    virtualPath: virtualDir,
    diskPath: diskDir,
    name: folderName,
    childFolders,
    childFiles,
  });
}

function findByVirtualPath(index: FsVaultIndex, virtualPath: string): FsNoteEntry | null {
  const normalized = normalizeVirtualPath(virtualPath);
  const exact = index.files.get(normalized);
  if (exact) return exact;

  const lower = normalized.toLowerCase();
  for (const [key, entry] of index.files) {
    if (key.toLowerCase() === lower) return entry;
  }

  return null;
}

function getParentVirtualPath(virtualPath: string): string {
  const normalized = normalizeVirtualPath(virtualPath);
  const slashIdx = normalized.lastIndexOf('/');

  return slashIdx >= 0 ? normalized.slice(0, slashIdx) : '';
}

function getBasenameWithoutExt(notePath: string): string {
  const slashIdx = notePath.lastIndexOf('/');
  const leaf = slashIdx >= 0 ? notePath.slice(slashIdx + 1) : notePath;

  return leaf.replace(/\.md$/i, '');
}

function pickClosestEntry(entries: FsNoteEntry[], sourceFolder: string): FsNoteEntry {
  if (!sourceFolder) return entries[0];

  const sameFolder = entries.find(entry => entry.folderPath === sourceFolder);
  return sameFolder ?? entries[0];
}

function formatFsError(error: unknown): string {
  if (error instanceof Error) {
    const code = 'code' in error && typeof error.code === 'string' ? `${error.code}: ` : '';
    return `${code}${error.message}`;
  }

  return String(error);
}

export {
  buildFsVaultIndex,
  hydrateReviewStatusFromIndex,
  joinVirtualPath,
  normalizeVirtualPath,
  readFsNoteContent,
  resolveFsNote,
};
export type { FsFolderEntry, FsNoteEntry, FsVaultIndex };
