<script lang="ts">
  import { collectReviewNotes } from '../../../model/get-roadmap-stats.ts';
  import type {
    LinkedNoteGroup,
    ReviewNoteEntry,
    ReviewNoteReference,
  } from '../../../model/roadmap-types.ts';

  import EmptyStateBox from '../../shared/EmptyStateBox.svelte';
  import OpenInObsidianButton from '../../shared/OpenInObsidianButton.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';
  import DrawerCloseButton from '../DrawerCloseButton.svelte';
  import InspectorTabs from '../InspectorTabs.svelte';
  import LinkedNotesPanel from '../note-preview/LinkedNotesPanel.svelte';

  import { mapReviewEntryRows, toReviewLinkedNoteGroup } from './review-log-helpers.ts';

  const { ui, controller, host } = getSkillTreeContext();

  let entries = $derived(collectReviewNotes(ui.data));
  let entryRows = $derived(mapReviewEntryRows(entries));
  let previewableEntries = $derived(entries.filter(entry => !entry.isHeadingOnly));
  let linkedNotes = $derived(previewableEntries.map(toReviewLinkedNoteGroup));
  let activePreviewEntry = $derived(
    previewableEntries.find(
      entry => (entry.resolvedPath ?? entry.notePath) === ui.activeNotePath,
    ) ?? previewableEntries[0],
  );
  let firstPreviewNotePath = $derived(
    previewableEntries[0]
      ? (previewableEntries[0].resolvedPath ?? previewableEntries[0].notePath)
      : null,
  );

  function handlePreviewClick(event: MouseEvent, entry: ReviewNoteEntry) {
    const linkTarget = entry.resolvedPath ?? entry.notePath;
    if (entry.isHeadingOnly || event.metaKey || event.ctrlKey) {
      host.onOpenLink(linkTarget, entry.sourcePath, event.metaKey || event.ctrlKey);
      return;
    }

    controller.previewNote(linkTarget, null);
  }

  function handleOpenReviewClick(event: MouseEvent, entry: ReviewNoteEntry) {
    const linkTarget = entry.resolvedPath ?? entry.notePath;
    host.onOpenLink(linkTarget, entry.sourcePath, event.metaKey || event.ctrlKey);
  }

  function handlePreviewReferenceJump(group: LinkedNoteGroup, _ref: unknown, refIndex: number) {
    const entry = previewableEntries.find(
      item => (item.resolvedPath ?? item.notePath) === group.notePath,
    );
    const ref = entry?.references[refIndex];
    if (ref) handleReferenceJump(ref);
  }

  function handleReferenceJump(ref: ReviewNoteReference) {
    if (ref.kind === 'section') controller.jumpToSection(ref.targetId);
    else if (ref.kind === 'topic') controller.jumpToTopic(ref.targetId);
    else if (ref.kind === 'quest') controller.jumpToQuest(ref.targetId);
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-center justify-between gap-2">
    <button class="cr-back-btn" type="button" onclick={() => controller.selectCore()}>← CORE</button>
    <DrawerCloseButton />
  </div>

  <h2 class="m-0 font-cr-display text-lg font-bold tracking-[0.04em] text-cr-text leading-[1.25] truncate">
    REVIEW NOTES ({entries.length})
  </h2>

  {#if entries.length > 0}
    <InspectorTabs
      roadmapLabel="REVIEW LIST ({entries.length})"
      notesLabel="NOTES ({previewableEntries.length})"
      firstNotePath={firstPreviewNotePath}
    />
  {/if}
</div>

<div class="cr-drawer-body">
  {#if entries.length === 0}
    <EmptyStateBox title="ALL CLEAR" titleClass="text-cr-mint">
      <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">
        No notes flagged <code>(RR)</code> or <code>(Review)</code>.
      </p>
    </EmptyStateBox>
  {:else if ui.inspectorTab === 'notes'}
    <LinkedNotesPanel
      {linkedNotes}
      sourcePath={activePreviewEntry?.sourcePath ?? ''}
      onSelectReference={handlePreviewReferenceJump}
    />
  {:else}
    <div class="flex flex-col gap-2.5">
      {#each entryRows as { entry, referenceRows } (entry.key)}
        <div class="cr-chamfer-card p-3">
          <div class="flex items-start justify-between gap-2">
            <button
              class="flex-1 min-w-0 flex items-start justify-start gap-2.5 bg-transparent hover:bg-transparent border-0 rounded-none shadow-none hover:shadow-none p-0 text-left cursor-pointer h-auto group"
              type="button"
              title={entry.isHeadingOnly
                ? 'Open section in Obsidian'
                : 'Click to preview · Cmd/Ctrl+Click to open in Obsidian'}
              onclick={event => handlePreviewClick(event, entry)}
            >
              <span
                class="inline-block w-2 h-2 rounded-full bg-cr-yellow shadow-[0_0_6px_rgba(var(--cr-yellow-rgb),0.75)] mt-1.5 shrink-0"
                aria-hidden="true"
              ></span>
              <span class="text-[13.5px] font-semibold leading-[1.35] text-cr-text transition-colors duration-150 group-hover:text-cr-accent">
                {entry.noteName}
              </span>
            </button>

            <OpenInObsidianButton
              label={entry.isHeadingOnly ? 'OPEN SECTION' : 'OPEN NOTE'}
              targetLabel={entry.noteName}
              onclick={event => handleOpenReviewClick(event, entry)}
            />
          </div>

          {#if referenceRows.length > 0}
            <div class="mt-2.5 ml-[18px] pl-2.5 border-l border-cr-border flex flex-col gap-1">
              {#each referenceRows as { key, ref, text, marker } (key)}
                <button
                  class="flex items-center justify-start w-full gap-1.5 py-0.5 px-0 bg-transparent hover:bg-transparent border-0 rounded-none shadow-none hover:shadow-none text-[11px] text-cr-muted text-left cursor-pointer h-auto max-w-full transition-colors duration-150 hover:text-cr-accent"
                  type="button"
                  title="Jump to {text} on graph"
                  onclick={() => handleReferenceJump(ref)}
                >
                  <span class="text-cr-yellow shrink-0">{marker}</span>
                  <span class="truncate">{text}</span>
                </button>
              {/each}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>
