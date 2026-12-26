import { mount } from 'svelte';

import '../src/styles/fonts.css';
import '../src/styles/base.css';
import '../src/styles/tailwind.css';

import { DEFAULT_LAYOUT_METRICS, TOOLTIP_CONFIG } from '../src/config/layout-config.ts';
import { DEFAULT_SETTINGS } from '../src/config/plugin-config.ts';
import { createPixiGraphEngine } from '../src/graph/create-pixi-graph-engine.ts';
import type { PixiGraphEngine } from '../src/graph/create-pixi-graph-engine.ts';
import { calculateGraphLayout } from '../src/layout/calculate-graph-layout.ts';
import { reconcileSelectedTarget } from '../src/model/find-roadmap-target.ts';
import {
  NONE_HIGHLIGHT_MODE,
  deriveHighlightModeForTarget,
  reconcileHighlightMode,
} from '../src/model/resolve-graph-highlight.ts';
import type {
  ComputedLayoutMetrics,
  RoadmapPluginSettings,
  SelectedTarget,
  VaultFolderOption,
} from '../src/model/roadmap-types.ts';
import { normalizeBasePathKey, setFolderVisibility } from '../src/model/topic-visibility.ts';
import { getAvailableThemes, getThemeById } from '../src/theme/theme-registry.ts';
import type { GraphTheme } from '../src/theme/theme-types.ts';
import SkillTreeApp from '../src/ui/SkillTreeApp.svelte';
import { createUiState } from '../src/ui/state/create-ui-state.svelte.ts';
import type { SkillTreeUiState } from '../src/ui/state/types.ts';

import { createPreviewActions } from './create-preview-actions.ts';
import { fetchPreviewConfig, fetchPreviewRoadmap } from './preview-api.ts';

async function startPreviewApp(): Promise<void> {
  const rootEl = document.getElementById('app');
  if (!rootEl) return;
  const activeRootEl = rootEl;

  const config = await fetchPreviewConfig();
  if (config.vaultError) {
    console.error('[preview] Vault read error:', config.vaultError);
    showVaultErrorBanner(config.vaultError);
  }
  const settings: RoadmapPluginSettings = {
    ...DEFAULT_SETTINGS,
    roadmapBasePath: config.defaultBasePath,
    folderVisibility: {},
  };

  let folderOptions: VaultFolderOption[] = config.folders;
  let layoutMetrics: ComputedLayoutMetrics = { ...DEFAULT_LAYOUT_METRICS };
  let hasInitializedCamera = false;
  let canvasWrapperEl: HTMLElement | null = null;
  let graphEngine: PixiGraphEngine | null = null;
  const collapsedTopics = new Set<string>();

  const initialTheme = getThemeById(settings.themeId);
  rootEl.classList.add('cyber-roadmap-view');
  syncThemeClass(rootEl, initialTheme);

  const uiState: SkillTreeUiState = createUiState(settings, initialTheme);

  let resolveCanvasReady!: (el: HTMLElement) => void;
  const canvasReadyPromise = new Promise<HTMLElement>(resolve => {
    resolveCanvasReady = resolve;
  });

  const host = createPreviewActions({
    getSettings: () => settings,
    getUiState: () => uiState,
    getGraphEngine: () => graphEngine,
    getFolderOptions: () => folderOptions,
    hasInitializedCamera: () => hasInitializedCamera,
    collapsedTopics,
    onCanvasReady: el => {
      canvasWrapperEl = el;
      resolveCanvasReady(el);
    },
    onSelectTarget: selectTarget,
    onClearHighlight: clearHighlight,
    onToggleAllTopics: toggleAllTopics,
    onRebuildGraph: rebuildGraph,
    onSyncCollapseFlags: syncCollapseFlags,
    onSwitchRootFolder: switchRootFolder,
    onUpdateTopicVisibility: updateTopicVisibility,
  });

  mount(SkillTreeApp, {
    target: rootEl,
    props: { ui: uiState, host },
  });

  const canvasWrapper = await canvasReadyPromise;
  graphEngine = createPixiGraphEngine({
    canvasWrapper,
    getLayoutMetrics: () => layoutMetrics,
    getScrollZoomStep: () => settings.scrollZoomStep,
    onCanvasClick: () => clearHighlight(),
    onSelectNode: target => handleGraphNodeSelect(target),
    onToggleCollapse: topicId => toggleTopicCollapse(topicId),
    onHoverNode: (type, id, event) => showTooltip(type, id, event),
    onMoveTooltip: event => moveTooltip(event),
    onLeaveNode: () => hideTooltip(),
  });
  await graphEngine.init();

  await reloadRoadmap(true);
  connectLiveReload();

  async function reloadRoadmap(isInitial: boolean): Promise<void> {
    const theme = getThemeById(settings.themeId);
    syncThemeClass(activeRootEl, theme);
    uiState.theme = theme;
    uiState.settings = { ...settings };
    uiState.drawerWidth = settings.drawerWidth;

    const result = await fetchPreviewRoadmap(settings);
    folderOptions = result.folders;
    uiState.data = result.data;
    uiState.isLoading = false;
    uiState.selectedTarget = reconcileSelectedTarget(result.data, uiState.selectedTarget);
    uiState.highlightMode = reconcileHighlightMode(result.data, uiState.highlightMode);
    uiState.reloadVersion++;

    syncCollapseFlags();
    rebuildGraph();

    if (isInitial || !hasInitializedCamera) {
      window.requestAnimationFrame(() => {
        graphEngine?.handleResize();
        graphEngine?.resetCamera({ animate: false });
        hasInitializedCamera = true;
      });
    }
  }

  function rebuildGraph(): void {
    const theme = getThemeById(settings.themeId);
    syncThemeClass(activeRootEl, theme);
    uiState.theme = theme;
    layoutMetrics = calculateGraphLayout(uiState.data, collapsedTopics, theme);

    graphEngine?.rebuild({
      data: uiState.data,
      layoutMetrics,
      selectedTarget: uiState.selectedTarget,
      collapsedTopics,
      highlightMode: uiState.highlightMode,
      theme,
    });
  }

  function syncGraphVisualState(): void {
    graphEngine?.syncVisualState({
      data: uiState.data,
      selectedTarget: uiState.selectedTarget,
      highlightMode: uiState.highlightMode,
      collapsedTopics,
      theme: getThemeById(settings.themeId),
    });
  }

  function handleGraphNodeSelect(target: SelectedTarget): void {
    const { highlightMode, selectedTarget } = uiState;
    const isSameSpotlightedTopic =
      target.type === 'topic' &&
      highlightMode.kind === 'topic' &&
      highlightMode.topicId === target.id &&
      selectedTarget.type === 'topic' &&
      selectedTarget.id === target.id;
    const isSameSpotlightedSection =
      target.type === 'section' &&
      highlightMode.kind === 'topic' &&
      selectedTarget.type === 'section' &&
      selectedTarget.id === target.id;
    const isSameSpotlightedQuest =
      target.type === 'quest' &&
      highlightMode.kind === 'quest' &&
      highlightMode.questId === target.id &&
      selectedTarget.type === 'quest' &&
      selectedTarget.id === target.id;

    if (isSameSpotlightedTopic || isSameSpotlightedSection || isSameSpotlightedQuest) {
      selectTarget({ type: 'center', id: 'center-2026' }, { resetTab: true });
      return;
    }

    selectTarget(target, { resetTab: true });
  }

  function clearHighlight(): void {
    const isAlreadyReset =
      uiState.highlightMode.kind === 'none' && uiState.selectedTarget.type === 'center';
    if (isAlreadyReset) return;

    uiState.highlightMode = NONE_HIGHLIGHT_MODE;
    uiState.selectedTarget = { type: 'center', id: 'center-2026' };
    uiState.inspectorTab = 'roadmap';
    uiState.activeNotePath = null;
    uiState.highlightedHeading = null;
    syncGraphVisualState();
  }

  function selectTarget(target: SelectedTarget, options?: { resetTab?: boolean }): void {
    uiState.selectedTarget = target;
    uiState.highlightMode = deriveHighlightModeForTarget(uiState.data, target);
    if (options?.resetTab) {
      uiState.inspectorTab = 'roadmap';
      uiState.activeNotePath = null;
      uiState.highlightedHeading = null;
    }

    uiState.isDrawerOpen = true;
    syncGraphVisualState();
  }

  function toggleTopicCollapse(topicId: string): void {
    if (collapsedTopics.has(topicId)) collapsedTopics.delete(topicId);
    else collapsedTopics.add(topicId);

    syncCollapseFlags();
    rebuildGraph();
  }

  function toggleAllTopics(): void {
    const collapsibleTopics = uiState.data.topics.filter(topic => topic.sections.length > 0);
    const areAllCollapsed =
      collapsibleTopics.length > 0 &&
      collapsibleTopics.every(topic => collapsedTopics.has(topic.id));

    if (areAllCollapsed) {
      collapsedTopics.clear();
    } else {
      collapsibleTopics.forEach(topic => collapsedTopics.add(topic.id));
    }

    syncCollapseFlags();
    rebuildGraph();
  }

  function syncCollapseFlags(): void {
    const collapsibleTopics = uiState.data.topics.filter(topic => topic.sections.length > 0);
    uiState.allCollapsed =
      collapsibleTopics.length > 0 &&
      collapsibleTopics.every(topic => collapsedTopics.has(topic.id));
  }

  async function switchRootFolder(folderPath: string): Promise<void> {
    const nextPath = normalizeBasePathKey(folderPath);
    settings.roadmapBasePath = nextPath;
    collapsedTopics.clear();
    hasInitializedCamera = false;
    uiState.activeOverlay = 'none';
    uiState.highlightMode = NONE_HIGHLIGHT_MODE;
    uiState.selectedTarget = { type: 'center', id: 'center-2026' };
    uiState.inspectorTab = 'roadmap';
    uiState.activeNotePath = null;
    uiState.highlightedHeading = null;
    uiState.isLoading = nextPath.length > 0;
    uiState.isDrawerOpen = nextPath.length > 0;
    uiState.settings = { ...settings };

    await reloadRoadmap(true);
  }

  async function updateTopicVisibility(folderName: string, isVisible: boolean): Promise<void> {
    const baseKey = normalizeBasePathKey(settings.roadmapBasePath);
    const next = setFolderVisibility({
      overrides: settings.folderVisibility[baseKey],
      folderName,
      isVisible,
    });

    if (next.hidden.length === 0 && next.shown.length === 0) {
      delete settings.folderVisibility[baseKey];
    } else {
      settings.folderVisibility[baseKey] = next;
    }

    await reloadRoadmap(false);
  }

  function showTooltip(type: SelectedTarget['type'], id: string, event: MouseEvent): void {
    const pos = computeTooltipPosition(canvasWrapperEl, event);
    uiState.tooltip = { visible: true, type, id, x: pos.x, y: pos.y };
  }

  function moveTooltip(event: MouseEvent): void {
    if (!uiState.tooltip.visible) return;
    const pos = computeTooltipPosition(canvasWrapperEl, event);
    uiState.tooltip.x = pos.x;
    uiState.tooltip.y = pos.y;
  }

  function hideTooltip(): void {
    if (!uiState.tooltip.visible) return;
    uiState.tooltip.visible = false;
  }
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

function syncThemeClass(rootEl: HTMLElement, activeTheme: GraphTheme): void {
  for (const candidate of getAvailableThemes()) {
    rootEl.classList.toggle(candidate.cssClass, candidate.id === activeTheme.id);
  }
}

function showVaultErrorBanner(message: string): void {
  const banner = document.createElement('div');
  banner.textContent = message;
  banner.style.cssText = [
    'position:fixed',
    'left:16px',
    'right:16px',
    'bottom:16px',
    'z-index:10000',
    'padding:10px 14px',
    'background:rgba(26,27,38,0.98)',
    'border:1px solid #f7768e',
    'color:#f7768e',
    'font-family:"JetBrains Mono",ui-monospace,monospace',
    'font-size:12px',
    'line-height:1.45',
  ].join(';');
  document.body.appendChild(banner);
}

function connectLiveReload(): void {
  const source = new EventSource('/api/events');
  source.addEventListener('reload', () => {
    window.location.reload();
  });
}

void startPreviewApp();

export { startPreviewApp };
