import { Component, ItemView, MarkdownRenderer } from 'obsidian';
import type { WorkspaceLeaf } from 'obsidian';
import { mount, unmount } from 'svelte';

import {
  CAMERA_CONFIG,
  DEFAULT_LAYOUT_METRICS,
  TOOLTIP_CONFIG,
  VAULT_REFRESH_DEBOUNCE_MS,
} from '../config/layout-config.ts';
import { SKILL_TREE_VIEW_TYPE } from '../config/plugin-config.ts';
import { RIBBON_ICON_ID } from '../config/topic-icons.ts';
import { createPixiGraphEngine } from '../graph/create-pixi-graph-engine.ts';
import type { PixiGraphEngine } from '../graph/create-pixi-graph-engine.ts';
import { calculateGraphLayout } from '../layout/calculate-graph-layout.ts';
import { getTopicFocusBounds } from '../layout/get-topic-focus-bounds.ts';
import { findTopicById, reconcileSelectedTarget } from '../model/find-roadmap-target.ts';
import {
  NONE_HIGHLIGHT_MODE,
  deriveHighlightModeForTarget,
  reconcileHighlightMode,
} from '../model/resolve-graph-highlight.ts';
import type {
  ComputedLayoutMetrics,
  InspectorTab,
  RoadmapPluginHost,
  SelectedTarget,
} from '../model/roadmap-types.ts';
import {
  normalizeBasePathKey,
  setFolderVisibility,
} from '../model/topic-visibility.ts';
import { getAvailableThemes, getThemeById } from '../theme/theme-registry.ts';
import type { GraphTheme } from '../theme/theme-types.ts';
import SkillTreeApp from '../ui/SkillTreeApp.svelte';
import { createUiState } from '../ui/state/create-ui-state.svelte.ts';
import type { SkillTreeUiActions, SkillTreeUiState } from '../ui/state/types.ts';
import { listVaultFolderOptions } from '../vault/list-vault-folders.ts';
import { loadNotePreview } from '../vault/load-note-preview.ts';
import { loadVaultRoadmap } from '../vault/load-vault-roadmap.ts';
import { registerVaultSyncEvents } from '../vault/register-vault-sync.ts';

import { createSidebarFocusController } from './create-sidebar-focus-controller.ts';
import type { SidebarFocusController } from './create-sidebar-focus-controller.ts';

class SkillTreeView extends ItemView {
  private plugin: RoadmapPluginHost;
  private layoutMetrics: ComputedLayoutMetrics = { ...DEFAULT_LAYOUT_METRICS };
  private collapsedTopics = new Set<string>();
  private hasInitializedCamera = false;

  private uiState!: SkillTreeUiState;
  private mountedApp: Record<string, unknown> | null = null;
  private canvasWrapperEl: HTMLElement | null = null;
  private graphEngine: PixiGraphEngine | null = null;
  private sidebarFocusController: SidebarFocusController | null = null;

  private refreshTimer: number | null = null;
  private previewComponent: Component | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: RoadmapPluginHost) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return SKILL_TREE_VIEW_TYPE;
  }

  getDisplayText(): string {
    return 'Nexus Roadmap';
  }

  getIcon(): string {
    return RIBBON_ICON_ID;
  }

  async onOpen(): Promise<void> {
    const theme = this.getActiveTheme();
    this.contentEl.empty();
    this.contentEl.addClass('cyber-roadmap-view');
    this.syncThemeClass(theme);

    this.uiState = createUiState(this.plugin.settings, theme);
    const actions = this.createUiActions();

    let resolveCanvasReady!: (el: HTMLElement) => void;
    const canvasReadyPromise = new Promise<HTMLElement>(resolve => {
      resolveCanvasReady = resolve;
    });
    actions.onCanvasReady = el => {
      this.canvasWrapperEl = el;
      resolveCanvasReady(el);
    };

    this.mountedApp = mount(SkillTreeApp, {
      target: this.contentEl,
      props: {
        ui: this.uiState,
        actions,
      },
    });

    const canvasWrapper = await canvasReadyPromise;
    this.graphEngine = createPixiGraphEngine({
      canvasWrapper,
      getLayoutMetrics: () => this.layoutMetrics,
      getScrollZoomStep: () => this.plugin.settings.scrollZoomStep,
      onCanvasClick: () => this.clearHighlight(),
      onSelectNode: target => this.handleGraphNodeSelect(target),
      onToggleCollapse: topicId => this.toggleTopicCollapse(topicId),
      onHoverNode: (type, id, event) => this.showTooltip(type, id, event),
      onMoveTooltip: event => this.moveTooltip(event),
      onLeaveNode: () => this.hideTooltip(),
    });
    await this.graphEngine.init();

    this.sidebarFocusController = createSidebarFocusController({
      app: this.app,
      leaf: this.leaf,
      shouldCollapseLeft: () => this.plugin.settings.autoCollapseLeftSidebar,
      shouldCollapseRight: () => this.plugin.settings.autoCollapseRightSidebar,
    });

    registerVaultSyncEvents(this, {
      app: this.app,
      getSettings: () => this.plugin.settings,
      onRelevantChange: () => this.scheduleRefresh(),
    });

    await this.reloadFromVault(true);
  }

  async onClose(): Promise<void> {
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }

    this.disposePreviewComponent();
    this.sidebarFocusController?.dispose();
    this.sidebarFocusController = null;
    this.graphEngine?.destroy();
    this.graphEngine = null;
    this.canvasWrapperEl = null;

    if (this.mountedApp) {
      await unmount(this.mountedApp);
      this.mountedApp = null;
    }

    this.contentEl.empty();
  }

  public scheduleRefresh(): void {
    this.sidebarFocusController?.sync();

    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
    }

    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      void this.reloadFromVault(false);
    }, VAULT_REFRESH_DEBOUNCE_MS);
  }

  public async reloadFromVault(isInitial: boolean): Promise<void> {
    const theme = this.getActiveTheme();
    this.syncThemeClass(theme);
    this.uiState.theme = theme;
    this.uiState.settings = { ...this.plugin.settings };
    this.uiState.drawerWidth = this.plugin.settings.drawerWidth;

    const data = await loadVaultRoadmap(this.app, this.plugin.settings);
    this.uiState.data = data;
    this.uiState.isLoading = false;
    this.uiState.selectedTarget = reconcileSelectedTarget(data, this.uiState.selectedTarget);
    this.uiState.highlightMode = reconcileHighlightMode(data, this.uiState.highlightMode);
    this.uiState.reloadVersion++;

    this.syncCollapseFlags();
    this.rebuildGraph();

    if (isInitial || !this.hasInitializedCamera) {
      window.requestAnimationFrame(() => {
        this.graphEngine?.handleResize();
        this.graphEngine?.resetCamera({ animate: false });
        this.hasInitializedCamera = true;
      });
    }
  }

  private createUiActions(): SkillTreeUiActions {
    return {
      onCanvasReady: () => {},
      onSelectTarget: (target, options) => this.selectTarget(target, options),
      onSelectCore: () => {
        if (!normalizeBasePathKey(this.plugin.settings.roadmapBasePath)) return;
        this.selectTarget({ type: 'center', id: 'center-2026' }, { resetTab: true });
      },
      onToggleReviewFilter: () => {
        if (this.uiState.highlightMode.kind === 'review') {
          this.clearHighlight();
          return;
        }
        this.selectTarget({ type: 'reviews-log', id: 'reviews-log' }, { resetTab: true });
      },
      onOpenSideQuestsLog: () => {
        if (this.uiState.highlightMode.kind === 'outer-orbit') {
          this.clearHighlight();
          return;
        }
        this.selectTarget({ type: 'quests-log', id: 'quests-log' }, { resetTab: true });
      },
      onClearHighlight: () => this.clearHighlight(),
      onZoomIn: () => this.graphEngine?.zoomIn(),
      onZoomOut: () => this.graphEngine?.zoomOut(),
      onResetView: () => {
        this.clearHighlight();
        this.graphEngine?.resetCamera({ animate: true });
      },
      onToggleAllTopics: () => this.toggleAllTopics(),
      onOpenDrawer: () => {
        this.uiState.isDrawerOpen = true;
      },
      onCloseDrawer: () => {
        this.uiState.isDrawerOpen = false;
        this.disposePreviewComponent();
      },
      onDrawerWidthCommit: width => {
        this.uiState.drawerWidth = width;
        if (this.plugin.settings.drawerWidth === width) return;
        this.plugin.settings.drawerWidth = width;
        void this.plugin.saveSettings({ refresh: false });
      },
      onCanvasResize: () => {
        if (!this.hasInitializedCamera) {
          this.graphEngine?.handleResize();
          this.graphEngine?.resetCamera({ animate: false });
          return;
        }
        this.graphEngine?.handleResize();
      },
      onGetFolderOptions: () =>
        listVaultFolderOptions({
          app: this.app,
          roadmapFilename: this.plugin.settings.roadmapFilename,
          sideQuestsFolder: this.plugin.settings.sideQuestsFolder,
          activeBasePath: this.plugin.settings.roadmapBasePath,
        }),
      onSwitchRootFolder: folderPath => {
        void this.switchRootFolder(folderPath);
      },
      onSetTopicVisibility: (folderName, isVisible) => {
        void this.updateTopicVisibility(folderName, isVisible);
      },
      onExpandTopic: topicId => {
        if (!this.collapsedTopics.delete(topicId)) return;
        this.syncCollapseFlags();
        this.rebuildGraph();
      },
      onFocusNode: (x, y, scale) => {
        window.requestAnimationFrame(() => {
          this.graphEngine?.handleResize();
          this.graphEngine?.focusOn(x, y, scale);
        });
      },
      onFocusTopic: topicId => {
        const topic = findTopicById(this.uiState.data, topicId);
        if (!topic) return;

        const bounds = getTopicFocusBounds(topic, this.collapsedTopics.has(topicId));
        window.requestAnimationFrame(() => {
          this.graphEngine?.handleResize();
          this.graphEngine?.focusBounds(bounds, {
            maxScale: CAMERA_CONFIG.defaultFocusScale,
          });
        });
      },
      onOpenLink: (linkTarget, sourcePath, newLeaf) => {
        void this.app.workspace.openLinkText(linkTarget, sourcePath, newLeaf);
      },
      onSetInspectorTab: (tab: InspectorTab, activeNotePath?: string | null) => {
        this.uiState.inspectorTab = tab;
        if (activeNotePath !== undefined) {
          this.uiState.activeNotePath = activeNotePath;
        }
        if (tab !== 'notes') {
          this.disposePreviewComponent();
        }
      },
      onSelectPreviewNote: (notePath, heading) => {
        this.uiState.activeNotePath = notePath;
        this.uiState.highlightedHeading = heading ?? null;
      },
      onToggleDenseItem: key => {
        if (this.uiState.expandedDenseItems[key]) {
          delete this.uiState.expandedDenseItems[key];
        } else {
          this.uiState.expandedDenseItems[key] = true;
        }
      },
      loadPreview: options => loadNotePreview({ app: this.app, ...options }),
      renderMarkdown: async ({ markdown, containerEl, sourcePath }) => {
        const component = this.resetPreviewComponent();
        await MarkdownRenderer.render(this.app, markdown, containerEl, sourcePath, component);
      },
    };
  }

  private async switchRootFolder(folderPath: string): Promise<void> {
    const nextPath = normalizeBasePathKey(folderPath);
    this.plugin.settings.roadmapBasePath = nextPath;
    this.collapsedTopics.clear();
    this.hasInitializedCamera = false;
    this.uiState.highlightMode = NONE_HIGHLIGHT_MODE;
    this.uiState.selectedTarget = { type: 'center', id: 'center-2026' };
    this.uiState.inspectorTab = 'roadmap';
    this.uiState.activeNotePath = null;
    this.uiState.highlightedHeading = null;
    this.uiState.isLoading = nextPath.length > 0;
    this.uiState.isDrawerOpen = nextPath.length > 0;
    this.uiState.settings = { ...this.plugin.settings };
    this.disposePreviewComponent();

    await this.plugin.saveSettings();
  }

  private async updateTopicVisibility(folderName: string, isVisible: boolean): Promise<void> {
    const baseKey = normalizeBasePathKey(this.plugin.settings.roadmapBasePath);
    const current = this.plugin.settings.folderVisibility[baseKey];
    const next = setFolderVisibility({
      overrides: current,
      folderName,
      isVisible,
    });

    if (next.hidden.length === 0 && next.shown.length === 0) {
      delete this.plugin.settings.folderVisibility[baseKey];
    } else {
      this.plugin.settings.folderVisibility[baseKey] = next;
    }

    await this.plugin.saveSettings();
  }

  private rebuildGraph(): void {
    const theme = this.getActiveTheme();
    this.syncThemeClass(theme);
    this.uiState.theme = theme;
    this.layoutMetrics = calculateGraphLayout(this.uiState.data, this.collapsedTopics, theme);

    this.graphEngine?.rebuild({
      data: this.uiState.data,
      layoutMetrics: this.layoutMetrics,
      selectedTarget: this.uiState.selectedTarget,
      collapsedTopics: this.collapsedTopics,
      highlightMode: this.uiState.highlightMode,
      theme,
    });
  }

  private syncGraphVisualState(): void {
    this.graphEngine?.syncVisualState({
      data: this.uiState.data,
      selectedTarget: this.uiState.selectedTarget,
      highlightMode: this.uiState.highlightMode,
      collapsedTopics: this.collapsedTopics,
      theme: this.getActiveTheme(),
    });
  }

  private handleGraphNodeSelect(target: SelectedTarget): void {
    const { highlightMode, selectedTarget } = this.uiState;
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
      this.selectTarget({ type: 'center', id: 'center-2026' }, { resetTab: true });
      return;
    }

    this.selectTarget(target, { resetTab: true });
  }

  private clearHighlight(): void {
    const isAlreadyReset =
      this.uiState.highlightMode.kind === 'none' &&
      this.uiState.selectedTarget.type === 'center';
    if (isAlreadyReset) return;

    this.uiState.highlightMode = NONE_HIGHLIGHT_MODE;
    this.uiState.selectedTarget = { type: 'center', id: 'center-2026' };
    this.uiState.inspectorTab = 'roadmap';
    this.uiState.activeNotePath = null;
    this.uiState.highlightedHeading = null;
    this.disposePreviewComponent();
    this.syncGraphVisualState();
  }

  private selectTarget(target: SelectedTarget, options?: { resetTab?: boolean }): void {
    this.uiState.selectedTarget = target;
    this.uiState.highlightMode = deriveHighlightModeForTarget(this.uiState.data, target);
    if (options?.resetTab) {
      this.uiState.inspectorTab = 'roadmap';
      this.uiState.activeNotePath = null;
      this.uiState.highlightedHeading = null;
      this.disposePreviewComponent();
    }

    this.uiState.isDrawerOpen = true;
    this.syncGraphVisualState();
  }

  private toggleTopicCollapse(topicId: string): void {
    if (this.collapsedTopics.has(topicId)) this.collapsedTopics.delete(topicId);
    else this.collapsedTopics.add(topicId);

    this.syncCollapseFlags();
    this.rebuildGraph();
  }

  private toggleAllTopics(): void {
    const collapsibleTopics = this.uiState.data.topics.filter(
      topic => topic.sections.length > 0,
    );
    const areAllCollapsed =
      collapsibleTopics.length > 0 &&
      collapsibleTopics.every(topic => this.collapsedTopics.has(topic.id));

    if (areAllCollapsed) {
      this.collapsedTopics.clear();
    } else {
      collapsibleTopics.forEach(topic => this.collapsedTopics.add(topic.id));
    }

    this.syncCollapseFlags();
    this.rebuildGraph();
  }

  private syncCollapseFlags(): void {
    const collapsibleTopics = this.uiState.data.topics.filter(
      topic => topic.sections.length > 0,
    );
    this.uiState.allCollapsed =
      collapsibleTopics.length > 0 &&
      collapsibleTopics.every(topic => this.collapsedTopics.has(topic.id));
  }

  private showTooltip(type: SelectedTarget['type'], id: string, event: MouseEvent): void {
    const pos = this.computeTooltipPosition(event);
    this.uiState.tooltip = {
      visible: true,
      type,
      id,
      x: pos.x,
      y: pos.y,
    };
  }

  private moveTooltip(event: MouseEvent): void {
    if (!this.uiState.tooltip.visible) return;
    const pos = this.computeTooltipPosition(event);
    this.uiState.tooltip.x = pos.x;
    this.uiState.tooltip.y = pos.y;
  }

  private hideTooltip(): void {
    if (!this.uiState.tooltip.visible) return;
    this.uiState.tooltip.visible = false;
  }

  private computeTooltipPosition(event: MouseEvent): { x: number; y: number } {
    if (!this.canvasWrapperEl) return { x: 0, y: 0 };

    const rect = this.canvasWrapperEl.getBoundingClientRect();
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

  private getActiveTheme(): GraphTheme {
    return getThemeById(this.plugin.settings.themeId);
  }

  private syncThemeClass(activeTheme: GraphTheme): void {
    for (const candidate of getAvailableThemes()) {
      const isMatch = candidate.id === activeTheme.id;
      this.contentEl.classList.toggle(candidate.cssClass, isMatch);
    }
  }

  private resetPreviewComponent(): Component {
    this.disposePreviewComponent();
    const next = new Component();
    this.addChild(next);
    this.previewComponent = next;

    return next;
  }

  private disposePreviewComponent(): void {
    if (!this.previewComponent) return;
    this.removeChild(this.previewComponent);
    this.previewComponent = null;
  }
}

export { SkillTreeView };
