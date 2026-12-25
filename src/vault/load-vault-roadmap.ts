import { TFile, TFolder, normalizePath } from 'obsidian';
import type { App } from 'obsidian';

import { formatTopicShortLabel } from '../format/build-element-badge-svg.ts';
import type {
  RoadmapPluginSettings,
  RoadmapTopic,
  UnlinkedReviewNote,
  VaultRoadmapData,
} from '../model/roadmap-types.ts';
import {
  isDefaultHiddenFolder,
  isFolderVisible,
  normalizeBasePathKey,
} from '../model/topic-visibility.ts';
import { parseRoadmapMarkdown } from '../parser/parse-roadmap-markdown.ts';
import { hasReviewFlag, slugify } from '../parser/parse-wikilink.ts';
import { getThemeById } from '../theme/theme-registry.ts';
import type { GraphTheme } from '../theme/theme-types.ts';

import { loadSideQuestsFromVault } from './load-side-quests.ts';
import { hydrateReviewStatusFromVault, joinVaultPath } from './vault-paths.ts';

interface LoadDiscoveredTopicOptions {
  app: App;
  basePath: string;
  folder: TFolder;
  topicId: string;
  roadmapFilename: string;
  isDefaultHidden: boolean;
  theme: GraphTheme;
}

async function loadVaultRoadmap(
  app: App,
  settings: RoadmapPluginSettings,
): Promise<VaultRoadmapData> {
  const theme = getThemeById(settings.themeId);
  const baseKey = normalizeBasePathKey(settings.roadmapBasePath);
  if (!baseKey) {
    return { topics: [], hiddenTopics: [], sideQuests: [] };
  }

  const roadmapFilename = settings.roadmapFilename.trim() || '- Roadmap.md';
  const sideQuestsFolderName = settings.sideQuestsFolder.trim().toLowerCase();
  const visibilityOverrides = settings.folderVisibility[baseKey];

  const rootFolder = app.vault.getAbstractFileByPath(normalizePath(baseKey));
  const topics: RoadmapTopic[] = [];
  const hiddenTopics: RoadmapTopic[] = [];

  if (rootFolder instanceof TFolder) {
    const childFolders = rootFolder.children
      .filter((child): child is TFolder => child instanceof TFolder)
      .filter(child => !sideQuestsFolderName || child.name.toLowerCase() !== sideQuestsFolderName)
      .toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    const usedIds = new Set<string>();
    for (const folder of childFolders) {
      const topicId = allocateTopicId(folder.name, usedIds);
      const isDefaultHidden = isDefaultHiddenFolder(folder.name);
      const isVisible = isFolderVisible({
        folderName: folder.name,
        overrides: visibilityOverrides,
      });

      if (!isVisible) {
        hiddenTopics.push(
          buildHiddenTopic({
            app,
            basePath: baseKey,
            folder,
            topicId,
            roadmapFilename,
            isDefaultHidden,
            theme,
          }),
        );
        continue;
      }

      const topic = await loadDiscoveredTopic({
        app,
        basePath: baseKey,
        folder,
        topicId,
        roadmapFilename,
        isDefaultHidden,
        theme,
      });
      topics.push(topic);
    }
  }

  const sideQuests = await loadSideQuestsFromVault(app, settings);

  return { topics, hiddenTopics, sideQuests };
}

async function loadDiscoveredTopic({
  app,
  basePath,
  folder,
  topicId,
  roadmapFilename,
  isDefaultHidden,
  theme,
}: LoadDiscoveredTopicOptions): Promise<RoadmapTopic> {
  const folderName = folder.name;
  const roadmapPath = joinVaultPath(basePath, folderName, roadmapFilename);
  const file = app.vault.getAbstractFileByPath(roadmapPath);

  if (!(file instanceof TFile)) {
    return buildStubTopic({
      topicId,
      folderName,
      sourcePath: roadmapPath,
      isDefaultHidden,
      theme,
    });
  }

  const markdown = await app.vault.cachedRead(file);
  const sections = parseRoadmapMarkdown({
    markdown,
    topicId,
    sourcePath: file.path,
  });

  const linkedPaths = new Set<string>();
  for (const section of sections) {
    const hasVaultReview = hydrateReviewStatusFromVault({
      app,
      linkedNotes: section.linkedNotes,
      sourcePath: file.path,
    });
    if (hasVaultReview) section.needsReview = true;

    for (const note of section.linkedNotes) {
      if (note.resolvedPath) linkedPaths.add(note.resolvedPath);
    }
  }

  const unlinkedReviewNotes = collectUnlinkedReviewNotes({
    topicFolder: folder,
    roadmapFilePath: file.path,
    linkedPaths,
  });

  return {
    id: topicId,
    label: folderName,
    shortLabel: formatTopicShortLabel(folderName),
    serial: theme.shapes.buildTopicSerial(folderName),
    folder: folderName,
    sourcePath: file.path,
    hasRoadmapFile: true,
    isDefaultHidden,
    sections,
    unlinkedReviewNotes,
    angle: 0,
    x: 0,
    y: 0,
  };
}

function buildHiddenTopic({
  app,
  basePath,
  folder,
  topicId,
  roadmapFilename,
  isDefaultHidden,
  theme,
}: LoadDiscoveredTopicOptions): RoadmapTopic {
  const folderName = folder.name;
  const roadmapPath = joinVaultPath(basePath, folderName, roadmapFilename);
  const hasRoadmapFile = app.vault.getAbstractFileByPath(roadmapPath) instanceof TFile;

  return {
    id: topicId,
    label: folderName,
    shortLabel: formatTopicShortLabel(folderName),
    serial: theme.shapes.buildTopicSerial(folderName),
    folder: folderName,
    sourcePath: roadmapPath,
    hasRoadmapFile,
    isDefaultHidden,
    sections: [],
    angle: 0,
    x: 0,
    y: 0,
  };
}

function buildStubTopic({
  topicId,
  folderName,
  sourcePath,
  isDefaultHidden,
  theme,
}: {
  topicId: string;
  folderName: string;
  sourcePath: string | null;
  isDefaultHidden: boolean;
  theme: GraphTheme;
}): RoadmapTopic {
  return {
    id: topicId,
    label: folderName,
    shortLabel: formatTopicShortLabel(folderName),
    serial: theme.shapes.buildTopicSerial(folderName),
    folder: folderName,
    sourcePath,
    hasRoadmapFile: false,
    isDefaultHidden,
    sections: [],
    angle: 0,
    x: 0,
    y: 0,
  };
}

function allocateTopicId(folderName: string, usedIds: Set<string>): string {
  const baseSlug = slugify(folderName) || 'domain';
  let candidate = `topic-${baseSlug}`;
  let suffix = 2;

  while (usedIds.has(candidate)) {
    candidate = `topic-${baseSlug}-${suffix}`;
    suffix++;
  }

  usedIds.add(candidate);

  return candidate;
}

function collectUnlinkedReviewNotes({
  topicFolder,
  roadmapFilePath,
  linkedPaths,
}: {
  topicFolder: TFolder;
  roadmapFilePath: string;
  linkedPaths: Set<string>;
}): UnlinkedReviewNote[] {
  const unlinked: UnlinkedReviewNote[] = [];
  for (const child of topicFolder.children) {
    const isUnlinkedReviewNote =
      child instanceof TFile &&
      child.extension === 'md' &&
      child.path !== roadmapFilePath &&
      hasReviewFlag(child.basename) &&
      !linkedPaths.has(child.path);

    if (isUnlinkedReviewNote) {
      unlinked.push({ name: child.basename, path: child.path });
    }
  }

  return unlinked;
}

export { loadVaultRoadmap };
