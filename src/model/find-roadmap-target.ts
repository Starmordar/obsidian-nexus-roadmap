import type {
  RoadmapSection,
  RoadmapTopic,
  SelectedTarget,
  SideQuest,
  VaultRoadmapData,
} from './roadmap-types.ts';

function findTopicById(data: VaultRoadmapData, id: string): RoadmapTopic | undefined {
  return data.topics.find(topic => topic.id === id);
}

function findQuestById(data: VaultRoadmapData, id: string): SideQuest | undefined {
  return data.sideQuests.find(quest => quest.id === id);
}

function findSectionById(
  data: VaultRoadmapData,
  id: string,
): { topic: RoadmapTopic; section: RoadmapSection } | null {
  for (const topic of data.topics) {
    const section = topic.sections.find(sec => sec.id === id);
    if (section) return { topic, section };
  }

  return null;
}

/**
 * Ensures the currently selected inspector target still exists after vault updates,
 * falling back to the center hub or quests log when a node was removed or renamed.
 */
function reconcileSelectedTarget(
  data: VaultRoadmapData,
  target: SelectedTarget,
): SelectedTarget {
  if (target.type === 'section') {
    return findSectionById(data, target.id)
      ? target
      : { type: 'center', id: 'center-2026' };
  }

  if (target.type === 'topic') {
    return findTopicById(data, target.id)
      ? target
      : { type: 'center', id: 'center-2026' };
  }

  if (target.type === 'quest') {
    return findQuestById(data, target.id)
      ? target
      : { type: 'quests-log', id: 'quests-log' };
  }

  return target;
}

export {
  findQuestById,
  findSectionById,
  findTopicById,
  reconcileSelectedTarget,
};
