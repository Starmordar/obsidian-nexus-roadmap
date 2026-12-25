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
    onclick={actions.onZoomIn}
  >
    +
  </button>
  <button
    class="{chamferBtnClass} px-2.5 py-1.5 font-cr-mono text-[13px] text-cr-text hover:text-cr-text"
    type="button"
    title="Zoom Out"
    onclick={actions.onZoomOut}
  >
    −
  </button>
  <button
    class="{chamferBtnClass} px-3 py-1.5 font-cr-display text-xs font-bold tracking-[0.06em] uppercase text-cr-accent hover:text-cr-text"
    type="button"
    onclick={actions.onResetView}
  >
    FIT TO SCREEN
  </button>
  <button
    class="{chamferBtnClass} px-3 py-1.5 font-cr-display text-xs font-bold tracking-[0.06em] uppercase text-cr-text hover:text-cr-text"
    type="button"
    onclick={actions.onToggleAllTopics}
  >
    {ui.allCollapsed ? 'EXPAND ALL' : 'COLLAPSE ALL'}
  </button>
</div>

<button
  class={[
    chamferBtnClass,
    'absolute top-4 right-4 z-20 px-3.5 py-2 font-cr-display text-xs font-bold tracking-[0.06em] uppercase text-cr-accent hover:text-cr-text',
    ui.isDrawerOpen && 'hidden!',
  ]}
  type="button"
  onclick={actions.onOpenDrawer}
>
  OPEN INSPECTOR
</button>
