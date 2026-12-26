<script lang="ts">
  import { onDestroy } from 'svelte';

  import { DRAWER_RESIZE_CONFIG } from '../../config/layout-config.ts';
  import {
    findQuestById,
    findSectionById,
    findTopicById,
  } from '../../model/find-roadmap-target.ts';

  import { getSkillTreeContext } from '../state/ui-context.ts';

  import CenterInspector from './views/CenterInspector.svelte';
  import ReviewsLog from './views/ReviewsLog.svelte';
  import SectionInspector from './views/SectionInspector.svelte';
  import SideQuestInspector from './views/SideQuestInspector.svelte';
  import SideQuestsLog from './views/SideQuestsLog.svelte';
  import TopicInspector from './views/TopicInspector.svelte';

  interface Props {
    rootEl?: HTMLElement;
    onResizingChange?: (isResizing: boolean) => void;
  }

  let { rootEl, onResizingChange }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let drawerEl: HTMLElement | undefined = $state();
  let preferredWidth = $state(DRAWER_RESIZE_CONFIG.defaultWidth);
  let dragWidth = $state<number | null>(null);
  let workspaceWidth = $state(0);
  let hasManualWidth = $state(false);
  let activeResizeCleanup: (() => void) | null = null;

  $effect(() => {
    preferredWidth = Math.max(
      DRAWER_RESIZE_CONFIG.minWidth,
      Math.round(ui.drawerWidth || DRAWER_RESIZE_CONFIG.defaultWidth),
    );
  });

  $effect(() => {
    if (!rootEl) return;
    workspaceWidth = rootEl.clientWidth;

    const observer = new ResizeObserver(() => {
      workspaceWidth = rootEl.clientWidth;
    });
    observer.observe(rootEl);

    return () => observer.disconnect();
  });

  onDestroy(() => {
    activeResizeCleanup?.();
  });

  let displayedWidth = $derived.by(() => {
    if (dragWidth !== null) return dragWidth;
    const baseWidth = clampResponsiveWidth(preferredWidth, workspaceWidth, hasManualWidth);
    return clampDrawerWidth(baseWidth, workspaceWidth);
  });

  let resolvedTopic = $derived(
    ui.selectedTarget.type === 'topic'
      ? findTopicById(ui.data, ui.selectedTarget.id)
      : null,
  );
  let resolvedSection = $derived(
    ui.selectedTarget.type === 'section'
      ? findSectionById(ui.data, ui.selectedTarget.id)
      : null,
  );
  let resolvedQuest = $derived(
    ui.selectedTarget.type === 'quest'
      ? findQuestById(ui.data, ui.selectedTarget.id)
      : null,
  );

  function clampResponsiveWidth(
    requestedWidth: number,
    viewportWidth: number,
    allowWideOverride: boolean,
  ): number {
    if (allowWideOverride || viewportWidth <= 0) return requestedWidth;
    const { minWidth, responsiveMaxRatio } = DRAWER_RESIZE_CONFIG;
    const responsiveCap = Math.max(minWidth, Math.floor(viewportWidth * responsiveMaxRatio));
    return Math.min(requestedWidth, responsiveCap);
  }

  function clampDrawerWidth(requestedWidth: number, viewportWidth: number): number {
    const { minWidth, maxWorkspaceRatio, minCanvasWidth } = DRAWER_RESIZE_CONFIG;
    if (viewportWidth <= 0) return Math.max(minWidth, Math.round(requestedWidth));

    const maxByRatio = Math.floor(viewportWidth * maxWorkspaceRatio);
    const maxByCanvas = viewportWidth - minCanvasWidth;
    const maxWidth = Math.max(minWidth, Math.min(maxByRatio, maxByCanvas));

    return Math.max(minWidth, Math.min(maxWidth, Math.round(requestedWidth)));
  }

  function handleResizerMouseDown(event: MouseEvent) {
    if (event.button !== 0 || !drawerEl) return;
    event.preventDefault();

    const hostWin = drawerEl.ownerDocument.defaultView ?? window;
    const startX = event.clientX;
    const startWidth = drawerEl.getBoundingClientRect().width;
    let pendingWidth = Math.round(startWidth);

    dragWidth = pendingWidth;
    onResizingChange?.(true);

    function handleMove(moveEvent: MouseEvent) {
      const deltaX = startX - moveEvent.clientX;
      pendingWidth = clampDrawerWidth(startWidth + deltaX, rootEl?.clientWidth ?? 0);
      dragWidth = pendingWidth;
    }

    function cleanup() {
      hostWin.removeEventListener('mousemove', handleMove);
      hostWin.removeEventListener('mouseup', handleUp);
      activeResizeCleanup = null;
      dragWidth = null;
      onResizingChange?.(false);
    }

    function handleUp() {
      hasManualWidth = true;
      preferredWidth = pendingWidth;
      cleanup();
      actions.onDrawerWidthCommit(pendingWidth);
    }

    activeResizeCleanup?.();
    activeResizeCleanup = cleanup;
    hostWin.addEventListener('mousemove', handleMove);
    hostWin.addEventListener('mouseup', handleUp);
  }

  function handleResizerDoubleClick() {
    hasManualWidth = false;
    const resetWidth = clampDrawerWidth(
      DRAWER_RESIZE_CONFIG.defaultWidth,
      rootEl?.clientWidth ?? 0,
    );
    preferredWidth = resetWidth;
    actions.onDrawerWidthCommit(resetWidth);
  }
</script>

<aside
  bind:this={drawerEl}
  class={[
    'relative bg-cr-drawer border-l border-cr-border shadow-[-8px_0_32px_rgba(0,0,0,0.48)] w-[440px] max-w-[78%] min-w-[300px] shrink-0 flex flex-col h-full z-25',
    !ui.isDrawerOpen && 'hidden!',
  ]}
  style="width: {displayedWidth}px;"
>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="cr-drawer-resizer absolute top-0 bottom-0 -left-1 w-2 cursor-col-resize z-30 flex items-center justify-center"
    role="separator"
    aria-orientation="vertical"
    aria-label="Resize inspector drawer"
    title="Drag to resize · Double-click to reset"
    onmousedown={handleResizerMouseDown}
    ondblclick={handleResizerDoubleClick}
  >
    <span class="cr-drawer-grip" aria-hidden="true"></span>
  </div>

  {#if ui.isDrawerOpen}
    {#if ui.selectedTarget.type === 'topic' && resolvedTopic}
      <TopicInspector topic={resolvedTopic} />
    {:else if ui.selectedTarget.type === 'section' && resolvedSection}
      <SectionInspector topic={resolvedSection.topic} section={resolvedSection.section} />
    {:else if ui.selectedTarget.type === 'quest' && resolvedQuest}
      <SideQuestInspector quest={resolvedQuest} />
    {:else if ui.selectedTarget.type === 'quests-log'}
      <SideQuestsLog />
    {:else if ui.selectedTarget.type === 'reviews-log'}
      <ReviewsLog />
    {:else}
      <CenterInspector />
    {/if}
  {/if}
</aside>

<style>
  .cr-drawer-resizer::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 3px;
    width: 2px;
    background: transparent;
    transition: background-color 0.14s ease, box-shadow 0.14s ease;
  }

  .cr-drawer-grip {
    position: relative;
    z-index: 1;
    width: 3px;
    height: 36px;
    border-radius: 2px;
    background: var(--cr-border-muted);
    opacity: 0.72;
    transition: background-color 0.14s ease, box-shadow 0.14s ease, opacity 0.14s ease, height 0.14s ease;
  }

  .cr-drawer-resizer:hover .cr-drawer-grip,
  :global(.cr-resizing-drawer) .cr-drawer-grip {
    height: 52px;
    opacity: 1;
    background: var(--cr-accent);
    box-shadow: 0 0 8px rgba(var(--cr-accent-rgb), 0.7);
  }

  .cr-drawer-resizer:hover::after,
  :global(.cr-resizing-drawer) .cr-drawer-resizer::after {
    background: var(--cr-accent);
    box-shadow: 0 0 8px rgba(var(--cr-accent-rgb), 0.55);
  }
</style>
