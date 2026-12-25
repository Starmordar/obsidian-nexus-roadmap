<script lang="ts">
  import { tick } from 'svelte';

  import {
    createRoadmapSearchIndex,
    searchRoadmapNodes,
  } from '../../model/search-roadmap-nodes.ts';
  import type { RoadmapSearchEntry } from '../../model/search-roadmap-nodes.ts';

  import { getSkillTreeContext } from '../state/ui-context.ts';

  import QuickJumpResultRow from './QuickJumpResultRow.svelte';
  import { jumpToSearchEntry } from './jump-to-search-entry.ts';

  interface Props {
    isOpen: boolean;
    onClose: () => void;
  }

  let { isOpen, onClose }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let inputEl: HTMLInputElement | undefined = $state();
  let listEl: HTMLElement | undefined = $state();
  let query = $state('');
  let activeIndex = $state(0);

  let searchIndex = $derived(createRoadmapSearchIndex(ui.data));
  let results = $derived(searchRoadmapNodes(searchIndex, { query }));
  let trimmedQuery = $derived(query.trim());

  $effect(() => {
    if (!isOpen) return;
    query = '';
    activeIndex = 0;
    void tick().then(() => inputEl?.focus());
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

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }

    if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % results.length;
      scrollActiveRowIntoView();
      return;
    }

    if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + results.length) % results.length;
      scrollActiveRowIntoView();
      return;
    }

    if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault();
      handleSelectEntry(results[activeIndex].entry);
    }
  }

  function handleSelectEntry(entry: RoadmapSearchEntry) {
    onClose();
    jumpToSearchEntry({ entry, data: ui.data, actions });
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
    <div
      class="w-full max-w-[740px] bg-cr-menu border border-cr-accent/65 rounded-cr-menu shadow-[0_16px_36px_rgba(0,0,0,0.7),0_0_0_1px_rgba(var(--cr-yellow-rgb),0.12)] [clip-path:var(--cr-clip-menu)] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Quick jump to roadmap node"
    >
      <div class="px-3.5 py-2.5 border-b border-cr-border bg-cr-drawer">
        <div class="relative flex items-center bg-cr-deep border border-cr-accent/55 focus-within:border-cr-accent rounded-cr-btn px-3 h-9 transition-colors duration-150">
          <svg
            viewBox="0 0 24 24"
            class="w-4 h-4 text-cr-accent shrink-0 mr-2.5"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>

          <input
            bind:this={inputEl}
            bind:value={query}
            class="cr-jump-input flex-1 min-w-0 text-[13px] font-cr-mono text-cr-text placeholder:font-cr-body placeholder:text-[13px] placeholder:font-normal placeholder:tracking-normal placeholder:text-cr-muted"
            type="text"
            placeholder="Search domains, sections, quests, or notes..."
            autocomplete="off"
            spellcheck="false"
            onkeydown={handleKeydown}
          />

          {#if query.length > 0}
            <button
              class="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 inline-flex items-center justify-center bg-transparent border-0 shadow-none p-0 text-cr-muted hover:text-cr-bright cursor-pointer transition-colors duration-120"
              type="button"
              title="Clear search"
              aria-label="Clear search"
              onclick={() => {
                query = '';
                inputEl?.focus();
              }}
            >
              <svg
                viewBox="0 0 24 24"
                class="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          {/if}
        </div>
      </div>

      <div
        bind:this={listEl}
        class="cr-jump-list max-h-[380px] overflow-y-auto p-1.5 flex flex-col gap-[3px]"
        role="listbox"
      >
        {#if results.length === 0}
          <div class="py-8 px-4 text-center font-cr-mono text-xs text-cr-dim">
            NO RESULTS FOR "{trimmedQuery.toUpperCase()}"
          </div>
        {:else}
          {#each results as { entry, matchHint }, idx (`${entry.kind}:${entry.id}`)}
            <QuickJumpResultRow
              {entry}
              {matchHint}
              isActive={idx === activeIndex}
              onHover={() => {
                activeIndex = idx;
              }}
              onSelect={() => handleSelectEntry(entry)}
            />
          {/each}
        {/if}
      </div>

      <div class="px-3.5 py-2 border-t border-cr-border bg-cr-drawer flex items-center gap-4 font-cr-mono text-[11.5px] text-cr-secondary">
        <span class="inline-flex items-center gap-1.5">
          <span class="px-1.5 py-0.5 bg-cr-surface border border-cr-border-muted rounded-[2px] text-cr-text text-[11px] font-semibold leading-none">
            ↑↓
          </span>
          <span>Navigate</span>
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="px-1.5 py-0.5 bg-cr-surface border border-cr-border-muted rounded-[2px] text-cr-text text-[11px] font-semibold leading-none">
            ↵
          </span>
          <span>Jump</span>
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="px-1.5 py-0.5 bg-cr-surface border border-cr-border-muted rounded-[2px] text-cr-text text-[11px] font-semibold leading-none">
            Esc
          </span>
          <span>Close</span>
        </span>
      </div>
    </div>
  </div>
{/if}

<style>
  /* Override Obsidian's default input[type="text"] chrome inside our custom frame */
  .cr-jump-input,
  .cr-jump-input:hover,
  .cr-jump-input:focus,
  .cr-jump-input:focus-visible {
    background: transparent !important;
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    outline: none !important;
    padding: 0 24px 0 0 !important;
    margin: 0 !important;
    height: 100% !important;
    appearance: none !important;
  }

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
