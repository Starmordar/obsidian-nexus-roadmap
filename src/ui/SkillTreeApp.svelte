<script lang="ts">
  import { normalizeBasePathKey } from '../model/topic-visibility.ts';

  import { appShortcuts } from './attachments/app-shortcuts.ts';
  import { observeCanvasHost } from './attachments/resize-observer.ts';
  import CanvasControls from './canvas/CanvasControls.svelte';
  import CanvasEmptyState from './canvas/CanvasEmptyState.svelte';
  import CanvasTooltip from './canvas/CanvasTooltip.svelte';
  import HudBar from './hud/HudBar.svelte';
  import InspectorDrawer from './inspector/InspectorDrawer.svelte';
  import QuickJumpDialog from './quick-jump/QuickJumpDialog.svelte';
  import { getPlatformShortcuts } from './shared/platform.ts';
  import { createUiController } from './state/create-ui-controller.ts';
  import type { SkillTreeHostActions, SkillTreeUiState } from './state/types.ts';
  import { setSkillTreeContext } from './state/ui-context.ts';

  interface Props {
    ui: SkillTreeUiState;
    host: SkillTreeHostActions;
  }

  let { ui, host }: Props = $props();

  const browserIsMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
  let controller = $derived(createUiController({ ui, host }));
  let shortcuts = $derived(getPlatformShortcuts(host.isMac ?? browserIsMac));

  setSkillTreeContext({
    get ui() {
      return ui;
    },
    get controller() {
      return controller;
    },
    get host() {
      return host;
    },
    get shortcuts() {
      return shortcuts;
    },
  });

  let isResizingDrawer = $state(false);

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
</script>

<div
  {@attach appShortcuts({
    getActiveOverlay: () => ui.activeOverlay,
    onOpenQuickJump: () => controller.openOverlay('quick-jump'),
    onToggleQuickJump: () => controller.toggleOverlay('quick-jump'),
    onCloseOverlay: () => controller.closeOverlay(),
    onClearHighlight: () => host.onClearHighlight(),
  })}
  class={[
    'relative flex flex-col w-full h-full overflow-hidden bg-cr-canvas [background-image:var(--cr-bg-canvas-gradient)] [background-size:100%_100%]',
    ui.theme.cssClass,
    isResizingDrawer && 'cr-resizing-drawer cursor-col-resize select-none',
  ]}
>
  <HudBar {hasActiveRoadmap} />

  <div class="relative flex-1 flex overflow-hidden min-h-0">
    <div
      {@attach observeCanvasHost(
        el => host.onCanvasReady(el),
        () => host.onCanvasResize(),
      )}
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
        <CanvasEmptyState />
      {:else}
        <CanvasTooltip />
        <CanvasControls />
      {/if}
    </div>

    {#if hasActiveRoadmap}
      <InspectorDrawer
        onResizingChange={resizing => {
          isResizingDrawer = resizing;
        }}
      />
    {/if}
  </div>

  {#if ui.activeOverlay === 'quick-jump' && hasActiveRoadmap}
    <QuickJumpDialog />
  {/if}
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
