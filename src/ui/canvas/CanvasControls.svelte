<script lang="ts">
  import { getSkillTreeContext } from '../state/ui-context.ts';

  const { ui, actions } = getSkillTreeContext();

  const chamferBtnClass =
    'bg-cr-surface border border-cr-border rounded-cr-btn shadow-none h-auto cursor-pointer [clip-path:var(--cr-clip-btn)] transition-[background-color,border-color,color] duration-150 hover:bg-cr-surface-hover hover:border-cr-accent';
</script>

<div class="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-1.5">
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
</div>
