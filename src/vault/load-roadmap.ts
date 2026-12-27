import type {
  RoadmapPluginSettings,
  RoadmapTopic,
  VaultRoadmapData,
} from '../model/roadmap-types.ts';
import {
  isDefaultHiddenFolder,
  isFolderVisible,
  normalizeBasePathKey,
} from '../model/topic-visibility.ts';
import { slugify } from '../parser/parse-wikilink.ts';
import { getThemeById } from '../theme/theme-registry.ts';

import { loadSideQuests } from './load-side-quests.ts';
import { buildHiddenTopic, loadDiscoveredTopic } from './load-topic.ts';
import type { LoadTopicOptions } from './load-topic.ts';
import type { VaultSource } from './vault-source.ts';

/**
 * Loads all visible domains, hidden domains, and Outer Orbit Side Quests from
 * any read-only `VaultSource` adapter (Obsidian Vault, Preview FS, or test fake).
 */
async function loadRoadmap(
  source: VaultSource,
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

  const topics: RoadmapTopic[] = [];
  const hiddenTopics: RoadmapTopic[] = [];

  if (source.getFolder(baseKey)) {
    const childFolders = source
      .listChildFolders(baseKey)
      .filter(child => !sideQuestsFolderName || child.name.toLowerCase() !== sideQuestsFolderName)
      .toSorted((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
      );

    const usedIds = new Set<string>();
    for (const folder of childFolders) {
      const topicOptions: LoadTopicOptions = {
        source,
        basePath: baseKey,
        folder,
        topicId: allocateTopicId(folder.name, usedIds),
        roadmapFilename,
        isDefaultHidden: isDefaultHiddenFolder(folder.name),
        theme,
      };

      const isVisible = isFolderVisible({
        folderName: folder.name,
        overrides: visibilityOverrides,
      });

      if (!isVisible) {
        hiddenTopics.push(buildHiddenTopic(topicOptions));
        continue;
      }

      topics.push(await loadDiscoveredTopic(topicOptions));
    }
  }

  const sideQuests = await loadSideQuests(source, settings);

  return { topics, hiddenTopics, sideQuests };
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

export { loadRoadmap };
