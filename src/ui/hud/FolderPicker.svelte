<script lang="ts">
  import { tick, untrack } from 'svelte';

  import type { VaultFolderOption } from '../../model/roadmap-types.ts';
  import { getGraphDisplayName, normalizeBasePathKey } from '../../model/topic-visibility.ts';

  import { getSkillTreeContext } from '../state/ui-context.ts';

  import FolderOptionRow from './FolderOptionRow.svelte';
  import { registerMenuDismiss } from './register-menu-dismiss.ts';

  const SEARCH_VISIBLE_THRESHOLD = 5;

  interface Props {
    onOpenChange?: (isOpen: boolean) => void;
    openSignal?: number;
    closeSignal?: number;
  }

  let { onOpenChange, openSignal = 0, closeSignal = 0 }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let pickerEl: HTMLElement | undefined = $state();
  let triggerBtnEl: HTMLButtonElement | undefined = $state();
  let searchInputEl: HTMLInputElement | undefined = $state();
  let listEl: HTMLElement | undefined = $state();

  let isOpen = $state(false);
  let query = $state('');
  let activeIndex = $state(0);
  let cachedOptions = $state<VaultFolderOption[]>([]);

  let activeKey = $derived(normalizeBasePathKey(ui.settings.roadmapBasePath));
  let hasActiveSelection = $derived(activeKey.length > 0);
  let displayName = $derived(
    hasActiveSelection ? getGraphDisplayName(activeKey).toUpperCase() : 'SELECT ROADMAP',
  );
  let showSearch = $derived(cachedOptions.length > SEARCH_VISIBLE_THRESHOLD);

  let filteredRows = $derived.by(() => {
    const trimmed = query.trim().toLowerCase();
    const list = trimmed
      ? cachedOptions.filter(
          option =>
            option.name.toLowerCase().includes(trimmed) ||
            option.path.toLowerCase().includes(trimmed),
        )
      : cachedOptions;

    return list.map(option => ({
      option,
      isActive: hasActiveSelection && option.path === activeKey,
    }));
  });

  let lastOpenSignal = 0;
  let lastCloseSignal = 0;

  $effect(() => {
    onOpenChange?.(isOpen);
  });

  $effect(() => {
    if (openSignal !== lastOpenSignal) {
      lastOpenSignal = openSignal;
      if (openSignal > 0) untrack(() => void open());
    }
  });

  $effect(() => {
    if (closeSignal !== lastCloseSignal) {
      lastCloseSignal = closeSignal;
      if (closeSignal > 0) untrack(() => close());
    }
  });

  $effect(() => {
    if (filteredRows.length === 0 || activeIndex >= filteredRows.length) {
      activeIndex = 0;
    }
  });

  $effect(() => {
    if (!isOpen || !pickerEl) return;

    return registerMenuDismiss({
      containerEl: pickerEl,
      onDismiss: close,
    });
  });

  function scrollHighlightedIntoView() {
    void tick().then(() => {
      listEl
        ?.querySelector<HTMLElement>('[data-highlighted="true"]')
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  function handleTriggerClick(event: MouseEvent) {
    event.stopPropagation();
    if (isOpen) {
      close();
      return;
    }

    void open();
  }

  function handleTriggerKeydown(event: KeyboardEvent) {
    if (isOpen) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      void open();
    }
  }

  async function open() {
    cachedOptions = actions.onGetFolderOptions();
    query = '';
    const activeRowIdx = hasActiveSelection
      ? cachedOptions.findIndex(option => option.path === activeKey)
      : -1;
    activeIndex = activeRowIdx >= 0 ? activeRowIdx : 0;
    isOpen = true;

    await tick();

    scrollHighlightedIntoView();
    if (cachedOptions.length > SEARCH_VISIBLE_THRESHOLD) {
      searchInputEl?.focus();
    } else {
      listEl?.focus();
    }
  }

  function close(restoreFocus = false) {
    if (!isOpen) return;
    isOpen = false;
    if (restoreFocus) triggerBtnEl?.focus();
  }

  function handleMenuKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' && filteredRows.length > 0) {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % filteredRows.length;
      scrollHighlightedIntoView();
      return;
    }

    if (event.key === 'ArrowUp' && filteredRows.length > 0) {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + filteredRows.length) % filteredRows.length;
      scrollHighlightedIntoView();
      return;
    }

    if (event.key === 'Enter' && filteredRows[activeIndex]) {
      event.preventDefault();
      selectOption(filteredRows[activeIndex].option);
    }
  }

  function selectOption(option: VaultFolderOption) {
    close();
    if (normalizeBasePathKey(option.path) === activeKey) return;

    actions.onSwitchRootFolder(option.path);
  }
</script>

<div bind:this={pickerEl} class="relative min-w-0 max-w-full">
  <span class="cr-chamfer-wrap max-w-full">
    <button
      bind:this={triggerBtnEl}
      class={[
        'cr-chamfer-trigger inline-flex items-center justify-between gap-2.5 h-9 px-3 cursor-pointer',
        hasActiveSelection ? 'text-cr-text' : 'text-cr-secondary',
        isOpen && 'is-open',
      ]}
      type="button"
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      title={activeKey || 'Select a roadmap folder'}
      onclick={handleTriggerClick}
      onkeydown={handleTriggerKeydown}
    >
      <span class="font-cr-display text-[13.5px] font-bold tracking-[0.07em] uppercase truncate">
        {displayName}
      </span>
      <span
        class={[
          'font-cr-mono text-[11px] shrink-0 transition-[transform,color] duration-150',
          isOpen ? 'rotate-180 text-cr-yellow' : 'text-cr-accent',
        ]}
        aria-hidden="true"
      >
        ▾
      </span>
    </button>
  </span>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class={[
      'cr-chamfer-menu-wrap absolute top-[calc(100%+6px)] left-0 w-[300px] max-w-[min(calc(100vw-32px),calc(100cqi-44px))] z-60',
      !isOpen && 'hidden!',
    ]}
    onkeydown={handleMenuKeydown}
  >
    <div class="cr-chamfer-menu w-full">
      <div class="cr-chamfer-menu-inner">
        <div class={['p-2 border-b border-cr-border bg-cr-drawer', !showSearch && 'hidden!']}>
          <input
            bind:this={searchInputEl}
            bind:value={query}
            class="w-full px-2 py-1.5 bg-cr-deep border border-cr-border rounded-cr-btn text-cr-text font-cr-mono text-[11px] tracking-[0.04em] outline-none focus:border-cr-accent"
            type="text"
            placeholder="FILTER FOLDERS..."
            autocomplete="off"
            spellcheck="false"
          />
        </div>

        <div
          bind:this={listEl}
          tabindex="-1"
          role="listbox"
          class="cr-folder-list max-h-[320px] overflow-y-auto p-1.5 flex flex-col gap-[3px] outline-none"
        >
          {#if filteredRows.length === 0}
            <div class="py-4 px-2 text-center font-cr-mono text-[11px] text-cr-dim">
              {cachedOptions.length === 0 ? 'NO ROADMAPS DETECTED' : 'NO MATCHING ROADMAPS'}
            </div>
          {:else}
            <div class="font-cr-mono text-[9.5px] font-bold tracking-[0.14em] text-cr-muted pt-1.5 px-1.5 pb-0.5 uppercase">
              GRAPHS ({filteredRows.length})
            </div>
            {#each filteredRows as { option, isActive }, idx (option.path)}
              <FolderOptionRow
                {option}
                {isActive}
                isHighlighted={idx === activeIndex}
                onHover={() => {
                  activeIndex = idx;
                }}
                onSelect={() => selectOption(option)}
              />
            {/each}
          {/if}
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .cr-folder-list::-webkit-scrollbar {
    width: 5px;
  }

  .cr-folder-list::-webkit-scrollbar-track {
    background: var(--cr-bg-deep);
  }

  .cr-folder-list::-webkit-scrollbar-thumb {
    background: var(--cr-border);
    border-radius: 3px;
  }
</style>
