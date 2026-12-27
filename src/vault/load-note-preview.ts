import { stripYamlFrontmatter } from '../parser/parse-note-preview.ts';

import { resolveLinkedNote } from './vault-source.ts';
import type { NotePreviewResult, VaultFileEntry, VaultSource } from './vault-source.ts';

interface LoadNotePreviewOptions {
  source: VaultSource;
  notePath: string;
  sourcePath: string;
  resolvedPath?: string;
}

async function loadNotePreview({
  source,
  notePath,
  sourcePath,
  resolvedPath,
}: LoadNotePreviewOptions): Promise<NotePreviewResult> {
  const file = findPreviewFile({ source, notePath, sourcePath, resolvedPath });
  if (!file) return { file: null, markdown: '' };

  const rawMarkdown = await source.readFile(file.path);
  const markdown = stripYamlFrontmatter(rawMarkdown).trim();

  return {
    file: { basename: file.basename, path: file.path },
    markdown,
  };
}

function findPreviewFile({
  source,
  notePath,
  sourcePath,
  resolvedPath,
}: LoadNotePreviewOptions): VaultFileEntry | null {
  if (resolvedPath) {
    const resolved = source.getFile(resolvedPath);
    if (resolved) return resolved;
  }

  return resolveLinkedNote({ source, notePath, sourcePath });
}

export { loadNotePreview };
export type { LoadNotePreviewOptions };
