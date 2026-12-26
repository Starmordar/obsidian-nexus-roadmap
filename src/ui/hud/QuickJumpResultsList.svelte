<script lang="ts">
  import type { RoadmapSearchResult } from '../../model/search-roadmap-nodes.ts';

  import QuickJumpResultRow from './QuickJumpResultRow.svelte';

  interface Props {
    listEl?: HTMLElement;
    listboxId: string;
    results: RoadmapSearchResult[];
    activeIndex: number;
    trimmedQuery: string;
    showGroupHeaders: boolean;
    firstQuestIndex: number;
    topicCount: number;
    questCount: number;
    onMouseMoveList: () => void;
    onHoverRow: (idx: number) => void;
    onSelectRow: (result: RoadmapSearchResult, openNote: boolean) => void;
  }

  let {
    listEl = $bindable(),
    listboxId,
    results,
    activeIndex,
    trimmedQuery,
    showGroupHeaders,
    firstQuestIndex,
    topicCount,
    questCount,
    onMouseMoveList,
    onHoverRow,
    onSelectRow,
  }: Props = $props();
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  bind:this={listEl}
  id={listboxId}
  tabindex="-1"
  class="cr-jump-list max-h-[380px] overflow-y-auto p-1.5 flex flex-col gap-[3px] outline-none"
  role="listbox"
  onmousemove={onMouseMoveList}
>
  {#if results.length === 0}
    <div class="py-8 px-4 text-center font-cr-mono text-xs text-cr-dim">
      {#if trimmedQuery}
        NO RESULTS FOR "{trimmedQuery.toUpperCase()}"
      {:else}
        NO MATCHING ITEMS IN THIS FILTER
      {/if}
    </div>
  {:else}
    {#each results as result, idx (`${result.entry.kind}:${result.entry.id}`)}
      {#if showGroupHeaders && idx === 0 && result.entry.kind === 'topic'}
        <div class="font-cr-mono text-[9.5px] font-bold tracking-[0.14em] text-cr-muted pt-1 px-2.5 pb-0.5 uppercase">
          DOMAINS ({topicCount})
        </div>
      {:else if showGroupHeaders && idx === firstQuestIndex}
        <div class="font-cr-mono text-[9.5px] font-bold tracking-[0.14em] text-cr-muted pt-2.5 px-2.5 pb-0.5 uppercase border-t border-cr-border/60 mt-1">
          SIDE QUESTS ({questCount})
        </div>
      {/if}
      <QuickJumpResultRow
        optionId={`cr-jump-opt-${idx}`}
        entry={result.entry}
        matchHint={result.matchHint}
        query={trimmedQuery}
        isActive={idx === activeIndex}
        onHover={() => onHoverRow(idx)}
        onSelect={openNote => onSelectRow(result, openNote)}
      />
    {/each}
  {/if}
</div>

<style>
  .cr-jump-list::-webkit-scrollbar {
    width: 5px;
  }

  .cr-jump-list::-webkit-scrollbar-track {
    background: var(--cr-bg-deep);
  }

  .cr-jump-list::-webkit-scrollbar-thumb {
    background: var(--cr-border);
    border-radius: 3px;
  }
</style>
