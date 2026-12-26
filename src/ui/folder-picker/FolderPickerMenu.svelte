<script lang="ts">
  import { tick } from 'svelte';

  import type { VaultFolderOption } from '../../model/roadmap-types.ts';
  import { normalizeBasePathKey } from '../../model/topic-visibility.ts';

  import { overlayFocus } from '../attachments/overlay-focus.ts';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import {
    FOLDER_SEARCH_THRESHOLD,
    filterFolderOptions,
    findInitialFolderIndex,
  } from './folder-picker-model.ts';
  import FolderOptionRow from './FolderOptionRow.svelte';

  interface Props {
    activeKey: string;
    restoreTarget?: HTMLButtonElement;
    consumeRestoreFocus: () => boolean;
  }

  let { activeKey, restoreTarget, consumeRestoreFocus }: Props = $props();

  const { controller, host } = getSkillTreeContext();
  const options: VaultFolderOption[] = host.onGetFolderOptions();

  let searchInputEl: HTMLInputElement | undefined = $state();
  let listEl: HTMLElement | undefined = $state();
  let query = $state('');
  let activeIndex = $derived(findInitialFolderIndex(options, activeKey));
  let didSelect = false;

  let showSearch = $derived(options.length > FOLDER_SEARCH_THRESHOLD);
  let filteredRows = $derived(filterFolderOptions({ options, query, activeKey }));
  let safeActiveIndex = $derived(
    filteredRows.length === 0 ? 0 : Math.min(activeIndex, filteredRows.length - 1),
  );

  function scrollHighlightedIntoView() {
    void tick().then(() => {
      listEl
        ?.querySelector<HTMLElement>('[data-highlighted="true"]')
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  function handleMenuKeydown(event: KeyboardEvent) {
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && filteredRows.length > 0) {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      activeIndex = (safeActiveIndex + delta + filteredRows.length) % filteredRows.length;
      scrollHighlightedIntoView();
      return;
    }

    if (event.key === 'Enter' && filteredRows[safeActiveIndex]) {
      event.preventDefault();
      selectOption(filteredRows[safeActiveIndex].option);
    }
  }

  function selectOption(option: VaultFolderOption) {
    didSelect = true;
    controller.closeOverlay('folder');
    if (normalizeBasePathKey(option.path) === activeKey) return;

    host.onSwitchRootFolder(option.path);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  {@attach overlayFocus({
    getInitialFocusEl: () => (showSearch ? searchInputEl : listEl),
    getRestoreTarget: () => restoreTarget,
    shouldRestore: () => !didSelect && consumeRestoreFocus(),
    onMountReady: scrollHighlightedIntoView,
  })}
  class="cr-chamfer-menu-wrap absolute top-[calc(100%+6px)] left-0 w-[300px] max-w-[min(calc(100vw-32px),calc(100cqi-44px))] z-60"
  onkeydown={handleMenuKeydown}
>
  <div class="cr-chamfer-menu w-full">
    <div class="cr-chamfer-menu-inner">
      {#if showSearch}
        <div class="p-2 border-b border-cr-border bg-cr-drawer">
          <input
            bind:this={searchInputEl}
            bind:value={query}
            oninput={() => { activeIndex = 0; }}
            class="w-full px-2 py-1.5 bg-cr-deep border border-cr-border rounded-cr-btn text-cr-text font-cr-mono text-[11px] tracking-[0.04em] outline-none focus:border-cr-accent"
            type="text"
            placeholder="FILTER FOLDERS..."
            autocomplete="off"
            spellcheck="false"
          />
        </div>
      {/if}

      <div
        bind:this={listEl}
        tabindex="-1"
        role="listbox"
        class="cr-folder-list max-h-[320px] overflow-y-auto p-1.5 flex flex-col gap-[3px] outline-none"
      >
        {#if filteredRows.length === 0}
          <div class="py-4 px-2 text-center font-cr-mono text-[11px] text-cr-dim">
            {options.length === 0 ? 'NO ROADMAPS DETECTED' : 'NO MATCHING ROADMAPS'}
          </div>
        {:else}
          <div class="font-cr-mono text-[9.5px] font-bold tracking-[0.14em] text-cr-muted pt-1.5 px-1.5 pb-0.5 uppercase">
            GRAPHS ({filteredRows.length})
          </div>
          {#each filteredRows as { option, isActive }, idx (option.path)}
            <FolderOptionRow
              {option}
              {isActive}
              isHighlighted={idx === safeActiveIndex}
              onHover={() => { activeIndex = idx; }}
              onSelect={() => selectOption(option)}
            />
          {/each}
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  .cr-folder-list::-webkit-scrollbar { width: 5px; }
  .cr-folder-list::-webkit-scrollbar-track { background: var(--cr-bg-deep); }
  .cr-folder-list::-webkit-scrollbar-thumb { background: var(--cr-border); border-radius: 3px; }
</style>
