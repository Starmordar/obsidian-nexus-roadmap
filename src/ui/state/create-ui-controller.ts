import type { InspectorTab } from '../../model/roadmap-types.ts';
import { normalizeBasePathKey } from '../../model/topic-visibility.ts';

import { createInitialUiState } from './create-initial-ui-state.ts';
import { createNavigationActions } from './create-navigation-actions.ts';
import type {
  OverlayKind,
  SkillTreeUiController,
  SkillTreeUiState,
  UiControllerHost,
} from './types.ts';

interface CreateUiControllerOptions {
  ui: SkillTreeUiState;
  host: UiControllerHost;
}

/**
 * Pure UI state controller owning mutually-exclusive overlays, drawer and
 * inspector transitions, and composite navigation commands across the UI-host seam.
 */
function createUiController({ ui, host }: CreateUiControllerOptions): SkillTreeUiController {
  function hasActiveRoadmap(): boolean {
    return normalizeBasePathKey(ui.settings.roadmapBasePath).length > 0;
  }

  function openOverlay(overlay: OverlayKind): void {
    if (overlay === 'quick-jump' && !hasActiveRoadmap()) return;
    ui.activeOverlay = overlay;
  }

  function closeOverlay(overlay?: OverlayKind): void {
    if (overlay && ui.activeOverlay !== overlay) return;
    ui.activeOverlay = 'none';
  }

  function toggleOverlay(overlay: OverlayKind): void {
    if (ui.activeOverlay === overlay) {
      ui.activeOverlay = 'none';
      return;
    }

    openOverlay(overlay);
  }

  function openDrawer(): void {
    ui.isDrawerOpen = true;
  }

  function closeDrawer(): void {
    ui.isDrawerOpen = false;
    host.onDisposePreview?.();
  }

  function toggleDrawer(): void {
    if (ui.isDrawerOpen) closeDrawer();
    else openDrawer();
  }

  function setInspectorTab(tab: InspectorTab, activeNotePath?: string | null): void {
    const wasNotesTab = ui.inspectorTab === 'notes';
    ui.inspectorTab = tab;
    if (activeNotePath !== undefined) {
      ui.activeNotePath = activeNotePath;
    }
    if (wasNotesTab && tab !== 'notes') {
      host.onDisposePreview?.();
    }
  }

  function openNotesTab(fallbackNotePath?: string | null): void {
    const nextNotePath =
      !ui.activeNotePath && fallbackNotePath ? fallbackNotePath : undefined;
    setInspectorTab('notes', nextNotePath);
  }

  function selectPreviewNote(notePath: string | null, heading?: string | null): void {
    ui.activeNotePath = notePath;
    ui.highlightedHeading = heading ?? null;
  }

  function previewNote(notePath: string | null, heading?: string | null): void {
    selectPreviewNote(notePath || null, heading || null);
    setInspectorTab('notes');
  }

  function toggleDenseItem(key: string): void {
    if (ui.expandedDenseItems[key]) {
      delete ui.expandedDenseItems[key];
      return;
    }

    ui.expandedDenseItems[key] = true;
  }

  const navigation = createNavigationActions({
    ui,
    host,
    hasActiveRoadmap,
    onPreviewNote: previewNote,
  });

  return {
    openOverlay,
    closeOverlay,
    toggleOverlay,
    openDrawer,
    closeDrawer,
    toggleDrawer,
    setInspectorTab,
    openNotesTab,
    selectPreviewNote,
    previewNote,
    toggleDenseItem,
    ...navigation,
  };
}

export { createInitialUiState, createUiController };
export type { CreateUiControllerOptions };
