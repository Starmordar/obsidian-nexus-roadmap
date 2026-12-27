<script lang="ts">
  import type {
    SearchFilterKind,
    SearchFilterTag,
  } from '../../model/search-roadmap-nodes.ts';

  import type { QuickJumpFilterTab } from './quick-jump-view-model.ts';

  interface Props {
    tabs: QuickJumpFilterTab[];
    activeFilters: ReadonlySet<SearchFilterTag>;
    hasQuery: boolean;
    onToggle: (filter: SearchFilterKind) => void;
  }

  let { tabs, activeFilters, hasQuery, onToggle }: Props = $props();

  let hasActiveFilters = $derived(activeFilters.size > 0);
  let tabRows = $derived(
    tabs.map(tab => {
      const isActive = tab.id === 'all' ? !hasActiveFilters : activeFilters.has(tab.id);
      const isZero = (hasQuery || hasActiveFilters) && tab.count === 0 && !isActive;
      const title =
        tab.id === 'all'
          ? hasQuery
            ? 'Show all matches (clear filters)'
            : 'Show overview (clear filters)'
          : isActive
            ? `Remove ${tab.label} filter`
            : `Filter by ${tab.label} (combine multiple)`;
      return { tab, isActive, isZero, title };
    }),
  );
</script>

<div
  class="flex items-center gap-1.5 mt-2 flex-wrap"
  role="group"
  aria-label="Filter search results"
>
  {#each tabRows as { tab, isActive, isZero, title } (tab.id)}
    {#if tab.id === 'review'}
      <span class="w-px h-3.5 bg-cr-border/70 mx-0.5 shrink-0" aria-hidden="true"></span>
    {/if}
    <button
      class={[
        'inline-flex items-center gap-1.5 px-2 py-0.5 h-auto rounded-[2px] border font-cr-mono text-[10.5px] font-semibold tracking-[0.06em] uppercase shadow-none cursor-pointer transition-[color,background-color,border-color,opacity] duration-120',
        isActive
          ? tab.id === 'review'
            ? 'bg-cr-yellow/18 border-cr-yellow/75 text-cr-yellow'
            : 'bg-cr-accent/16 border-cr-accent/70 text-cr-accent'
          : 'bg-transparent border-cr-border text-cr-muted hover:text-cr-text hover:border-cr-border-muted',
        isZero && 'opacity-50 hover:opacity-85',
      ]}
      type="button"
      aria-pressed={isActive}
      {title}
      tabindex="-1"
      onclick={() => onToggle(tab.id)}
    >
      <span>{tab.label}</span>
      <span
        class={[
          'text-[9.5px] tabular-nums leading-none',
          isActive
            ? tab.id === 'review'
              ? 'text-cr-yellow/90'
              : 'text-cr-accent/90'
            : 'text-cr-dim',
        ]}
      >
        {tab.count}
      </span>
    </button>
    {#if tab.id === 'all'}
      <span class="w-px h-3.5 bg-cr-border/70 mx-0.5 shrink-0" aria-hidden="true"></span>
    {/if}
  {/each}
</div>
