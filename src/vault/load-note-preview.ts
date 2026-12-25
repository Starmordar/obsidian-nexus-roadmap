import { TFile } from 'obsidian';
import type { App } from 'obsidian';

import { stripYamlFrontmatter } from '../parser/parse-note-preview.ts';

import { resolveLinkedNoteFile } from './vault-paths.ts';

interface LoadNotePreviewOptions {
  app: App;
  notePath: string;
  sourcePath: string;
  resolvedPath?: string;
}

async function loadNotePreview({
  app,
  notePath,
  sourcePath,
  resolvedPath,
}: LoadNotePreviewOptions): Promise<{ file: TFile | null; markdown: string }> {
  const file = findPreviewFile({ app, notePath, sourcePath, resolvedPath });
  if (!file) return { file: null, markdown: '' };

  const rawMarkdown = await app.vault.cachedRead(file);
  const markdown = stripYamlFrontmatter(rawMarkdown).trim();

  return { file, markdown };
}

function findPreviewFile({
  app,
  notePath,
  sourcePath,
  resolvedPath,
}: LoadNotePreviewOptions): TFile | null {
  if (resolvedPath) {
    const resolved = app.vault.getAbstractFileByPath(resolvedPath);
    if (resolved instanceof TFile) return resolved;
  }

  return resolveLinkedNoteFile({ app, notePath, sourcePath });
}

export { loadNotePreview };
export type { LoadNotePreviewOptions };
