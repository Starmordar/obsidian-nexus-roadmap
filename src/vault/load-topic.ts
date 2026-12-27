import { formatTopicShortLabel } from '../format/build-element-badge-svg.ts';
import type { RoadmapTopic, UnlinkedReviewNote } from '../model/roadmap-types.ts';
import { parseRoadmapMarkdown } from '../parser/parse-roadmap-markdown.ts';
import { hasReviewFlag } from '../parser/parse-wikilink.ts';
import type { GraphTheme } from '../theme/theme-types.ts';

import { hydrateReviewStatus, joinVaultPath } from './vault-source.ts';
import type { VaultFolderEntry, VaultSource } from './vault-source.ts';

interface LoadTopicOptions {
  source: VaultSource;
  basePath: string;
  folder: VaultFolderEntry;
  topicId: string;
  roadmapFilename: string;
  isDefaultHidden: boolean;
  theme: GraphTheme;
}

async function loadDiscoveredTopic({
  source,
  basePath,
  folder,
  topicId,
  roadmapFilename,
  isDefaultHidden,
  theme,
}: LoadTopicOptions): Promise<RoadmapTopic> {
  const roadmapPath = joinVaultPath(basePath, folder.name, roadmapFilename);
  const file = source.getFile(roadmapPath);

  if (!file) {
    return createBaseTopic(topicId, folder.name, roadmapPath, false, isDefaultHidden, theme);
  }

  const markdown = await source.readFile(file.path);
  const sections = parseRoadmapMarkdown({ markdown, topicId, sourcePath: file.path });

  const linkedPaths = new Set<string>();
  for (const section of sections) {
    const hasVaultReview = hydrateReviewStatus({
      source,
      linkedNotes: section.linkedNotes,
      sourcePath: file.path,
    });
    if (hasVaultReview) section.needsReview = true;

    for (const note of section.linkedNotes) {
      if (note.resolvedPath) linkedPaths.add(note.resolvedPath);
    }
  }

  const unlinkedReviewNotes = collectUnlinkedReviewNotes({
    source,
    folderPath: folder.path,
    roadmapFilePath: file.path,
    linkedPaths,
  });

  return {
    ...createBaseTopic(topicId, folder.name, file.path, true, isDefaultHidden, theme),
    sections,
    unlinkedReviewNotes,
  };
}

function buildHiddenTopic({
  source,
  basePath,
  folder,
  topicId,
  roadmapFilename,
  isDefaultHidden,
  theme,
}: LoadTopicOptions): RoadmapTopic {
  const roadmapPath = joinVaultPath(basePath, folder.name, roadmapFilename);
  const hasRoadmapFile = Boolean(source.getFile(roadmapPath));

  return createBaseTopic(topicId, folder.name, roadmapPath, hasRoadmapFile, isDefaultHidden, theme);
}

function createBaseTopic(
  topicId: string,
  folderName: string,
  sourcePath: string | null,
  hasRoadmapFile: boolean,
  isDefaultHidden: boolean,
  theme: GraphTheme,
): RoadmapTopic {
  return {
    id: topicId,
    label: folderName,
    shortLabel: formatTopicShortLabel(folderName),
    serial: theme.shapes.buildTopicSerial(folderName),
    folder: folderName,
    sourcePath,
    hasRoadmapFile,
    isDefaultHidden,
    sections: [],
    angle: 0,
    x: 0,
    y: 0,
  };
}

function collectUnlinkedReviewNotes({
  source,
  folderPath,
  roadmapFilePath,
  linkedPaths,
}: {
  source: VaultSource;
  folderPath: string;
  roadmapFilePath: string;
  linkedPaths: Set<string>;
}): UnlinkedReviewNote[] {
  const unlinked: UnlinkedReviewNote[] = [];

  for (const file of source.listChildFiles(folderPath)) {
    const isUnlinkedReview =
      file.extension === 'md' &&
      file.path !== roadmapFilePath &&
      hasReviewFlag(file.basename) &&
      !linkedPaths.has(file.path);

    if (isUnlinkedReview) {
      unlinked.push({ name: file.basename, path: file.path });
    }
  }

  return unlinked;
}

export { buildHiddenTopic, loadDiscoveredTopic };
export type { LoadTopicOptions };
