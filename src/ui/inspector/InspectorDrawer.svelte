<script lang="ts">
  import { DRAWER_RESIZE_CONFIG } from '../../config/layout-config.ts';
  import {
    findQuestById,
    findSectionById,
    findTopicById,
  } from '../../model/find-roadmap-target.ts';

  import { observeParentWidth } from '../attachments/resize-observer.ts';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import {
    clampDrawerWidth,
    clampResponsiveWidth,
    drawerResizer,
    resetDrawerBodyScroll,
  } from './drawer-resize.ts';
  import CenterInspector from './views/CenterInspector.svelte';
  import ReviewsLog from './views/ReviewsLog.svelte';
  import SectionInspector from './views/SectionInspector.svelte';
  import SideQuestInspector from './views/SideQuestInspector.svelte';
  import SideQuestsLog from './views/SideQuestsLog.svelte';
  import TopicInspector from './views/TopicInspector.svelte';

  interface Props {
    onResizingChange?: (isResizing: boolean) => void;
  }

  let { onResizingChange }: Props = $props();

  const { ui, host } = getSkillTreeContext();

  let drawerEl: HTMLElement | undefined = $state();
  let preferredWidth = $derived(
    Math.max(
      DRAWER_RESIZE_CONFIG.minWidth,
      Math.round(ui.drawerWidth || DRAWER_RESIZE_CONFIG.defaultWidth),
    ),
  );
  let dragWidth = $state<number | null>(null);
  let workspaceWidth = $state(0);
  let hasManualWidth = $state(false);

  let displayedWidth = $derived.by(() => {
    if (dragWidth !== null) return dragWidth;
    const baseWidth = clampResponsiveWidth(preferredWidth, workspaceWidth, hasManualWidth);
    return clampDrawerWidth(baseWidth, workspaceWidth);
  });

  let resolvedTopic = $derived(
    ui.selectedTarget.type === 'topic' ? findTopicById(ui.data, ui.selectedTarget.id) : null,
  );
  let resolvedSection = $derived(
    ui.selectedTarget.type === 'section' ? findSectionById(ui.data, ui.selectedTarget.id) : null,
  );
  let resolvedQuest = $derived(
    ui.selectedTarget.type === 'quest' ? findQuestById(ui.data, ui.selectedTarget.id) : null,
  );
  let drawerScrollKey = $derived(
    `${ui.selectedTarget.type}:${ui.selectedTarget.id}:${ui.inspectorTab}`,
  );
</script>

<aside
  bind:this={drawerEl}
  {@attach observeParentWidth(width => {
    workspaceWidth = width;
  })}
  {@attach resetDrawerBodyScroll(drawerScrollKey)}
  class={[
    'cr-inspector-drawer relative bg-cr-drawer border-l border-cr-border shadow-[-8px_0_32px_rgba(0,0,0,0.48)] max-w-[78%] min-w-[300px] shrink-0 flex flex-col h-full z-25',
    !ui.isDrawerOpen && 'hidden!',
  ]}
  style:--cr-drawer-width="{displayedWidth}px"
>
  <div
    {@attach drawerResizer({
      getDrawerEl: () => drawerEl,
      getViewportWidth: () => workspaceWidth,
      onDragWidth: width => {
        dragWidth = width;
      },
      onResizingChange: resizing => onResizingChange?.(resizing),
      onCommitWidth: (width, isManual) => {
        hasManualWidth = isManual;
        preferredWidth = width;
        host.onDrawerWidthCommit(width);
      },
    })}
    class="cr-drawer-resizer absolute top-0 bottom-0 -left-1 w-2 cursor-col-resize z-30 flex items-center justify-center"
    role="separator"
    aria-orientation="vertical"
    aria-label="Resize inspector drawer"
    title="Drag to resize · Double-click to reset"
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
  .cr-inspector-drawer { width: var(--cr-drawer-width); }
  .cr-drawer-resizer::after {
    content: '';
    position: absolute;
    top: 0; bottom: 0; left: 3px; width: 2px;
    background: transparent;
    transition: background-color 0.14s ease, box-shadow 0.14s ease;
  }
  .cr-drawer-grip {
    position: relative; z-index: 1; width: 3px; height: 36px; border-radius: 2px;
    background: var(--cr-border-muted); opacity: 0.72;
    transition: background-color 0.14s ease, box-shadow 0.14s ease, opacity 0.14s ease, height 0.14s ease;
  }
  .cr-drawer-resizer:hover .cr-drawer-grip,
  :global(.cr-resizing-drawer) .cr-drawer-grip {
    height: 52px; opacity: 1; background: var(--cr-accent);
    box-shadow: 0 0 8px rgba(var(--cr-accent-rgb), 0.7);
  }
  .cr-drawer-resizer:hover::after,
  :global(.cr-resizing-drawer) .cr-drawer-resizer::after {
    background: var(--cr-accent);
    box-shadow: 0 0 8px rgba(var(--cr-accent-rgb), 0.55);
  }
</style>
