<script lang="ts">
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import CanvasLegendPopover from './CanvasLegendPopover.svelte';

  interface Props {
    isLegendOpen?: boolean;
    onToggleLegend?: () => void;
    onCloseLegend?: () => void;
  }

  let {
    isLegendOpen = false,
    onToggleLegend,
    onCloseLegend,
  }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let controlsEl: HTMLElement | undefined = $state();

  const chamferBtnClass =
    'bg-cr-surface border border-cr-border rounded-cr-btn shadow-none h-auto cursor-pointer [clip-path:var(--cr-clip-btn)] transition-[background-color,border-color,color] duration-150 hover:bg-cr-surface-hover hover:border-cr-accent';

  $effect(() => {
    if (!isLegendOpen || !controlsEl) return;

    const doc = controlsEl.ownerDocument;
    function handlePointerDown(event: MouseEvent) {
      if (event.target instanceof Node && controlsEl?.contains(event.target)) return;
      onCloseLegend?.();
    }

    doc.addEventListener('mousedown', handlePointerDown);
    return () => {
      doc.removeEventListener('mousedown', handlePointerDown);
    };
  });
</script>

<div
  bind:this={controlsEl}
  class="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-1.5"
>
  {#if isLegendOpen}
    <CanvasLegendPopover onClose={() => onCloseLegend?.()} />
  {/if}

  <button
    class="{chamferBtnClass} px-2.5 py-1.5 font-cr-mono text-[13px] text-cr-text hover:text-cr-text"
    type="button"
    title="Zoom In"
    aria-label="Zoom In"
    onclick={actions.onZoomIn}
  >
    +
  </button>
  <button
    class="{chamferBtnClass} px-2.5 py-1.5 font-cr-mono text-[13px] text-cr-text hover:text-cr-text"
    type="button"
    title="Zoom Out"
    aria-label="Zoom Out"
    onclick={actions.onZoomOut}
  >
    −
  </button>
  <button
    class="{chamferBtnClass} px-3 py-1.5 font-cr-display text-xs font-bold tracking-[0.06em] uppercase text-cr-accent hover:text-cr-text"
    type="button"
    title="Fit graph to screen"
    aria-label="Fit graph to screen"
    onclick={actions.onResetView}
  >
    FIT TO SCREEN
  </button>
  <button
    class="{chamferBtnClass} px-3 py-1.5 font-cr-display text-xs font-bold tracking-[0.06em] uppercase text-cr-text hover:text-cr-text"
    type="button"
    title={ui.allCollapsed ? 'Expand all domains' : 'Collapse all domains'}
    aria-label={ui.allCollapsed ? 'Expand all domains' : 'Collapse all domains'}
    onclick={actions.onToggleAllTopics}
  >
    {ui.allCollapsed ? 'EXPAND ALL' : 'COLLAPSE ALL'}
  </button>
  <button
    class={[
      chamferBtnClass,
      'px-2.5 py-1.5 font-cr-mono text-xs font-bold',
      isLegendOpen
        ? 'border-cr-accent! bg-cr-surface-hover! text-cr-accent!'
        : 'text-cr-secondary hover:text-cr-accent',
    ]}
    type="button"
    title="Legend & keyboard shortcuts"
    aria-label="Legend and keyboard shortcuts"
    aria-expanded={isLegendOpen}
    aria-controls="cr-canvas-legend"
    onclick={() => onToggleLegend?.()}
  >
    ?
  </button>
</div>
