import { CAMERA_CONFIG } from '../../config/layout-config.ts';
import {
  findQuestById,
  findSectionById,
  findTopicById,
} from '../../model/find-roadmap-target.ts';

import { resolveMatchedNote } from './resolve-matched-note.ts';
import type {
  JumpNoteOptions,
  JumpToSearchEntryOptions,
  SkillTreeUiController,
  SkillTreeUiState,
  UiControllerHost,
} from './types.ts';

interface CreateNavigationActionsOptions {
  ui: SkillTreeUiState;
  host: UiControllerHost;
  hasActiveRoadmap: () => boolean;
  onPreviewNote: (notePath: string | null, heading?: string | null) => void;
}

type NavigationActions = Pick<
  SkillTreeUiController,
  | 'selectCore'
  | 'toggleReviewFilter'
  | 'toggleSideQuestsLog'
  | 'jumpToTopic'
  | 'jumpToSection'
  | 'jumpToQuest'
  | 'jumpToSearchEntry'
>;

function createNavigationActions({
  ui,
  host,
  hasActiveRoadmap,
  onPreviewNote,
}: CreateNavigationActionsOptions): NavigationActions {
  function selectCore(): void {
    if (!hasActiveRoadmap()) return;
    host.onSelectTarget({ type: 'center', id: 'center-2026' }, { resetTab: true });
  }

  function toggleReviewFilter(): void {
    if (ui.highlightMode.kind === 'review') {
      host.onClearHighlight();
      return;
    }

    host.onSelectTarget({ type: 'reviews-log', id: 'reviews-log' }, { resetTab: true });
  }

  function toggleSideQuestsLog(): void {
    if (ui.highlightMode.kind === 'outer-orbit') {
      host.onClearHighlight();
      return;
    }

    host.onSelectTarget({ type: 'quests-log', id: 'quests-log' }, { resetTab: true });
  }

  function jumpToTopic(topicId: string): void {
    const topic = findTopicById(ui.data, topicId);
    if (!topic) return;

    host.onSelectTarget({ type: 'topic', id: topic.id }, { resetTab: true });
    host.onFocusTopic(topic.id);
  }

  function jumpToSection(sectionId: string, options?: JumpNoteOptions): void {
    const initial = findSectionById(ui.data, sectionId);
    if (!initial) return;

    host.onExpandTopic(initial.topic.id);

    const found = findSectionById(ui.data, sectionId) ?? initial;
    host.onSelectTarget({ type: 'section', id: found.section.id }, { resetTab: true });
    if (options?.notePath) {
      onPreviewNote(options.notePath, options.heading ?? null);
    }
    host.onFocusNode(found.section.x, found.section.y, CAMERA_CONFIG.sectionFocusScale);
  }

  function jumpToQuest(questId: string, options?: JumpNoteOptions): void {
    const quest = findQuestById(ui.data, questId);
    if (!quest) return;

    host.onSelectTarget({ type: 'quest', id: quest.id }, { resetTab: true });
    if (options?.notePath) {
      onPreviewNote(options.notePath, options.heading ?? null);
    }
    host.onFocusNode(quest.x, quest.y, CAMERA_CONFIG.questFocusScale);
  }

  function jumpToSearchEntry({
    entry,
    matchHint = null,
    openMatchedNote = false,
  }: JumpToSearchEntryOptions): void {
    if (entry.kind === 'topic') {
      jumpToTopic(entry.id);
      return;
    }

    if (entry.kind === 'section') {
      const found = findSectionById(ui.data, entry.id);
      if (!found) return;

      const matched = openMatchedNote
        ? resolveMatchedNote(found.section.linkedNotes, matchHint)
        : null;
      jumpToSection(found.section.id, matched ?? undefined);
      return;
    }

    const quest = findQuestById(ui.data, entry.id);
    if (!quest) return;

    const matched = openMatchedNote ? resolveMatchedNote(quest.linkedNotes, matchHint) : null;
    jumpToQuest(quest.id, matched ?? undefined);
  }

  return {
    selectCore,
    toggleReviewFilter,
    toggleSideQuestsLog,
    jumpToTopic,
    jumpToSection,
    jumpToQuest,
    jumpToSearchEntry,
  };
}

export { createNavigationActions };
export type { CreateNavigationActionsOptions, NavigationActions };
