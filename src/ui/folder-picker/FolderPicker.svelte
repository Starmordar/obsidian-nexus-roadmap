<script lang="ts">
  import { getGraphDisplayName, normalizeBasePathKey } from '../../model/topic-visibility.ts';

  import { outsideClick } from '../attachments/outside-click.ts';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import FolderPickerMenu from './FolderPickerMenu.svelte';

  const { ui, controller } = getSkillTreeContext();

  let triggerBtnEl: HTMLButtonElement | undefined = $state();
  let suppressNextRestore = false;

  let isOpen = $derived(ui.activeOverlay === 'folder');
  let activeKey = $derived(normalizeBasePathKey(ui.settings.roadmapBasePath));
  let hasActiveSelection = $derived(activeKey.length > 0);
  let displayName = $derived(
    hasActiveSelection ? getGraphDisplayName(activeKey).toUpperCase() : 'SELECT ROADMAP',
  );

  function handleTriggerClick(event: MouseEvent) {
    event.stopPropagation();
    suppressNextRestore = isOpen;
    controller.toggleOverlay('folder');
  }

  function handleTriggerKeydown(event: KeyboardEvent) {
    if (isOpen) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      suppressNextRestore = false;
      controller.openOverlay('folder');
    }
  }

  function handleOutsideDismiss() {
    suppressNextRestore = true;
    controller.closeOverlay('folder');
  }

  function consumeRestoreFocus(): boolean {
    const shouldRestore = !suppressNextRestore && ui.activeOverlay === 'none';
    suppressNextRestore = false;
    return shouldRestore;
  }
</script>

<div
  {@attach outsideClick(isOpen, handleOutsideDismiss)}
  class="relative min-w-0 max-w-full"
>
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

  {#if isOpen}
    <FolderPickerMenu {activeKey} restoreTarget={triggerBtnEl} {consumeRestoreFocus} />
  {/if}
</div>
