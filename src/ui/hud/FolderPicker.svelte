<script lang="ts">
  import { tick } from 'svelte';

  import type { VaultFolderOption } from '../../model/roadmap-types.ts';
  import { getGraphDisplayName, normalizeBasePathKey } from '../../model/topic-visibility.ts';

  import { getSkillTreeContext } from '../state/ui-context.ts';

  const SEARCH_VISIBLE_THRESHOLD = 5;

  interface Props {
    onOpenChange?: (isOpen: boolean) => void;
    closeSignal?: number;
  }

  let { onOpenChange, closeSignal = 0 }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let pickerEl: HTMLElement | undefined = $state();
  let triggerBtnEl: HTMLButtonElement | undefined = $state();
  let searchInputEl: HTMLInputElement | undefined = $state();
  let listEl: HTMLElement | undefined = $state();

  let isOpen = $state(false);
  let query = $state('');
  let cachedOptions = $state<VaultFolderOption[]>([]);

  let activeKey = $derived(normalizeBasePathKey(ui.settings.roadmapBasePath));
  let displayName = $derived(getGraphDisplayName(activeKey).toUpperCase());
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
      isActive: option.path === activeKey,
    }));
  });

  $effect(() => {
    onOpenChange?.(isOpen);
  });

  $effect(() => {
    if (closeSignal > 0) {
      close();
    }
  });

  $effect(() => {
    if (!isOpen || !pickerEl) return;

    const hostWin = pickerEl.ownerDocument.defaultView ?? window;

    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node | null;
      if (target && pickerEl?.contains(target)) return;

      close();
    }

    function handleGlobalKeydown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    }

    hostWin.addEventListener('mousedown', handleOutsideClick);
    hostWin.addEventListener('keydown', handleGlobalKeydown, true);

    return () => {
      hostWin.removeEventListener('mousedown', handleOutsideClick);
      hostWin.removeEventListener('keydown', handleGlobalKeydown, true);
    };
  });

  function handleTriggerClick(event: MouseEvent) {
    event.stopPropagation();
    if (isOpen) {
      close();
      return;
    }

    void open();
  }

  async function open() {
    cachedOptions = actions.onGetFolderOptions();
    query = '';
    isOpen = true;

    await tick();

    listEl
      ?.querySelector<HTMLElement>('.cr-folder-option-active')
      ?.scrollIntoView({ block: 'nearest' });

    if (cachedOptions.length > SEARCH_VISIBLE_THRESHOLD) {
      searchInputEl?.focus();
    }
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
  }

  function handleSearchKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      triggerBtnEl?.focus();
      return;
    }

    if (event.key === 'Enter' && filteredRows.length > 0) {
      event.preventDefault();
      selectOption(filteredRows[0].option);
    }
  }

  function selectOption(option: VaultFolderOption) {
    close();
    if (normalizeBasePathKey(option.path) === activeKey) return;

    actions.onSwitchRootFolder(option.path);
  }
</script>

<div bind:this={pickerEl} class="relative min-w-0">
  <button
    bind:this={triggerBtnEl}
    class={[
      'relative inline-flex items-center justify-between gap-2.5 h-9 min-w-[156px] max-w-[240px] pl-3.5 pr-3 [background:var(--cr-bg-trigger)] border border-cr-accent/55 border-l-[3px] border-l-cr-yellow rounded-cr-btn shadow-none text-cr-text cursor-pointer [clip-path:var(--cr-clip-trigger)] transition-[border-color,background-color,color] duration-150 hover:bg-cr-surface-hover hover:border-cr-accent hover:border-l-cr-yellow hover:text-cr-bright',
      isOpen && '[background:var(--cr-bg-surface-hover)] border-cr-accent border-l-cr-yellow text-cr-bright',
    ]}
    type="button"
    aria-haspopup="listbox"
    aria-expanded={isOpen}
    title={activeKey || 'Vault Root (/)'}
    onclick={handleTriggerClick}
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

  <div
    class={[
      'absolute top-[calc(100%+6px)] left-0 w-[300px] max-w-[calc(100vw-32px)] bg-cr-menu border border-cr-accent/65 rounded-cr-menu shadow-[0_16px_36px_rgba(0,0,0,0.7),0_0_0_1px_rgba(var(--cr-yellow-rgb),0.12)] [clip-path:var(--cr-clip-menu)] z-60 flex flex-col overflow-hidden',
      !isOpen && 'hidden!',
    ]}
    role="listbox"
  >
    <div class={['p-2 border-b border-cr-border bg-cr-drawer', !showSearch && 'hidden!']}>
      <input
        bind:this={searchInputEl}
        bind:value={query}
        class="w-full px-2 py-1.5 bg-cr-deep border border-cr-border rounded-cr-btn text-cr-text font-cr-mono text-[11px] tracking-[0.04em] outline-none focus:border-cr-accent"
        type="text"
        placeholder="FILTER FOLDERS..."
        autocomplete="off"
        spellcheck="false"
        onkeydown={handleSearchKeydown}
      />
    </div>

    <div bind:this={listEl} class="cr-folder-list max-h-[320px] overflow-y-auto p-1.5 flex flex-col gap-[3px]">
      {#if filteredRows.length === 0}
        <div class="py-4 px-2 text-center font-cr-mono text-[11px] text-cr-dim">NO MATCHING GRAPHS</div>
      {:else}
        <div class="font-cr-mono text-[9.5px] font-bold tracking-[0.14em] text-cr-muted pt-1.5 px-1.5 pb-0.5 uppercase">
          GRAPHS ({filteredRows.length})
        </div>
        {#each filteredRows as { option, isActive } (option.path)}
          <button
            class={[
              'w-full text-left py-[7px] px-[9px] rounded-cr-btn shadow-none text-cr-text cursor-pointer h-auto flex flex-col gap-0.5 transition-[background-color,border-color] duration-120 border',
              isActive
                ? 'cr-folder-option-active bg-cr-accent/16 border-cr-accent/55 border-l-[3px] border-l-cr-yellow hover:bg-cr-accent/16 hover:border-cr-accent/55 hover:border-l-cr-yellow'
                : 'bg-transparent border-transparent border-l-2 hover:bg-cr-surface hover:border-cr-border hover:border-l-cr-accent',
            ]}
            type="button"
            role="option"
            aria-selected={isActive}
            onclick={() => selectOption(option)}
          >
            <div class="flex items-center justify-between gap-2 w-full">
              <span
                class={[
                  'font-cr-display text-[13px] font-bold tracking-[0.04em] uppercase truncate',
                  isActive && 'text-cr-accent',
                ]}
              >
                {option.name}
              </span>
              {#if isActive || option.roadmapCount > 0}
                <div class="flex items-center gap-1.5 shrink-0">
                  {#if isActive}
                    <span class="font-cr-mono text-[9.5px] font-bold px-[5px] py-px border border-cr-yellow/70 bg-cr-yellow/14 text-cr-yellow shrink-0">
                      ACTIVE
                    </span>
                  {/if}
                  {#if option.roadmapCount > 0}
                    <span class="font-cr-mono text-[9.5px] font-bold px-[5px] py-px border border-cr-accent/50 bg-cr-accent/10 text-cr-accent shrink-0">
                      {option.roadmapCount} MAP{option.roadmapCount === 1 ? '' : 'S'}
                    </span>
                  {/if}
                </div>
              {/if}
            </div>
            <div class="font-cr-mono text-[10px] text-cr-muted truncate w-full">{option.path || '/'}</div>
          </button>
        {/each}
      {/if}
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
