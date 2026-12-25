import { TFile, normalizePath } from 'obsidian';
import type { App } from 'obsidian';

import type { LinkedNoteGroup, RoadmapPluginSettings } from '../model/roadmap-types.ts';
import { hasReviewFlag } from '../parser/parse-wikilink.ts';

interface ResolveLinkedNoteOptions {
  app: App;
  notePath: string;
  sourcePath: string;
}

interface HydrateReviewStatusOptions {
  app: App;
  linkedNotes: LinkedNoteGroup[];
  sourcePath: string;
}

function joinVaultPath(...segments: Array<string | null | undefined>): string {
  const cleaned = segments
    .map(segment => (segment ?? '').trim().replace(/^\/+|\/+$/g, ''))
    .filter(segment => segment.length > 0);

  return normalizePath(cleaned.join('/'));
}

function isPathRelevantToRoadmap(
  filePath: string,
  settings: RoadmapPluginSettings,
): boolean {
  const base = normalizePath(settings.roadmapBasePath.trim());
  if (!base || base === '.') return filePath.endsWith('.md');

  return filePath === base || filePath.startsWith(`${base}/`);
}

function resolveLinkedNoteFile({
  app,
  notePath,
  sourcePath,
}: ResolveLinkedNoteOptions): TFile | null {
  const direct = app.metadataCache.getFirstLinkpathDest(notePath, sourcePath);
  if (direct) return direct;

  // Also check if an `(RR) <noteName>` variant exists in the same folder
  const folder = sourcePath.includes('/')
    ? sourcePath.slice(0, sourcePath.lastIndexOf('/'))
    : '';
  const basename = notePath.includes('/')
    ? notePath.slice(notePath.lastIndexOf('/') + 1)
    : notePath;
  const rrCandidatePath = joinVaultPath(folder, `(RR) ${basename}.md`);
  const rrFile = app.vault.getAbstractFileByPath(rrCandidatePath);

  return rrFile instanceof TFile ? rrFile : null;
}

function hydrateReviewStatusFromVault({
  app,
  linkedNotes,
  sourcePath,
}: HydrateReviewStatusOptions): boolean {
  let hasAnyReview = false;

  for (const group of linkedNotes) {
    const resolved = resolveLinkedNoteFile({ app, notePath: group.notePath, sourcePath });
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
  hydrateReviewStatusFromVault,
  isPathRelevantToRoadmap,
  joinVaultPath,
  resolveLinkedNoteFile,
};
export type { HydrateReviewStatusOptions, ResolveLinkedNoteOptions };
