import { formatTopicShortLabel } from '../src/format/build-element-badge-svg.ts';
import type {
  RoadmapPluginSettings,
  RoadmapTopic,
  UnlinkedReviewNote,
  VaultRoadmapData,
} from '../src/model/roadmap-types.ts';
import {
  isDefaultHiddenFolder,
  isFolderVisible,
  normalizeBasePathKey,
} from '../src/model/topic-visibility.ts';
import { stripYamlFrontmatter } from '../src/parser/parse-note-preview.ts';
import { parseRoadmapMarkdown } from '../src/parser/parse-roadmap-markdown.ts';
import { hasReviewFlag, slugify } from '../src/parser/parse-wikilink.ts';
import { getThemeById } from '../src/theme/theme-registry.ts';
import type { GraphTheme } from '../src/theme/theme-types.ts';

import {
  buildFsVaultIndex,
  hydrateReviewStatusFromIndex,
  joinVirtualPath,
  readFsNoteContent,
  resolveFsNote,
} from './fs-vault-index.ts';
import type { FsFolderEntry, FsVaultIndex } from './fs-vault-index.ts';
import { loadFsSideQuests } from './load-fs-side-quests.ts';

interface LoadFsTopicOptions {
  index: FsVaultIndex;
  basePath: string;
  folder: FsFolderEntry;
  topicId: string;
  roadmapFilename: string;
  isDefaultHidden: boolean;
  theme: GraphTheme;
}

interface LoadFsNotePreviewArgs {
  vaultRootDir: string;
  notePath: string;
  sourcePath: string;
  resolvedPath?: string;
}

async function loadFsRoadmap({
  vaultRootDir,
  settings,
}: {
  vaultRootDir: string;
  settings: RoadmapPluginSettings;
}): Promise<VaultRoadmapData> {
  const index = await buildFsVaultIndex(vaultRootDir);
  const theme = getThemeById(settings.themeId);
  const baseKey = normalizeBasePathKey(settings.roadmapBasePath);
  if (!baseKey) {
    return { topics: [], hiddenTopics: [], sideQuests: [] };
  }

  const roadmapFilename = settings.roadmapFilename.trim() || '- Roadmap.md';
  const sideQuestsFolderName = settings.sideQuestsFolder.trim().toLowerCase();
  const visibilityOverrides = settings.folderVisibility[baseKey];

  const rootFolder = index.folders.get(baseKey);
  const topics: RoadmapTopic[] = [];
  const hiddenTopics: RoadmapTopic[] = [];

  if (rootFolder) {
    const childFolders = rootFolder.childFolders
      .map(childPath => index.folders.get(childPath))
      .filter((child): child is FsFolderEntry => Boolean(child))
      .filter(child => !sideQuestsFolderName || child.name.toLowerCase() !== sideQuestsFolderName)
      .toSorted((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
      );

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
            index,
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
        index,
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

  const sideQuests = await loadFsSideQuests(index, settings);

  return { topics, hiddenTopics, sideQuests };
}

async function loadFsNotePreview({
  vaultRootDir,
  notePath,
  sourcePath,
  resolvedPath,
}: LoadFsNotePreviewArgs): Promise<{
  file: { basename: string; path: string } | null;
  markdown: string;
}> {
  const index = await buildFsVaultIndex(vaultRootDir);
  const file =
    (resolvedPath ? index.files.get(resolvedPath) ?? null : null) ??
    resolveFsNote({ index, notePath, sourcePath });

  if (!file) return { file: null, markdown: '' };

  const rawMarkdown = await readFsNoteContent(file);
  const markdown = stripYamlFrontmatter(rawMarkdown).trim();

  return {
    file: { basename: file.basename, path: file.virtualPath },
    markdown,
  };
}

async function loadDiscoveredTopic({
  index,
  basePath,
  folder,
  topicId,
  roadmapFilename,
  isDefaultHidden,
  theme,
}: LoadFsTopicOptions): Promise<RoadmapTopic> {
  const folderName = folder.name;
  const roadmapPath = joinVirtualPath(basePath, folderName, roadmapFilename);
  const file = index.files.get(roadmapPath);

  if (!file) {
    return {
      id: topicId,
      label: folderName,
      shortLabel: formatTopicShortLabel(folderName),
      serial: theme.shapes.buildTopicSerial(folderName),
      folder: folderName,
      sourcePath: roadmapPath,
      hasRoadmapFile: false,
      isDefaultHidden,
      sections: [],
      angle: 0,
      x: 0,
      y: 0,
    };
  }

  const markdown = await readFsNoteContent(file);
  const sections = parseRoadmapMarkdown({
    markdown,
    topicId,
    sourcePath: file.virtualPath,
  });

  const linkedPaths = new Set<string>();
  for (const section of sections) {
    const hasVaultReview = hydrateReviewStatusFromIndex({
      index,
      linkedNotes: section.linkedNotes,
      sourcePath: file.virtualPath,
    });
    if (hasVaultReview) section.needsReview = true;

    for (const note of section.linkedNotes) {
      if (note.resolvedPath) linkedPaths.add(note.resolvedPath);
    }
  }

  const unlinkedReviewNotes = collectUnlinkedReviewNotes({
    index,
    topicFolder: folder,
    roadmapFilePath: file.virtualPath,
    linkedPaths,
  });

  return {
    id: topicId,
    label: folderName,
    shortLabel: formatTopicShortLabel(folderName),
    serial: theme.shapes.buildTopicSerial(folderName),
    folder: folderName,
    sourcePath: file.virtualPath,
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
  index,
  basePath,
  folder,
  topicId,
  roadmapFilename,
  isDefaultHidden,
  theme,
}: LoadFsTopicOptions): RoadmapTopic {
  const folderName = folder.name;
  const roadmapPath = joinVirtualPath(basePath, folderName, roadmapFilename);
  const hasRoadmapFile = index.files.has(roadmapPath);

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
  index,
  topicFolder,
  roadmapFilePath,
  linkedPaths,
}: {
  index: FsVaultIndex;
  topicFolder: FsFolderEntry;
  roadmapFilePath: string;
  linkedPaths: Set<string>;
}): UnlinkedReviewNote[] {
  const unlinked: UnlinkedReviewNote[] = [];

  for (const filePath of topicFolder.childFiles) {
    const file = index.files.get(filePath);
    if (!file) continue;

    const isUnlinkedReviewNote =
      file.virtualPath !== roadmapFilePath &&
      hasReviewFlag(file.basename) &&
      !linkedPaths.has(file.virtualPath);

    if (isUnlinkedReviewNote) {
      unlinked.push({ name: file.basename, path: file.virtualPath });
    }
  }

  return unlinked;
}

export { loadFsNotePreview, loadFsRoadmap };
export type { LoadFsNotePreviewArgs };
