import type { RoadmapPluginSettings, SideQuest } from '../model/roadmap-types.ts';
import { normalizeBasePathKey } from '../model/topic-visibility.ts';
import { parseSideQuestsRoadmapMarkdown } from '../parser/parse-side-quests-markdown.ts';

import { scanQuestFolder } from './scan-quest-folder.ts';
import { hydrateReviewStatus, joinVaultPath } from './vault-source.ts';
import type { VaultFolderEntry, VaultSource } from './vault-source.ts';

async function loadSideQuests(
  source: VaultSource,
  settings: RoadmapPluginSettings,
): Promise<SideQuest[]> {
  const basePath = normalizeBasePathKey(settings.roadmapBasePath);
  const sideQuestsFolderName = settings.sideQuestsFolder.trim();
  if (!basePath || !sideQuestsFolderName) return [];

  const sideQuestsRootPath = joinVaultPath(basePath, sideQuestsFolderName);
  if (!source.getFolder(sideQuestsRootPath)) return [];

  const roadmapFilename = settings.roadmapFilename.trim() || '- Roadmap.md';
  const quests = await loadTopLevelRoadmapQuests({
    source,
    sideQuestsRootPath,
    roadmapFilename,
  });

  const sortedChildren = sortFoldersByName(source.listChildFolders(sideQuestsRootPath));
  for (const child of sortedChildren) {
    if (child.name === '_Archive') {
      for (const archivedChild of sortFoldersByName(source.listChildFolders(child.path))) {
        const quest = await scanQuestFolder({
          source,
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
      source,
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
  source,
  sideQuestsRootPath,
  roadmapFilename,
}: {
  source: VaultSource;
  sideQuestsRootPath: string;
  roadmapFilename: string;
}): Promise<SideQuest[]> {
  const topRoadmapPath = joinVaultPath(sideQuestsRootPath, roadmapFilename);
  const topRoadmapFile = source.getFile(topRoadmapPath);
  if (!topRoadmapFile) return [];

  const markdown = await source.readFile(topRoadmapFile.path);
  const parsedQuests = parseSideQuestsRoadmapMarkdown({
    markdown,
    sourcePath: topRoadmapFile.path,
    startIndex: 1,
  });

  for (const quest of parsedQuests) {
    const hasVaultReview = hydrateReviewStatus({
      source,
      linkedNotes: quest.linkedNotes,
      sourcePath: topRoadmapFile.path,
    });
    if (hasVaultReview) quest.needsReview = true;
  }

  return parsedQuests;
}

function sortFoldersByName(folders: VaultFolderEntry[]): VaultFolderEntry[] {
  return folders.toSorted((a, b) => a.name.localeCompare(b.name));
}

export { loadSideQuests };
