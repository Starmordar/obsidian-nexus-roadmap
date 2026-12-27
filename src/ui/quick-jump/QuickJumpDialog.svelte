<script lang="ts">
  import { tick } from 'svelte';

  import type { RoadmapSearchResult } from '../../model/search-roadmap-nodes.ts';

  import { outsideClick } from '../attachments/outside-click.ts';
  import { overlayFocus } from '../attachments/overlay-focus.ts';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import { createQuickJumpSession } from './create-quick-jump-session.svelte.ts';
  import QuickJumpFilterBar from './QuickJumpFilterBar.svelte';
  import QuickJumpFooter from './QuickJumpFooter.svelte';
  import QuickJumpInput from './QuickJumpInput.svelte';
  import QuickJumpResultsList from './QuickJumpResultsList.svelte';

  const { ui, controller, shortcuts } = getSkillTreeContext();
  const listboxId = 'cr-quick-jump-listbox';

  let inputEl: HTMLInputElement | undefined = $state();
  let listEl: HTMLElement | undefined = $state();
  let shouldRestoreFocus = true;

  const session = createQuickJumpSession({
    getData: () => ui.data,
    onSelect: handleSelectResult,
    onScrollActiveRow: () => {
      void tick().then(() => {
        listEl
          ?.querySelector<HTMLElement>('[data-active-result="true"]')
          ?.scrollIntoView({ block: 'nearest' });
      });
    },
  });

  function handleSelectResult(result: RoadmapSearchResult, openMatchedNote: boolean) {
    shouldRestoreFocus = false;
    controller.closeOverlay('quick-jump');
    controller.jumpToSearchEntry({
      entry: result.entry,
      matchHint: result.matchHint,
      openMatchedNote,
    });
  }
</script>

<div
  class="absolute inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-start justify-center pt-[65px] px-4"
>
  <div
    {@attach outsideClick(true, () => {
      shouldRestoreFocus = false;
      controller.closeOverlay('quick-jump');
    })}
    {@attach overlayFocus({
      getInitialFocusEl: () => inputEl,
      shouldRestore: () => shouldRestoreFocus && ui.activeOverlay === 'none',
      deferInitialFocus: true,
    })}
    class="cr-chamfer-menu-wrap w-full max-w-[740px]"
  >
    <div
      class="cr-chamfer-menu w-full"
      role="dialog"
      aria-modal="true"
      aria-label="Quick jump to roadmap node"
    >
      <div class="cr-chamfer-menu-inner">
        <div class="px-3.5 pt-2.5 pb-2 border-b border-cr-border bg-cr-drawer">
          <QuickJumpInput
            bind:value={session.query}
            bind:inputEl
            {listboxId}
            activeDescendantId={session.activeOptionId}
            onInput={() => session.resetIndex()}
            onKeydown={event => session.handleKeydown(event)}
            onClear={() => {
              session.clearQuery();
              inputEl?.focus();
            }}
          />
          <QuickJumpFilterBar
            tabs={session.filterTabs}
            activeFilters={session.activeFilters}
            hasQuery={session.trimmedQuery.length > 0}
            onToggle={next => {
              session.toggleFilter(next);
              inputEl?.focus();
            }}
          />
        </div>

        <QuickJumpResultsList
          bind:listEl
          {listboxId}
          results={session.results}
          activeIndex={session.safeActiveIndex}
          trimmedQuery={session.trimmedQuery}
          showGroupHeaders={session.showGroupHeaders}
          firstQuestIndex={session.firstQuestIndex}
          topicCount={ui.data.topics.length}
          questCount={session.activeQuestCount}
          onMouseMoveList={() => session.handleMouseMove()}
          onHoverRow={idx => session.hoverRow(idx)}
          onSelectRow={handleSelectResult}
        />

        <QuickJumpFooter
          canOpenMatchedNote={session.canOpenMatchedNote}
          noteShortcutLabel={shortcuts.previewNoteKey}
          summary={session.footerSummary}
        />
      </div>
    </div>
  </div>
</div>
