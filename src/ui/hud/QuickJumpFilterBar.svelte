<script lang="ts">
  import type { SearchFilterKind } from '../../model/search-roadmap-nodes.ts';

  interface FilterTab {
    id: SearchFilterKind;
    label: string;
  }

  interface Props {
    tabs: FilterTab[];
    activeFilter: SearchFilterKind;
    onSelect: (filter: SearchFilterKind) => void;
  }

  let { tabs, activeFilter, onSelect }: Props = $props();
</script>

<div class="flex items-center gap-1.5 mt-2 flex-wrap" role="tablist" aria-label="Filter search results">
  {#each tabs as tab (tab.id)}
    <button
      class={[
        'px-2 py-0.5 h-auto rounded-[2px] border font-cr-mono text-[10.5px] font-semibold tracking-[0.06em] uppercase shadow-none cursor-pointer transition-colors duration-120',
        activeFilter === tab.id
          ? tab.id === 'review'
            ? 'bg-cr-yellow/18 border-cr-yellow/75 text-cr-yellow'
            : 'bg-cr-accent/16 border-cr-accent/70 text-cr-accent'
          : 'bg-transparent border-cr-border text-cr-muted hover:text-cr-text hover:border-cr-border-muted',
      ]}
      type="button"
      role="tab"
      aria-selected={activeFilter === tab.id}
      tabindex="-1"
      onclick={() => onSelect(tab.id)}
    >
      {tab.label}
    </button>
  {/each}
</div>
