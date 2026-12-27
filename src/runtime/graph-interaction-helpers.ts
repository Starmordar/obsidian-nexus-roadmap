import { TOOLTIP_CONFIG } from '../config/layout-config.ts';
import {
  NONE_HIGHLIGHT_MODE,
  deriveHighlightModeForTarget,
} from '../model/resolve-graph-highlight.ts';
import type { SelectedTarget } from '../model/roadmap-types.ts';
import { getAvailableThemes } from '../theme/theme-registry.ts';
import type { GraphTheme } from '../theme/theme-types.ts';
import type { SkillTreeUiState } from '../ui/state/types.ts';

function isSameSpotlightedTarget(uiState: SkillTreeUiState, target: SelectedTarget): boolean {
  const { highlightMode, selectedTarget } = uiState;

  const isSameTopic =
    target.type === 'topic' &&
    highlightMode.kind === 'topic' &&
    highlightMode.topicId === target.id &&
    selectedTarget.type === 'topic' &&
    selectedTarget.id === target.id;

  const isSameSection =
    target.type === 'section' &&
    highlightMode.kind === 'topic' &&
    selectedTarget.type === 'section' &&
    selectedTarget.id === target.id;

  const isSameQuest =
    target.type === 'quest' &&
    highlightMode.kind === 'quest' &&
    highlightMode.questId === target.id &&
    selectedTarget.type === 'quest' &&
    selectedTarget.id === target.id;

  return isSameTopic || isSameSection || isSameQuest;
}

function resetInspectorSelection(
  uiState: SkillTreeUiState,
  onDisposePreview?: () => void,
): void {
  uiState.inspectorTab = 'roadmap';
  uiState.activeNotePath = null;
  uiState.highlightedHeading = null;
  onDisposePreview?.();
}

function applySelectedTarget({
  uiState,
  target,
  resetTab,
  onDisposePreview,
}: {
  uiState: SkillTreeUiState;
  target: SelectedTarget;
  resetTab?: boolean;
  onDisposePreview?: () => void;
}): void {
  uiState.selectedTarget = target;
  uiState.highlightMode = deriveHighlightModeForTarget(uiState.data, target);
  if (resetTab) {
    resetInspectorSelection(uiState, onDisposePreview);
  }
  uiState.isDrawerOpen = true;
}

function resetHighlightToCenter(
  uiState: SkillTreeUiState,
  onDisposePreview?: () => void,
): boolean {
  const isAlreadyReset =
    uiState.highlightMode.kind === 'none' && uiState.selectedTarget.type === 'center';
  if (isAlreadyReset) return false;

  uiState.highlightMode = NONE_HIGHLIGHT_MODE;
  uiState.selectedTarget = { type: 'center', id: 'center-2026' };
  resetInspectorSelection(uiState, onDisposePreview);

  return true;
}

function syncCollapseAllFlag(uiState: SkillTreeUiState, collapsedTopics: Set<string>): void {
  const collapsible = uiState.data.topics.filter(topic => topic.sections.length > 0);
  uiState.allCollapsed =
    collapsible.length > 0 && collapsible.every(topic => collapsedTopics.has(topic.id));
}

function toggleAllCollapsedTopics(uiState: SkillTreeUiState, collapsedTopics: Set<string>): void {
  const collapsible = uiState.data.topics.filter(topic => topic.sections.length > 0);
  const areAllCollapsed =
    collapsible.length > 0 && collapsible.every(topic => collapsedTopics.has(topic.id));

  if (areAllCollapsed) {
    collapsedTopics.clear();
  } else {
    collapsible.forEach(topic => collapsedTopics.add(topic.id));
  }

  syncCollapseAllFlag(uiState, collapsedTopics);
}

function computeTooltipPosition(
  canvasWrapperEl: HTMLElement | null,
  event: MouseEvent,
): { x: number; y: number } {
  if (!canvasWrapperEl) return { x: 0, y: 0 };

  const rect = canvasWrapperEl.getBoundingClientRect();
  const { cursorPadding, estimatedWidth, estimatedHeight, edgeInset } = TOOLTIP_CONFIG;
  let left = event.clientX - rect.left + cursorPadding;
  let top = event.clientY - rect.top + cursorPadding;

  if (left + estimatedWidth > rect.width) {
    left = Math.max(edgeInset, event.clientX - rect.left - estimatedWidth - cursorPadding);
  }
  if (top + estimatedHeight > rect.height) {
    top = Math.max(edgeInset, event.clientY - rect.top - estimatedHeight);
  }

  return { x: left, y: top };
}

function syncThemeClass(containerEl: HTMLElement, activeTheme: GraphTheme): void {
  for (const candidate of getAvailableThemes()) {
    containerEl.classList.toggle(candidate.cssClass, candidate.id === activeTheme.id);
  }
}

export {
  applySelectedTarget,
  computeTooltipPosition,
  isSameSpotlightedTarget,
  resetHighlightToCenter,
  resetInspectorSelection,
  syncCollapseAllFlag,
  syncThemeClass,
  toggleAllCollapsedTopics,
};
