import { Platform } from 'obsidian';
import type { App, EventRef, WorkspaceLeaf } from 'obsidian';

import { SKILL_TREE_VIEW_TYPE } from '../../config/plugin-config.ts';

interface SidebarFocusControllerOptions {
  app: App;
  leaf: WorkspaceLeaf;
  shouldCollapseLeft: () => boolean;
  shouldCollapseRight: () => boolean;
}

interface SidebarFocusController {
  sync: () => void;
  dispose: () => void;
}

/**
 * Automatically collapses Obsidian's left and/or right sidebars while this Skill Tree
 * leaf is active in the main workspace, and restores whichever ones were open when
 * switching back to another main-area note or closing the view.
 */
function createSidebarFocusController({
  app,
  leaf,
  shouldCollapseLeft,
  shouldCollapseRight,
}: SidebarFocusControllerOptions): SidebarFocusController {
  let isSkillTreeFocused = false;
  let wasLeftCollapsedByUs = false;
  let wasRightCollapsedByUs = false;
  let isDisposed = false;

  const activeLeafRef: EventRef = app.workspace.on('active-leaf-change', activeLeaf => {
    handleActiveLeafChange(activeLeaf);
  });

  app.workspace.onLayoutReady(() => {
    if (isDisposed) return;
    sync();
  });

  function sync() {
    if (isDisposed || Platform.isMobile) return;

    if (!shouldCollapseLeft()) restoreLeftIfCollapsedByUs();
    if (!shouldCollapseRight()) restoreRightIfCollapsedByUs();

    if (!shouldCollapseLeft() && !shouldCollapseRight()) {
      isSkillTreeFocused = false;
      return;
    }

    const activeMainLeaf = app.workspace.getMostRecentLeaf(app.workspace.rootSplit);
    if (activeMainLeaf === leaf && leaf.getRoot() === app.workspace.rootSplit) {
      isSkillTreeFocused = true;
      collapseConfiguredSidebars();
      return;
    }

    handleActiveLeafChange(activeMainLeaf);
  }

  function handleActiveLeafChange(activeLeaf: WorkspaceLeaf | null) {
    if (isDisposed || Platform.isMobile) return;
    if (!shouldCollapseLeft() && !shouldCollapseRight()) return;
    if (leaf.getRoot() !== app.workspace.rootSplit) return;

    if (activeLeaf === leaf) {
      if (isSkillTreeFocused) return;
      isSkillTreeFocused = true;
      collapseConfiguredSidebars();
      return;
    }

    // Ignore focus changes inside the left/right sidebars so manually reopening them works
    if (!activeLeaf || activeLeaf.getRoot() !== app.workspace.rootSplit) return;

    if (!isSkillTreeFocused) return;
    isSkillTreeFocused = false;

    if (activeLeaf.view.getViewType() === SKILL_TREE_VIEW_TYPE) {
      wasLeftCollapsedByUs = false;
      wasRightCollapsedByUs = false;
      return;
    }

    restoreAllCollapsedByUs();
  }

  function collapseConfiguredSidebars() {
    if (shouldCollapseLeft() && !app.workspace.leftSplit.collapsed) {
      wasLeftCollapsedByUs = true;
      app.workspace.leftSplit.collapse();
    }

    if (shouldCollapseRight() && !app.workspace.rightSplit.collapsed) {
      wasRightCollapsedByUs = true;
      app.workspace.rightSplit.collapse();
    }
  }

  function restoreLeftIfCollapsedByUs() {
    if (!wasLeftCollapsedByUs) return;
    wasLeftCollapsedByUs = false;
    app.workspace.leftSplit.expand();
  }

  function restoreRightIfCollapsedByUs() {
    if (!wasRightCollapsedByUs) return;
    wasRightCollapsedByUs = false;
    app.workspace.rightSplit.expand();
  }

  function restoreAllCollapsedByUs() {
    restoreLeftIfCollapsedByUs();
    restoreRightIfCollapsedByUs();
  }

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    app.workspace.offref(activeLeafRef);

    const activeMainLeaf = app.workspace.getMostRecentLeaf(app.workspace.rootSplit);
    const anotherSkillTreeActive =
      activeMainLeaf !== null &&
      activeMainLeaf !== leaf &&
      activeMainLeaf.view.getViewType() === SKILL_TREE_VIEW_TYPE;

    if (!anotherSkillTreeActive) {
      restoreAllCollapsedByUs();
    }
    isSkillTreeFocused = false;
    wasLeftCollapsedByUs = false;
    wasRightCollapsedByUs = false;
  }

  return { sync, dispose };
}

export { createSidebarFocusController };
export type { SidebarFocusController, SidebarFocusControllerOptions };
