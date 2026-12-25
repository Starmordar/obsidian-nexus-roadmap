import { CAMERA_CONFIG } from '../../config/layout-config.ts';
import {
  findQuestById,
  findSectionById,
  findTopicById,
} from '../../model/find-roadmap-target.ts';
import type { LinkedNoteGroup, VaultRoadmapData } from '../../model/roadmap-types.ts';
import type {
  RoadmapSearchEntry,
  SearchMatchHint,
} from '../../model/search-roadmap-nodes.ts';

import type { SkillTreeUiActions } from '../state/types.ts';

interface JumpToSearchEntryOptions {
  entry: RoadmapSearchEntry;
  matchHint?: SearchMatchHint | null;
  openMatchedNote?: boolean;
  data: VaultRoadmapData;
  actions: Pick<
    SkillTreeUiActions,
    | 'onExpandTopic'
    | 'onSelectTarget'
    | 'onFocusNode'
    | 'onSelectPreviewNote'
    | 'onSetInspectorTab'
  >;
}

interface MatchedNoteResolution {
  notePath: string;
  heading: string | null;
}

function jumpToSearchEntry({
  entry,
  matchHint = null,
  openMatchedNote = false,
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
    if (openMatchedNote) {
      openNoteIfResolved(found.section.linkedNotes, matchHint, actions);
    }
    actions.onFocusNode(found.section.x, found.section.y, CAMERA_CONFIG.sectionFocusScale);
    return;
  }

  const quest = findQuestById(data, entry.id);
  if (!quest) return;

  actions.onSelectTarget({ type: 'quest', id: quest.id }, { resetTab: true });
  if (openMatchedNote) {
    openNoteIfResolved(quest.linkedNotes, matchHint, actions);
  }
  actions.onFocusNode(quest.x, quest.y, CAMERA_CONFIG.questFocusScale);
}

function openNoteIfResolved(
  linkedNotes: LinkedNoteGroup[],
  matchHint: SearchMatchHint | null,
  actions: Pick<SkillTreeUiActions, 'onSelectPreviewNote' | 'onSetInspectorTab'>,
): void {
  const matched = resolveMatchedNote(linkedNotes, matchHint);
  if (!matched) return;

  actions.onSelectPreviewNote(matched.notePath, matched.heading);
  actions.onSetInspectorTab('notes', matched.notePath);
}

function resolveMatchedNote(
  linkedNotes: LinkedNoteGroup[],
  matchHint: SearchMatchHint | null,
): MatchedNoteResolution | null {
  if (!matchHint || matchHint.kind !== 'note') return null;

  const target = matchHint.text.trim().toLowerCase();
  if (!target) return null;

  for (const note of linkedNotes) {
    if (note.noteName.trim().toLowerCase() === target) {
      return { notePath: note.notePath, heading: null };
    }

    for (const ref of note.references) {
      if (ref.heading.trim().toLowerCase() === target) {
        return { notePath: note.notePath, heading: ref.heading || null };
      }
      if (ref.alias.trim().toLowerCase() === target) {
        return { notePath: note.notePath, heading: ref.heading || null };
      }
    }
  }

  return null;
}

export { jumpToSearchEntry, resolveMatchedNote };
export type { JumpToSearchEntryOptions, MatchedNoteResolution };
