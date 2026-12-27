import type { LinkedNoteGroup, SideQuest } from '../model/roadmap-types.ts';
import {
  computeQuestLifecycle,
  parseSideQuestChecklistMarkdown,
} from '../parser/parse-side-quests-markdown.ts';
import { hasReviewFlag, slugify } from '../parser/parse-wikilink.ts';

import { joinVaultPath } from './vault-source.ts';
import type { VaultFileEntry, VaultFolderEntry, VaultSource } from './vault-source.ts';

interface ScanQuestFolderOptions {
  source: VaultSource;
  folder: VaultFolderEntry;
  archived: boolean;
  seq: number;
  roadmapFilename: string;
}

async function scanQuestFolder({
  source,
  folder,
  archived,
  seq,
  roadmapFilename,
}: ScanQuestFolderOptions): Promise<SideQuest | null> {
  const trackerFile = source.getFile(joinVaultPath(folder.path, roadmapFilename));
  if (trackerFile) {
    const markdown = await source.readFile(trackerFile.path);
    const quest = parseSideQuestChecklistMarkdown({
      markdown,
      label: folder.name,
      folderPath: trackerFile.path,
      sourcePath: trackerFile.path,
      archived,
      seqIndex: seq,
    });

    const folderNotes = collectQuestFolderNotes(source, folder, trackerFile.path);
    quest.linkedNotes = folderNotes;
    if (folderNotes.some(note => note.needsReview)) {
      quest.needsReview = true;
    }

    return quest;
  }

  return buildFreeformQuest(source, folder, archived, seq);
}

function buildFreeformQuest(
  source: VaultSource,
  folder: VaultFolderEntry,
  archived: boolean,
  seq: number,
): SideQuest | null {
  const folderNotes = collectQuestFolderNotes(source, folder);
  if (folderNotes.length === 0) return null;

  const needsReview =
    hasReviewFlag(folder.name) || folderNotes.some(note => note.needsReview);
  const serial = `SQ_${String(seq).padStart(2, '0')}`;

  return {
    id: `sq-${seq}-${slugify(folder.name) || 'quest'}`,
    serial,
    label: folder.name,
    folderPath: `${folder.path}/`,
    sourcePath: folderNotes[0].resolvedPath ?? folderNotes[0].notePath,
    hasChecklist: false,
    archived,
    items: [],
    linkedNotes: folderNotes,
    needsReview,
    total: 0,
    done: 0,
    pct: 1,
    lifecycle: computeQuestLifecycle({ hasChecklist: false, done: 0, total: 0, archived }),
    x: 0,
    y: 0,
  };
}

function collectQuestFolderNotes(
  source: VaultSource,
  folder: VaultFolderEntry,
  excludePath?: string,
): LinkedNoteGroup[] {
  const mdFiles = collectMarkdownFiles(source, folder.path, excludePath).toSorted((a, b) =>
    a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: 'base' }),
  );
  const folderPrefix = `${folder.path}/`;

  return mdFiles.map(file => {
    const relativePath = file.path.startsWith(folderPrefix)
      ? file.path.slice(folderPrefix.length)
      : file.name;

    return {
      notePath: file.path,
      noteName: relativePath.replace(/\.md$/i, ''),
      resolvedPath: file.path,
      needsReview: hasReviewFlag(file.basename) || hasReviewFlag(file.path),
      references: [],
    };
  });
}

function collectMarkdownFiles(
  source: VaultSource,
  folderPath: string,
  excludePath?: string,
): VaultFileEntry[] {
  const files: VaultFileEntry[] = [];

  for (const file of source.listChildFiles(folderPath)) {
    if (file.extension === 'md' && file.path !== excludePath) {
      files.push(file);
    }
  }

  for (const subFolder of source.listChildFolders(folderPath)) {
    files.push(...collectMarkdownFiles(source, subFolder.path, excludePath));
  }

  return files;
}

export { scanQuestFolder };
export type { ScanQuestFolderOptions };
