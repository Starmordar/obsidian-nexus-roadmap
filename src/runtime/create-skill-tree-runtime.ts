import { mount, unmount } from 'svelte';

import { reconcileSelectedTarget } from '../model/find-roadmap-target.ts';
import { reconcileHighlightMode } from '../model/resolve-graph-highlight.ts';
import type { SelectedTarget } from '../model/roadmap-types.ts';
import { getThemeById } from '../theme/theme-registry.ts';
import SkillTreeApp from '../ui/SkillTreeApp.svelte';
import { createUiState } from '../ui/state/create-ui-state.svelte.ts';
import type { SkillTreeUiState } from '../ui/state/types.ts';

import { buildHostActions } from './build-host-actions.ts';
import {
  applySelectedTarget,
  isSameSpotlightedTarget,
  resetHighlightToCenter,
  syncCollapseAllFlag,
  syncThemeClass,
  toggleAllCollapsedTopics,
} from './graph-interaction-helpers.ts';
import { observePreviewHeadingScroll } from './observe-heading-scroll.ts';
import { createRuntimeGraphController } from './runtime-graph-controller.ts';
import {
  applyRootFolderSwitch,
  applyTopicVisibilityUpdate,
} from './runtime-settings-actions.ts';
import type { CreateSkillTreeRuntimeOptions, SkillTreeRuntime } from './runtime-types.ts';

function createSkillTreeRuntime({ containerEl, adapter }: CreateSkillTreeRuntimeOptions): SkillTreeRuntime {
  const collapsedTopics = new Set<string>();
  let uiState: SkillTreeUiState | null = null;
  let mountedApp: Record<string, unknown> | null = null;
  let stopHeadingObserver: (() => void) | null = null;

  const graph = createRuntimeGraphController({
    containerEl,
    adapter,
    collapsedTopics,
    getUiState: () => uiState,
    onCanvasClick: clearHighlight,
    onSelectNode: target => {
      if (!uiState) return;
      const isSame = isSameSpotlightedTarget(uiState, target);
      selectTarget(isSame ? { type: 'center', id: 'center-2026' } : target, { resetTab: true });
    },
    onToggleCollapse: topicId => {
      if (!uiState) return;
      if (collapsedTopics.has(topicId)) collapsedTopics.delete(topicId);
      else collapsedTopics.add(topicId);
      syncCollapseAllFlag(uiState, collapsedTopics);
      graph.rebuild();
    },
  });

  async function mountRuntime(): Promise<void> {
    const settings = adapter.getSettings();
    const theme = getThemeById(settings.themeId);
    containerEl.replaceChildren();
    containerEl.classList.add('cyber-roadmap-view');
    syncThemeClass(containerEl, theme);

    const activeUiState = createUiState(settings, theme);
    uiState = activeUiState;

    let resolveCanvasReady: ((el: HTMLElement) => void) | null = null;
    const canvasReadyPromise = new Promise<HTMLElement>(resolve => {
      resolveCanvasReady = resolve;
    });

    const host = buildHostActions({
      adapter,
      getUiState: () => activeUiState,
      getGraphEngine: () => graph.getEngine(),
      hasInitializedCamera: () => graph.hasInitializedCamera(),
      collapsedTopics,
      onCanvasReady: el => resolveCanvasReady?.(el),
      onSelectTarget: selectTarget,
      onClearHighlight: clearHighlight,
      onToggleAllTopics: () => {
        toggleAllCollapsedTopics(activeUiState, collapsedTopics);
        graph.rebuild();
      },
      onExpandTopic: topicId => {
        if (!collapsedTopics.delete(topicId)) return;
        syncCollapseAllFlag(activeUiState, collapsedTopics);
        graph.rebuild();
      },
      onSwitchRootFolder: folderPath =>
        applyRootFolderSwitch({
          adapter,
          uiState: activeUiState,
          collapsedTopics,
          folderPath,
          onResetCameraFlag: graph.resetCameraFlag,
        }),
      onSetTopicVisibility: (folderName, isVisible) =>
        applyTopicVisibilityUpdate({ adapter, folderName, isVisible }),
    });

    mountedApp = mount(SkillTreeApp, { target: containerEl, props: { ui: activeUiState, host } });
    stopHeadingObserver = observePreviewHeadingScroll(containerEl);
    await graph.init(await canvasReadyPromise);
    await reload(true);
  }

  async function reload(isInitial = false): Promise<void> {
    if (!uiState) return;
    const settings = adapter.getSettings();
    const theme = getThemeById(settings.themeId);
    syncThemeClass(containerEl, theme);
    Object.assign(uiState, { theme, settings: { ...settings }, drawerWidth: settings.drawerWidth });

    const data = await adapter.loadRoadmap();
    uiState.data = data;
    uiState.isLoading = false;
    uiState.selectedTarget = reconcileSelectedTarget(data, uiState.selectedTarget);
    uiState.highlightMode = reconcileHighlightMode(data, uiState.highlightMode);
    uiState.reloadVersion++;

    syncCollapseAllFlag(uiState, collapsedTopics);
    graph.rebuild();
    graph.fitInitialCamera(isInitial);
  }

  async function destroy(): Promise<void> {
    stopHeadingObserver?.();
    stopHeadingObserver = null;
    adapter.onDisposePreview?.();
    graph.destroy();
    if (mountedApp) await unmount(mountedApp);
    mountedApp = null;
    uiState = null;
    containerEl.replaceChildren();
  }

  function selectTarget(target: SelectedTarget, options?: { resetTab?: boolean }): void {
    if (!uiState) return;
    applySelectedTarget({ uiState, target, resetTab: options?.resetTab, onDisposePreview: adapter.onDisposePreview });
    graph.syncVisualState();
  }

  function clearHighlight(): void {
    if (!uiState || !resetHighlightToCenter(uiState, adapter.onDisposePreview)) return;
    graph.syncVisualState();
  }

  return { mount: mountRuntime, reload, destroy };
}

export { createSkillTreeRuntime };
