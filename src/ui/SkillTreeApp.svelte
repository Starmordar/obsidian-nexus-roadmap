<script lang="ts">
  import { onMount } from 'svelte';

  import CanvasControls from './canvas/CanvasControls.svelte';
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
  let folderCloseSignal = $state(0);

  function openQuickJump() {
    if (isFolderMenuOpen) folderCloseSignal += 1;
    isQuickJumpOpen = true;
  }

  function closeQuickJump() {
    isQuickJumpOpen = false;
  }

  function handleFolderMenuOpenChange(open: boolean) {
    isFolderMenuOpen = open;
    if (open && isQuickJumpOpen) isQuickJumpOpen = false;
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
      onOpenQuickJump: openQuickJump,
      onCloseQuickJump: closeQuickJump,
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
    onFolderMenuOpenChange={handleFolderMenuOpenChange}
    {folderCloseSignal}
    {isQuickJumpOpen}
    onOpenQuickJump={openQuickJump}
  />

  <div class="relative flex-1 flex overflow-hidden min-h-0">
    <div bind:this={canvasWrapperEl} class="cr-canvas-wrapper relative flex-1 h-full overflow-hidden">
      <CanvasTooltip suppressed={isQuickJumpOpen || isFolderMenuOpen} />
      <CanvasControls />
    </div>

    <InspectorDrawer
      {rootEl}
      onResizingChange={resizing => {
        isResizingDrawer = resizing;
      }}
    />
  </div>

  <QuickJumpPalette isOpen={isQuickJumpOpen} onClose={closeQuickJump} />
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

  .cr-resizing-drawer :global(*) {
    cursor: col-resize !important;
  }
</style>
