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
  let currentWidth = $state(DRAWER_RESIZE_CONFIG.defaultWidth);
  let activeResizeCleanup: (() => void) | null = null;

  $effect(() => {
    currentWidth = Math.max(
      DRAWER_RESIZE_CONFIG.minWidth,
      Math.round(ui.drawerWidth || DRAWER_RESIZE_CONFIG.defaultWidth),
    );
  });

  onDestroy(() => {
    activeResizeCleanup?.();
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

  function clampDrawerWidth(requestedWidth: number, workspaceWidth: number): number {
    const { minWidth, maxWorkspaceRatio, minCanvasWidth } = DRAWER_RESIZE_CONFIG;
    if (workspaceWidth <= 0) return Math.max(minWidth, Math.round(requestedWidth));

    const maxByRatio = Math.floor(workspaceWidth * maxWorkspaceRatio);
    const maxByCanvas = workspaceWidth - minCanvasWidth;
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

    onResizingChange?.(true);

    function handleMove(moveEvent: MouseEvent) {
      const deltaX = startX - moveEvent.clientX;
      pendingWidth = clampDrawerWidth(startWidth + deltaX, rootEl?.clientWidth ?? 0);
      currentWidth = pendingWidth;
    }

    function cleanup() {
      hostWin.removeEventListener('mousemove', handleMove);
      hostWin.removeEventListener('mouseup', handleUp);
      activeResizeCleanup = null;
      onResizingChange?.(false);
    }

    function handleUp() {
      cleanup();
      actions.onDrawerWidthCommit(pendingWidth);
    }

    activeResizeCleanup?.();
    activeResizeCleanup = cleanup;
    hostWin.addEventListener('mousemove', handleMove);
    hostWin.addEventListener('mouseup', handleUp);
  }

  function handleResizerDoubleClick() {
    const resetWidth = clampDrawerWidth(
      DRAWER_RESIZE_CONFIG.defaultWidth,
      rootEl?.clientWidth ?? 0,
    );
    currentWidth = resetWidth;
    actions.onDrawerWidthCommit(resetWidth);
  }
</script>

<aside
  bind:this={drawerEl}
  class={[
    'relative bg-cr-drawer border-l border-cr-border shadow-[-8px_0_32px_rgba(0,0,0,0.48)] w-[440px] max-w-[78%] min-w-[300px] shrink-0 flex flex-col h-full z-25',
    !ui.isDrawerOpen && 'hidden!',
  ]}
  style="width: {currentWidth}px;"
>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="cr-drawer-resizer absolute top-0 bottom-0 -left-1 w-2 cursor-col-resize z-30"
    role="separator"
    aria-orientation="vertical"
    title="Drag to resize · Double-click to reset"
    onmousedown={handleResizerMouseDown}
    ondblclick={handleResizerDoubleClick}
  ></div>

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

  .cr-drawer-resizer:hover::after,
  :global(.cr-resizing-drawer) .cr-drawer-resizer::after {
    background: var(--cr-accent);
    box-shadow: 0 0 8px rgba(var(--cr-accent-rgb), 0.55);
  }
</style>
