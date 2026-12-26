<script lang="ts">
  import type { SearchFilterKind } from '../../model/search-roadmap-nodes.ts';

  interface FilterTab {
    id: SearchFilterKind;
    label: string;
    count: number;
  }

  interface Props {
    tabs: FilterTab[];
    activeFilter: SearchFilterKind;
    hasQuery: boolean;
    onSelect: (filter: SearchFilterKind) => void;
  }

  let { tabs, activeFilter, hasQuery, onSelect }: Props = $props();

  let tabRows = $derived(
    tabs.map(tab => {
      const isActive = activeFilter === tab.id;
      const isZero = hasQuery && tab.count === 0 && !isActive;
      return { tab, isActive, isZero };
    }),
  );
</script>

<div class="flex items-center gap-1.5 mt-2 flex-wrap" role="tablist" aria-label="Filter search results">
  {#each tabRows as { tab, isActive, isZero } (tab.id)}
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
      role="tab"
      aria-selected={isActive}
      tabindex="-1"
      onclick={() => onSelect(tab.id)}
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
  {/each}
</div>
