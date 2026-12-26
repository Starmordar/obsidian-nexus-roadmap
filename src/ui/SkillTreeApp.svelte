<script lang="ts">
  import { onMount } from 'svelte';

  import { normalizeBasePathKey } from '../model/topic-visibility.ts';

  import CanvasControls from './canvas/CanvasControls.svelte';
  import CanvasEmptyState from './canvas/CanvasEmptyState.svelte';
  import CanvasTooltip from './canvas/CanvasTooltip.svelte';
  import HudBar from './hud/HudBar.svelte';
  import QuickJumpPalette from './hud/QuickJumpPalette.svelte';
  import InspectorDrawer from './inspector/InspectorDrawer.svelte';
  import { registerAppShortcuts } from './state/register-app-shortcuts.ts';
  import type { SkillTreeUiActions, SkillTreeUiState } from './state/types.ts';
  import { setSkillTreeContext } from './state/ui-context.ts';

  interface Props {
    ui: SkillTreeUiState;
    actions: SkillTreeUiActions;
  }

  let { ui, actions }: Props = $props();

  setSkillTreeContext({
    get ui() {
      return ui;
    },
    get actions() {
      return actions;
    },
  });

  let rootEl: HTMLElement | undefined = $state();
  let canvasWrapperEl: HTMLElement | undefined = $state();
  let isResizingDrawer = $state(false);
  let isFolderMenuOpen = $state(false);
  let isQuickJumpOpen = $state(false);
  let isLegendOpen = $state(false);
  let folderOpenSignal = $state(0);
  let folderCloseSignal = $state(0);

  let hasActiveRoadmap = $derived(
    normalizeBasePathKey(ui.settings.roadmapBasePath).length > 0,
  );
  let isGraphEmpty = $derived(
    !ui.isLoading &&
      (!hasActiveRoadmap ||
        (ui.data.topics.length === 0 &&
          ui.data.hiddenTopics.length === 0 &&
          ui.data.sideQuests.length === 0)),
  );

  function openQuickJump() {
    if (!hasActiveRoadmap) return;
    if (isFolderMenuOpen) folderCloseSignal += 1;
    isLegendOpen = false;
    isQuickJumpOpen = true;
  }

  function closeQuickJump() {
    isQuickJumpOpen = false;
  }

  function openFolderMenu() {
    if (isQuickJumpOpen) isQuickJumpOpen = false;
    isLegendOpen = false;
    folderOpenSignal += 1;
  }

  function handleFolderMenuOpenChange(open: boolean) {
    isFolderMenuOpen = open;
    if (open) {
      isQuickJumpOpen = false;
      isLegendOpen = false;
    }
  }

  function toggleLegend() {
    isLegendOpen = !isLegendOpen;
  }

  function closeLegend() {
    isLegendOpen = false;
  }

  onMount(() => {
    if (!canvasWrapperEl) return;

    actions.onCanvasReady(canvasWrapperEl);

    const resizeObserver = new ResizeObserver(() => {
      actions.onCanvasResize();
    });
    resizeObserver.observe(canvasWrapperEl);

    const hostWin = rootEl?.ownerDocument.defaultView ?? window;
    const disposeShortcuts = registerAppShortcuts(hostWin, {
      getRootEl: () => rootEl,
      isFolderMenuOpen: () => isFolderMenuOpen,
      isQuickJumpOpen: () => isQuickJumpOpen,
      isLegendOpen: () => isLegendOpen,
      onOpenQuickJump: openQuickJump,
      onCloseQuickJump: closeQuickJump,
      onCloseLegend: closeLegend,
      onClearHighlight: actions.onClearHighlight,
    });

    return () => {
      resizeObserver.disconnect();
      disposeShortcuts();
    };
  });
</script>

<div
  bind:this={rootEl}
  class={[
    'relative flex flex-col w-full h-full overflow-hidden bg-cr-canvas [background-image:var(--cr-bg-canvas-gradient)] [background-size:100%_100%]',
    ui.theme.cssClass,
    isResizingDrawer && 'cr-resizing-drawer cursor-col-resize select-none',
  ]}
>
  <HudBar
    {hasActiveRoadmap}
    onFolderMenuOpenChange={handleFolderMenuOpenChange}
    {folderOpenSignal}
    {folderCloseSignal}
    {isQuickJumpOpen}
    onOpenQuickJump={openQuickJump}
  />

  <div class="relative flex-1 flex overflow-hidden min-h-0">
    <div
      bind:this={canvasWrapperEl}
      class={[
        'cr-canvas-wrapper relative flex-1 h-full overflow-hidden',
        (isGraphEmpty || ui.isLoading) && 'cr-canvas-empty',
      ]}
    >
      {#if ui.isLoading}
        <div
          class="relative z-10 w-full h-full flex items-center justify-center pointer-events-none"
          role="status"
          aria-live="polite"
        >
          <div class="inline-flex items-center gap-2.5 px-3.5 py-2 bg-cr-drawer/90 border border-cr-border font-cr-mono text-[11px] tracking-[0.12em] uppercase text-cr-muted">
            <span class="w-2 h-2 rounded-full bg-cr-accent animate-pulse" aria-hidden="true"></span>
            <span>Syncing roadmap...</span>
          </div>
        </div>
      {:else if isGraphEmpty}
        <CanvasEmptyState onOpenFolderPicker={openFolderMenu} />
      {:else}
        <CanvasTooltip suppressed={isQuickJumpOpen || isFolderMenuOpen || isLegendOpen} />
        <CanvasControls
          {isLegendOpen}
          onToggleLegend={toggleLegend}
          onCloseLegend={closeLegend}
        />
      {/if}
    </div>

    {#if hasActiveRoadmap}
      <InspectorDrawer
        {rootEl}
        onResizingChange={resizing => {
          isResizingDrawer = resizing;
        }}
      />
    {/if}
  </div>

  <QuickJumpPalette isOpen={isQuickJumpOpen && hasActiveRoadmap} onClose={closeQuickJump} />
</div>

<style>
  .cr-canvas-wrapper::before,
  .cr-canvas-wrapper::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 0;
  }

  .cr-canvas-wrapper::before {
    background-image: var(--cr-bg-canvas-pattern);
    background-size: var(--cr-bg-canvas-pattern-size);
  }

  .cr-canvas-wrapper::after {
    background-image: var(--cr-bg-canvas-scanlines, none);
  }

  .cr-canvas-empty :global(.cr-skill-canvas) {
    opacity: 0;
    pointer-events: none;
  }

  .cr-resizing-drawer :global(*) {
    cursor: col-resize !important;
  }
</style>
