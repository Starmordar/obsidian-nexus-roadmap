import type { LinkedNoteGroup, RoadmapPluginSettings } from '../model/roadmap-types.ts';
import { hasReviewFlag } from '../parser/parse-wikilink.ts';

interface VaultFileEntry {
  path: string;
  name: string;
  basename: string;
  extension: string;
}

interface VaultFolderEntry {
  path: string;
  name: string;
  isRoot: boolean;
}

/**
 * Read-only seam abstracting vault folder/file traversal and link resolution.
 * Satisfied by the Obsidian Vault adapter, the standalone Preview FS adapter,
 * and in-memory test fakes.
 */
interface VaultSource {
  getFolder: (folderPath: string) => VaultFolderEntry | null;
  listAllFolders: () => VaultFolderEntry[];
  listChildFolders: (folderPath: string) => VaultFolderEntry[];
  listChildFiles: (folderPath: string) => VaultFileEntry[];
  getFile: (filePath: string) => VaultFileEntry | null;
  resolveNoteLink: (notePath: string, sourcePath: string) => VaultFileEntry | null;
  readFile: (filePath: string) => Promise<string>;
}

interface NotePreviewResult {
  file: { basename: string; path: string } | null;
  markdown: string;
}

interface ResolveLinkedNoteOptions {
  source: VaultSource;
  notePath: string;
  sourcePath: string;
}

interface HydrateReviewStatusOptions {
  source: VaultSource;
  linkedNotes: LinkedNoteGroup[];
  sourcePath: string;
}

function normalizeVaultPath(rawPath: string): string {
  const cleaned = String(rawPath || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/+/g, '/');

  return cleaned === '.' ? '' : cleaned;
}

function joinVaultPath(...segments: Array<string | null | undefined>): string {
  const cleaned = segments
    .map(segment => normalizeVaultPath(segment ?? ''))
    .filter(segment => segment.length > 0);

  return cleaned.join('/');
}

function getParentVaultPath(filePath: string): string {
  const normalized = normalizeVaultPath(filePath);
  const slashIdx = normalized.lastIndexOf('/');

  return slashIdx >= 0 ? normalized.slice(0, slashIdx) : '';
}

function isPathRelevantToRoadmap(
  filePath: string,
  settings: RoadmapPluginSettings,
): boolean {
  const normalizedFile = normalizeVaultPath(filePath);
  const base = normalizeVaultPath(settings.roadmapBasePath);
  if (!base) return normalizedFile.endsWith('.md');

  return normalizedFile === base || normalizedFile.startsWith(`${base}/`);
}

function resolveLinkedNote({
  source,
  notePath,
  sourcePath,
}: ResolveLinkedNoteOptions): VaultFileEntry | null {
  const direct = source.resolveNoteLink(notePath, sourcePath);
  if (direct) return direct;

  // Also check if an `(RR) <noteName>` variant exists in the same folder
  const folder = getParentVaultPath(sourcePath);
  const cleanedTarget = normalizeVaultPath(notePath.split('#')[0] ?? '');
  if (!cleanedTarget) return null;

  const leaf = cleanedTarget.includes('/')
    ? cleanedTarget.slice(cleanedTarget.lastIndexOf('/') + 1)
    : cleanedTarget;
  const basename = leaf.replace(/\.md$/i, '');
  const rrCandidatePath = joinVaultPath(folder, `(RR) ${basename}.md`);

  return source.getFile(rrCandidatePath);
}

function hydrateReviewStatus({
  source,
  linkedNotes,
  sourcePath,
}: HydrateReviewStatusOptions): boolean {
  let hasAnyReview = false;

  for (const group of linkedNotes) {
    const resolved = resolveLinkedNote({ source, notePath: group.notePath, sourcePath });
    if (resolved) {
      group.resolvedPath = resolved.path;
      if (hasReviewFlag(resolved.basename) || hasReviewFlag(resolved.path)) {
        group.needsReview = true;
      }
    }

    if (group.needsReview) hasAnyReview = true;
  }

  return hasAnyReview;
}

export {
  getParentVaultPath,
  hydrateReviewStatus,
  isPathRelevantToRoadmap,
  joinVaultPath,
  normalizeVaultPath,
  resolveLinkedNote,
};
export type {
  HydrateReviewStatusOptions,
  NotePreviewResult,
  ResolveLinkedNoteOptions,
  VaultFileEntry,
  VaultFolderEntry,
  VaultSource,
};
