<script lang="ts">
  import { tick } from 'svelte';

  import {
    countSearchFilterMatches,
    createRoadmapSearchIndex,
    searchRoadmapNodes,
  } from '../../model/search-roadmap-nodes.ts';
  import type {
    RoadmapSearchResult,
    SearchFilterKind,
  } from '../../model/search-roadmap-nodes.ts';

  import { getSkillTreeContext } from '../state/ui-context.ts';

  import QuickJumpFilterBar from './QuickJumpFilterBar.svelte';
  import QuickJumpFooter from './QuickJumpFooter.svelte';
  import QuickJumpInput from './QuickJumpInput.svelte';
  import QuickJumpResultRow from './QuickJumpResultRow.svelte';
  import { jumpToSearchEntry } from './jump-to-search-entry.ts';

  interface Props {
    isOpen: boolean;
    onClose: () => void;
  }

  let { isOpen, onClose }: Props = $props();

  const { ui, actions } = getSkillTreeContext();
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const noteShortcutLabel = isMac ? '⌘↵' : 'Ctrl+↵';
  const listboxId = 'cr-quick-jump-listbox';

  let inputEl: HTMLInputElement | undefined = $state();
  let listEl: HTMLElement | undefined = $state();
  let query = $state('');
  let activeFilter = $state<SearchFilterKind>('all');
  let activeIndex = $state(0);
  let isKeyboardNav = false;
  let previouslyFocusedEl: HTMLElement | null = null;

  let searchIndex = $derived(createRoadmapSearchIndex(ui.data));
  let hasQuests = $derived(ui.data.sideQuests.length > 0);
  let hasReviews = $derived(searchIndex.entries.some(entry => entry.needsReview));
  let tabCounts = $derived(countSearchFilterMatches(searchIndex, query));
  let filterTabs = $derived.by(() => {
    const tabs: Array<{ id: SearchFilterKind; label: string; count: number }> = [
      { id: 'all', label: 'All', count: tabCounts.all },
      { id: 'topic', label: 'Domains', count: tabCounts.topic },
      { id: 'section', label: 'Sections', count: tabCounts.section },
    ];
    if (hasQuests) tabs.push({ id: 'quest', label: 'Quests', count: tabCounts.quest });
    if (hasReviews) tabs.push({ id: 'review', label: 'Review', count: tabCounts.review });

    return tabs;
  });

  let trimmedQuery = $derived(query.trim());
  let results = $derived(
    searchRoadmapNodes(searchIndex, { query, filter: activeFilter }),
  );
  let activeResult = $derived(results[activeIndex] ?? null);
  let activeOptionId = $derived(
    activeResult ? `cr-jump-opt-${activeIndex}` : undefined,
  );
  let canOpenMatchedNote = $derived(activeResult?.matchHint?.kind === 'note');
  let showGroupHeaders = $derived(!trimmedQuery && activeFilter === 'all');
  let firstQuestIndex = $derived(
    showGroupHeaders ? results.findIndex(r => r.entry.kind === 'quest') : -1,
  );
  let topicCount = $derived(ui.data.topics.length);
  let questCount = $derived(ui.data.sideQuests.length);
  let footerSummary = $derived.by(() => {
    if (!trimmedQuery && activeFilter === 'all') {
      return questCount > 0
        ? `${topicCount} DOMAINS · ${questCount} QUESTS`
        : `${topicCount} DOMAINS`;
    }

    return `${results.length} ${results.length === 1 ? 'MATCH' : 'MATCHES'}`;
  });

  $effect(() => {
    if (!isOpen) return;
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    previouslyFocusedEl = activeEl instanceof HTMLElement ? activeEl : null;
    query = '';
    activeFilter = 'all';
    activeIndex = 0;
    isKeyboardNav = false;
    void tick().then(() => inputEl?.focus());

    return () => {
      if (previouslyFocusedEl?.isConnected) {
        previouslyFocusedEl.focus();
      }
      previouslyFocusedEl = null;
    };
  });

  $effect(() => {
    if (results.length === 0 || activeIndex >= results.length) {
      activeIndex = 0;
    }
  });

  function scrollActiveRowIntoView() {
    void tick().then(() => {
      listEl
        ?.querySelector<HTMLElement>('[data-active-result="true"]')
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  function handleSelectFilter(next: SearchFilterKind) {
    activeFilter = next;
    activeIndex = 0;
    inputEl?.focus();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }

    if (event.key === 'Tab' && filterTabs.length > 1) {
      event.preventDefault();
      const idx = filterTabs.findIndex(tab => tab.id === activeFilter);
      const delta = event.shiftKey ? -1 : 1;
      const nextTab = filterTabs[(idx + delta + filterTabs.length) % filterTabs.length];
      activeFilter = nextTab.id;
      activeIndex = 0;
      return;
    }

    if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault();
      isKeyboardNav = true;
      activeIndex = (activeIndex + 1) % results.length;
      scrollActiveRowIntoView();
      return;
    }

    if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault();
      isKeyboardNav = true;
      activeIndex = (activeIndex - 1 + results.length) % results.length;
      scrollActiveRowIntoView();
      return;
    }

    if (event.key === 'Enter' && activeResult) {
      event.preventDefault();
      const openNote =
        activeResult.matchHint?.kind === 'note' && (event.metaKey || event.ctrlKey);
      handleSelectResult(activeResult, openNote);
    }
  }

  function handleSelectResult(result: RoadmapSearchResult, openMatchedNote: boolean) {
    onClose();
    jumpToSearchEntry({
      entry: result.entry,
      matchHint: result.matchHint,
      openMatchedNote,
      data: ui.data,
      actions,
    });
  }
</script>

{#if isOpen}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="absolute inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-start justify-center pt-[65px] px-4"
    onmousedown={event => {
      if (event.target === event.currentTarget) onClose();
    }}
  >
    <div class="cr-chamfer-menu-wrap w-full max-w-[740px]">
      <div
        class="cr-chamfer-menu w-full"
        role="dialog"
        aria-modal="true"
        aria-label="Quick jump to roadmap node"
      >
        <div class="cr-chamfer-menu-inner">
          <div class="px-3.5 pt-2.5 pb-2 border-b border-cr-border bg-cr-drawer">
            <QuickJumpInput
              bind:value={query}
              bind:inputEl
              {listboxId}
              activeDescendantId={activeOptionId}
              onKeydown={handleKeydown}
              onClear={() => {
                query = '';
                inputEl?.focus();
              }}
            />

            <QuickJumpFilterBar
              tabs={filterTabs}
              {activeFilter}
              hasQuery={trimmedQuery.length > 0}
              onSelect={handleSelectFilter}
            />
          </div>

          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <div
            bind:this={listEl}
            id={listboxId}
            tabindex="-1"
            class="cr-jump-list max-h-[380px] overflow-y-auto p-1.5 flex flex-col gap-[3px] outline-none"
            role="listbox"
            onmousemove={() => {
              isKeyboardNav = false;
            }}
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
                  onHover={() => {
                    if (!isKeyboardNav) activeIndex = idx;
                  }}
                  onSelect={openNote => handleSelectResult(result, openNote)}
                />
              {/each}
            {/if}
          </div>

          <QuickJumpFooter
            {canOpenMatchedNote}
            {noteShortcutLabel}
            summary={footerSummary}
          />
        </div>
      </div>
    </div>
  </div>
{/if}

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
