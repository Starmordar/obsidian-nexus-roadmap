import { TFile, TFolder } from 'obsidian';
import type { App } from 'obsidian';

import type {
  LinkedNoteGroup,
  RoadmapPluginSettings,
  SideQuest,
} from '../model/roadmap-types.ts';
import { normalizeBasePathKey } from '../model/topic-visibility.ts';
import {
  computeQuestLifecycle,
  parseSideQuestChecklistMarkdown,
  parseSideQuestsRoadmapMarkdown,
} from '../parser/parse-side-quests-markdown.ts';
import { hasReviewFlag, slugify } from '../parser/parse-wikilink.ts';

import { hydrateReviewStatusFromVault, joinVaultPath } from './vault-paths.ts';

interface ScanQuestFolderOptions {
  app: App;
  folder: TFolder;
  archived: boolean;
  seq: number;
  roadmapFilename: string;
}

async function loadSideQuestsFromVault(
  app: App,
  settings: RoadmapPluginSettings,
): Promise<SideQuest[]> {
  const basePath = normalizeBasePathKey(settings.roadmapBasePath);
  const sideQuestsFolderName = settings.sideQuestsFolder.trim();
  if (!basePath || !sideQuestsFolderName) return [];

  const sideQuestsRootPath = joinVaultPath(basePath, sideQuestsFolderName);
  const rootAbstract = app.vault.getAbstractFileByPath(sideQuestsRootPath);
  if (!(rootAbstract instanceof TFolder)) return [];

  const roadmapFilename = settings.roadmapFilename.trim() || '- Roadmap.md';

  const quests = await loadTopLevelRoadmapQuests({
    app,
    sideQuestsRootPath,
    roadmapFilename,
  });

  const sortedChildren = rootAbstract.children.toSorted((a, b) =>
    a.name.localeCompare(b.name),
  );

  for (const child of sortedChildren) {
    if (!(child instanceof TFolder)) continue;

    if (child.name === '_Archive') {
      const archivedChildren = child.children.toSorted((a, b) =>
        a.name.localeCompare(b.name),
      );
      for (const archivedChild of archivedChildren) {
        if (!(archivedChild instanceof TFolder)) continue;

        const quest = await scanQuestFolder({
          app,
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
      app,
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
  app,
  sideQuestsRootPath,
  roadmapFilename,
}: {
  app: App;
  sideQuestsRootPath: string;
  roadmapFilename: string;
}): Promise<SideQuest[]> {
  const topRoadmapPath = joinVaultPath(sideQuestsRootPath, roadmapFilename);
  const topRoadmapFile = app.vault.getAbstractFileByPath(topRoadmapPath);
  if (!(topRoadmapFile instanceof TFile)) return [];

  const markdown = await app.vault.cachedRead(topRoadmapFile);
  const parsedQuests = parseSideQuestsRoadmapMarkdown({
    markdown,
    sourcePath: topRoadmapFile.path,
    startIndex: 1,
  });

  for (const quest of parsedQuests) {
    const hasVaultReview = hydrateReviewStatusFromVault({
      app,
      linkedNotes: quest.linkedNotes,
      sourcePath: topRoadmapFile.path,
    });
    if (hasVaultReview) quest.needsReview = true;
  }

  return parsedQuests;
}

async function scanQuestFolder({
  app,
  folder,
  archived,
  seq,
  roadmapFilename,
}: ScanQuestFolderOptions): Promise<SideQuest | null> {
  const trackerFile = findTrackerFile(app, folder, roadmapFilename);
  if (trackerFile) {
    const markdown = await app.vault.cachedRead(trackerFile);
    const quest = parseSideQuestChecklistMarkdown({
      markdown,
      label: folder.name,
      folderPath: trackerFile.path,
      sourcePath: trackerFile.path,
      archived,
      seqIndex: seq,
    });

    const folderNotes = collectQuestFolderNotes(folder, trackerFile.path);
    quest.linkedNotes = folderNotes;
    if (folderNotes.some(note => note.needsReview)) {
      quest.needsReview = true;
    }

    return quest;
  }

  return buildFreeformQuest(folder, archived, seq);
}

function findTrackerFile(
  app: App,
  folder: TFolder,
  roadmapFilename: string,
): TFile | null {
  const candidatePath = joinVaultPath(folder.path, roadmapFilename);
  const file = app.vault.getAbstractFileByPath(candidatePath);

  return file instanceof TFile ? file : null;
}

function buildFreeformQuest(
  folder: TFolder,
  archived: boolean,
  seq: number,
): SideQuest | null {
  const folderNotes = collectQuestFolderNotes(folder);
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

/**
 * Collects all self-contained Markdown notes inside a side-quest folder
 * (recursively, excluding its roadmap/checklist tracker file if present).
 */
function collectQuestFolderNotes(
  folder: TFolder,
  excludePath?: string,
): LinkedNoteGroup[] {
  const mdFiles = collectMarkdownFiles(folder, excludePath).toSorted((a, b) =>
    a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: 'base' }),
  );
  const folderPrefix = `${folder.path}/`;

  return mdFiles.map(file => {
    const relativePath = file.path.startsWith(folderPrefix)
      ? file.path.slice(folderPrefix.length)
      : file.name;
    const noteName = relativePath.replace(/\.md$/i, '');

    return {
      notePath: file.path,
      noteName,
      resolvedPath: file.path,
      needsReview: hasReviewFlag(file.basename) || hasReviewFlag(file.path),
      references: [],
    };
  });
}

function collectMarkdownFiles(folder: TFolder, excludePath?: string): TFile[] {
  const files: TFile[] = [];

  for (const child of folder.children) {
    if (child instanceof TFile) {
      if (child.extension === 'md' && child.path !== excludePath) {
        files.push(child);
      }
      continue;
    }

    if (child instanceof TFolder) {
      files.push(...collectMarkdownFiles(child, excludePath));
    }
  }

  return files;
}

export { loadSideQuestsFromVault };
