<script lang="ts">
  import { onMount } from 'svelte';

  import CanvasControls from './canvas/CanvasControls.svelte';
  import CanvasTooltip from './canvas/CanvasTooltip.svelte';
  import HudBar from './hud/HudBar.svelte';
  import InspectorDrawer from './inspector/InspectorDrawer.svelte';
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

  onMount(() => {
    if (!canvasWrapperEl) return;

    actions.onCanvasReady(canvasWrapperEl);

    const resizeObserver = new ResizeObserver(() => {
      actions.onCanvasResize();
    });
    resizeObserver.observe(canvasWrapperEl);

    const hostWin = rootEl?.ownerDocument.defaultView ?? window;
    function handleWindowKeydown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (!rootEl?.isConnected) return;
      if (isFolderMenuOpen) return;
      if (isEditableElement(event.target)) return;

      actions.onClearHighlight();
    }

    hostWin.addEventListener('keydown', handleWindowKeydown);

    return () => {
      resizeObserver.disconnect();
      hostWin.removeEventListener('keydown', handleWindowKeydown);
    };
  });

  function isEditableElement(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;

    return (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable
    );
  }
</script>

<div
  bind:this={rootEl}
  class={[
    'flex flex-col w-full h-full overflow-hidden bg-cr-canvas [background-image:var(--cr-bg-canvas-gradient)] [background-size:100%_100%]',
    ui.theme.cssClass,
    isResizingDrawer && 'cr-resizing-drawer cursor-col-resize select-none',
  ]}
>
  <HudBar
    onFolderMenuOpenChange={open => {
      isFolderMenuOpen = open;
    }}
  />

  <div class="relative flex-1 flex overflow-hidden min-h-0">
    <div bind:this={canvasWrapperEl} class="cr-canvas-wrapper relative flex-1 h-full overflow-hidden">
      <CanvasTooltip />
      <CanvasControls />
    </div>

    <InspectorDrawer
      {rootEl}
      onResizingChange={resizing => {
        isResizingDrawer = resizing;
      }}
    />
  </div>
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
