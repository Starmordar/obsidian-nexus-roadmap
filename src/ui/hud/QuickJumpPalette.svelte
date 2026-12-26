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
  import QuickJumpResultsList from './QuickJumpResultsList.svelte';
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
  let shouldRestoreFocus = true;

  let searchIndex = $derived(createRoadmapSearchIndex(ui.data));
  let hasQuests = $derived(ui.data.sideQuests.length > 0);
  let hasReviews = $derived(searchIndex.entries.some(entry => entry.needsReview));
  let tabCounts = $derived(countSearchFilterMatches(searchIndex, query));
  let trimmedQuery = $derived(query.trim());
  let filterTabs = $derived.by(() => {
    const tabs: Array<{ id: SearchFilterKind; label: string; count: number }> = [
      { id: 'all', label: trimmedQuery ? 'All' : 'Overview', count: tabCounts.all },
      { id: 'topic', label: 'Domains', count: tabCounts.topic },
      { id: 'section', label: 'Sections', count: tabCounts.section },
    ];
    if (hasQuests) tabs.push({ id: 'quest', label: 'Quests', count: tabCounts.quest });
    if (hasReviews) tabs.push({ id: 'review', label: 'Review', count: tabCounts.review });

    return tabs;
  });

  let results = $derived(
    searchRoadmapNodes(searchIndex, { query, filter: activeFilter }),
  );
  let activeTabTotal = $derived(tabCounts[activeFilter]);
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
      if (activeTabTotal > results.length) {
        return `SHOWING ${results.length} OF ${activeTabTotal}`;
      }
      return questCount > 0
        ? `${topicCount} DOMAINS · ${questCount} QUESTS`
        : `${topicCount} DOMAINS`;
    }

    if (activeTabTotal > results.length) {
      return `SHOWING ${results.length} OF ${activeTabTotal} MATCHES`;
    }

    return `${results.length} ${results.length === 1 ? 'MATCH' : 'MATCHES'}`;
  });

  $effect(() => {
    if (!isOpen) return;
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    previouslyFocusedEl = activeEl instanceof HTMLElement ? activeEl : null;
    shouldRestoreFocus = true;
    query = '';
    activeFilter = 'all';
    activeIndex = 0;
    isKeyboardNav = false;

    // Defer focus to the next macrotask so opening via `/` cannot leak into the input
    const focusTimer = setTimeout(() => {
      inputEl?.focus();
    }, 0);

    return () => {
      clearTimeout(focusTimer);
      const restoreTarget = shouldRestoreFocus ? previouslyFocusedEl : null;
      previouslyFocusedEl = null;
      if (restoreTarget?.isConnected) {
        setTimeout(() => {
          if (restoreTarget.isConnected) restoreTarget.focus();
        }, 0);
      }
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
      event.stopPropagation();
      const openNote =
        activeResult.matchHint?.kind === 'note' && (event.metaKey || event.ctrlKey);
      handleSelectResult(activeResult, openNote);
    }
  }

  function handleSelectResult(result: RoadmapSearchResult, openMatchedNote: boolean) {
    shouldRestoreFocus = false;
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

          <QuickJumpResultsList
            bind:listEl
            {listboxId}
            {results}
            {activeIndex}
            {trimmedQuery}
            {showGroupHeaders}
            {firstQuestIndex}
            {topicCount}
            {questCount}
            onMouseMoveList={() => {
              isKeyboardNav = false;
            }}
            onHoverRow={idx => {
              if (!isKeyboardNav) activeIndex = idx;
            }}
            onSelectRow={handleSelectResult}
          />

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
