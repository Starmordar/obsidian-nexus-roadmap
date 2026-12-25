import { CAMERA_CONFIG } from '../../config/layout-config.ts';
import {
  findQuestById,
  findSectionById,
  findTopicById,
} from '../../model/find-roadmap-target.ts';
import type { VaultRoadmapData } from '../../model/roadmap-types.ts';
import type { RoadmapSearchEntry } from '../../model/search-roadmap-nodes.ts';

import type { SkillTreeUiActions } from '../state/types.ts';

interface JumpToSearchEntryOptions {
  entry: RoadmapSearchEntry;
  data: VaultRoadmapData;
  actions: Pick<
    SkillTreeUiActions,
    'onExpandTopic' | 'onSelectTarget' | 'onFocusNode'
  >;
}

function jumpToSearchEntry({
  entry,
  data,
  actions,
}: JumpToSearchEntryOptions): void {
  if (entry.kind === 'topic') {
    const topic = findTopicById(data, entry.id);
    if (!topic) return;

    actions.onSelectTarget({ type: 'topic', id: topic.id }, { resetTab: true });
    actions.onFocusNode(topic.x, topic.y, CAMERA_CONFIG.defaultFocusScale);
    return;
  }

  if (entry.kind === 'section') {
    if (entry.topicId) actions.onExpandTopic(entry.topicId);

    const found = findSectionById(data, entry.id);
    if (!found) return;

    actions.onSelectTarget({ type: 'section', id: found.section.id }, { resetTab: true });
    actions.onFocusNode(found.section.x, found.section.y, CAMERA_CONFIG.sectionFocusScale);
    return;
  }

  const quest = findQuestById(data, entry.id);
  if (!quest) return;

  actions.onSelectTarget({ type: 'quest', id: quest.id }, { resetTab: true });
  actions.onFocusNode(quest.x, quest.y, CAMERA_CONFIG.questFocusScale);
}

export { jumpToSearchEntry };
export type { JumpToSearchEntryOptions };
