import type {
  LinkedNoteGroup,
  RoadmapPluginSettings,
  SideQuest,
} from '../src/model/roadmap-types.ts';
import { normalizeBasePathKey } from '../src/model/topic-visibility.ts';
import {
  computeQuestLifecycle,
  parseSideQuestChecklistMarkdown,
  parseSideQuestsRoadmapMarkdown,
} from '../src/parser/parse-side-quests-markdown.ts';
import { hasReviewFlag, slugify } from '../src/parser/parse-wikilink.ts';

import {
  hydrateReviewStatusFromIndex,
  joinVirtualPath,
  readFsNoteContent,
} from './fs-vault-index.ts';
import type { FsFolderEntry, FsNoteEntry, FsVaultIndex } from './fs-vault-index.ts';

interface ScanFsQuestFolderOptions {
  index: FsVaultIndex;
  folder: FsFolderEntry;
  archived: boolean;
  seq: number;
  roadmapFilename: string;
}

async function loadFsSideQuests(
  index: FsVaultIndex,
  settings: RoadmapPluginSettings,
): Promise<SideQuest[]> {
  const basePath = normalizeBasePathKey(settings.roadmapBasePath);
  const sideQuestsFolderName = settings.sideQuestsFolder.trim();
  if (!basePath || !sideQuestsFolderName) return [];

  const sideQuestsRootPath = joinVirtualPath(basePath, sideQuestsFolderName);
  const rootFolder = index.folders.get(sideQuestsRootPath);
  if (!rootFolder) return [];

  const roadmapFilename = settings.roadmapFilename.trim() || '- Roadmap.md';
  const quests = await loadTopLevelRoadmapQuests({
    index,
    sideQuestsRootPath,
    roadmapFilename,
  });

  const sortedChildFolders = getSortedChildFolders(index, rootFolder);
  for (const child of sortedChildFolders) {
    if (child.name === '_Archive') {
      for (const archivedChild of getSortedChildFolders(index, child)) {
        const quest = await scanQuestFolder({
          index,
          folder: archivedChild,
          archived: true,
          seq: quests.length + 1,
          roadmapFilename,
        });
        if (quest) quests.push(quest);
      }
      continue;
    }

    const quest = await scanQuestFolder({
      index,
      folder: child,
      archived: false,
      seq: quests.length + 1,
      roadmapFilename,
    });
    if (quest) quests.push(quest);
  }

  return quests;
}

async function loadTopLevelRoadmapQuests({
  index,
  sideQuestsRootPath,
  roadmapFilename,
}: {
  index: FsVaultIndex;
  sideQuestsRootPath: string;
  roadmapFilename: string;
}): Promise<SideQuest[]> {
  const topRoadmapPath = joinVirtualPath(sideQuestsRootPath, roadmapFilename);
  const topRoadmapFile = index.files.get(topRoadmapPath);
  if (!topRoadmapFile) return [];

  const markdown = await readFsNoteContent(topRoadmapFile);
  const parsedQuests = parseSideQuestsRoadmapMarkdown({
    markdown,
    sourcePath: topRoadmapFile.virtualPath,
    startIndex: 1,
  });

  for (const quest of parsedQuests) {
    const hasVaultReview = hydrateReviewStatusFromIndex({
      index,
      linkedNotes: quest.linkedNotes,
      sourcePath: topRoadmapFile.virtualPath,
    });
    if (hasVaultReview) quest.needsReview = true;
  }

  return parsedQuests;
}

async function scanQuestFolder({
  index,
  folder,
  archived,
  seq,
  roadmapFilename,
}: ScanFsQuestFolderOptions): Promise<SideQuest | null> {
  const trackerPath = joinVirtualPath(folder.virtualPath, roadmapFilename);
  const trackerFile = index.files.get(trackerPath);

  if (trackerFile) {
    const markdown = await readFsNoteContent(trackerFile);
    const quest = parseSideQuestChecklistMarkdown({
      markdown,
      label: folder.name,
      folderPath: trackerFile.virtualPath,
      sourcePath: trackerFile.virtualPath,
      archived,
      seqIndex: seq,
    });

    const folderNotes = collectQuestFolderNotes(index, folder, trackerFile.virtualPath);
    quest.linkedNotes = folderNotes;
    if (folderNotes.some(note => note.needsReview)) {
      quest.needsReview = true;
    }

    return quest;
  }

  return buildFreeformQuest(index, folder, archived, seq);
}

function buildFreeformQuest(
  index: FsVaultIndex,
  folder: FsFolderEntry,
  archived: boolean,
  seq: number,
): SideQuest | null {
  const folderNotes = collectQuestFolderNotes(index, folder);
  if (folderNotes.length === 0) return null;

  const needsReview =
    hasReviewFlag(folder.name) || folderNotes.some(note => note.needsReview);
  const serial = `SQ_${String(seq).padStart(2, '0')}`;

  return {
    id: `sq-${seq}-${slugify(folder.name) || 'quest'}`,
    serial,
    label: folder.name,
    folderPath: `${folder.virtualPath}/`,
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
  index: FsVaultIndex,
  folder: FsFolderEntry,
  excludePath?: string,
): LinkedNoteGroup[] {
  const mdFiles = collectMarkdownFiles(index, folder, excludePath).toSorted((a, b) =>
    a.virtualPath.localeCompare(b.virtualPath, undefined, {
      numeric: true,
      sensitivity: 'base',
    }),
  );
  const folderPrefix = `${folder.virtualPath}/`;

  return mdFiles.map(file => {
    const relativePath = file.virtualPath.startsWith(folderPrefix)
      ? file.virtualPath.slice(folderPrefix.length)
      : file.name;
    const noteName = relativePath.replace(/\.md$/i, '');

    return {
      notePath: file.virtualPath,
      noteName,
      resolvedPath: file.virtualPath,
      needsReview: hasReviewFlag(file.basename) || hasReviewFlag(file.virtualPath),
      references: [],
    };
  });
}

function collectMarkdownFiles(
  index: FsVaultIndex,
  folder: FsFolderEntry,
  excludePath?: string,
): FsNoteEntry[] {
  const files: FsNoteEntry[] = [];

  for (const filePath of folder.childFiles) {
    if (filePath === excludePath) continue;
    const entry = index.files.get(filePath);
    if (entry) files.push(entry);
  }

  for (const subPath of folder.childFolders) {
    const subFolder = index.folders.get(subPath);
    if (subFolder) {
      files.push(...collectMarkdownFiles(index, subFolder, excludePath));
    }
  }

  return files;
}

function getSortedChildFolders(
  index: FsVaultIndex,
  folder: FsFolderEntry,
): FsFolderEntry[] {
  const children: FsFolderEntry[] = [];
  for (const childPath of folder.childFolders) {
    const entry = index.folders.get(childPath);
    if (entry) children.push(entry);
  }

  return children.toSorted((a, b) => a.name.localeCompare(b.name));
}

export { loadFsSideQuests };
