<script lang="ts">
  import { CAMERA_CONFIG } from '../../../config/layout-config.ts';
  import {
    findQuestById,
    findSectionById,
    findTopicById,
  } from '../../../model/find-roadmap-target.ts';
  import { collectReviewNotes } from '../../../model/get-roadmap-stats.ts';
  import type {
    LinkedNoteGroup,
    ReviewNoteEntry,
    ReviewNoteReference,
  } from '../../../model/roadmap-types.ts';

  import DrawerCloseButton from '../../components/DrawerCloseButton.svelte';
  import EmptyStateBox from '../../components/EmptyStateBox.svelte';
  import InspectorTabs from '../../components/InspectorTabs.svelte';
  import WikilinkChip from '../../components/WikilinkChip.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  import LinkedNotesPanel from '../panels/LinkedNotesPanel.svelte';

  const { ui, actions } = getSkillTreeContext();

  let entries = $derived(collectReviewNotes(ui.data));
  let entryRows = $derived(
    entries.map(entry => ({
      entry,
      scopeLabel: entry.references[0]?.label ?? '',
      referenceRows: entry.references.map((ref, idx) => ({
        key: `${ref.kind}:${ref.targetId}:${idx}`,
        ref,
        text: ref.sublabel ? `${ref.label} · ${ref.sublabel}` : ref.label,
        marker: ref.kind === 'quest' ? '◆' : '→',
      })),
    })),
  );
  let previewableEntries = $derived(entries.filter(entry => !entry.isHeadingOnly));
  let linkedNotes = $derived(previewableEntries.map(toLinkedNoteGroup));
  let activePreviewEntry = $derived(
    previewableEntries.find(
      entry => (entry.resolvedPath ?? entry.notePath) === ui.activeNotePath,
    ) ?? previewableEntries[0],
  );

  function toLinkedNoteGroup(entry: ReviewNoteEntry): LinkedNoteGroup {
    const notePath = entry.resolvedPath ?? entry.notePath;

    return {
      notePath,
      noteName: entry.noteName,
      resolvedPath: entry.resolvedPath,
      needsReview: true,
      references: entry.references.map(ref => ({
        heading: ref.sublabel ? `${ref.label} · ${ref.sublabel}` : ref.label,
        alias: '',
        itemTitle: ref.label,
        done: false,
        linkTarget: notePath,
      })),
    };
  }

  function handleSwitchToPreviewTab() {
    let fallbackPath: string | null | undefined;
    if (!ui.activeNotePath && previewableEntries.length > 0) {
      const first = previewableEntries[0];
      fallbackPath = first.resolvedPath ?? first.notePath;
    }

    actions.onSetInspectorTab('notes', fallbackPath);
  }

  function handlePreviewClick(event: MouseEvent, entry: ReviewNoteEntry) {
    const linkTarget = entry.resolvedPath ?? entry.notePath;
    if (entry.isHeadingOnly || event.metaKey || event.ctrlKey) {
      actions.onOpenLink(linkTarget, entry.sourcePath, event.metaKey || event.ctrlKey);
      return;
    }

    actions.onSelectPreviewNote(linkTarget, null);
    actions.onSetInspectorTab('notes');
  }

  function handleOpenReviewClick(event: MouseEvent, entry: ReviewNoteEntry) {
    const linkTarget = entry.resolvedPath ?? entry.notePath;
    actions.onOpenLink(linkTarget, entry.sourcePath, event.metaKey || event.ctrlKey);
  }

  function handleReferenceJump(ref: ReviewNoteReference) {
    if (ref.kind === 'section') {
      const found = findSectionById(ui.data, ref.targetId);
      if (!found) return;

      actions.onExpandTopic(found.topic.id);
      actions.onSelectTarget({ type: 'section', id: found.section.id }, { resetTab: true });
      actions.onFocusNode(found.section.x, found.section.y, CAMERA_CONFIG.sectionFocusScale);
      return;
    }

    if (ref.kind === 'topic') {
      const topic = findTopicById(ui.data, ref.targetId);
      if (!topic) return;

      actions.onSelectTarget({ type: 'topic', id: topic.id }, { resetTab: true });
      actions.onFocusNode(topic.x, topic.y, CAMERA_CONFIG.defaultFocusScale);
      return;
    }

    if (ref.kind === 'quest') {
      const quest = findQuestById(ui.data, ref.targetId);
      if (!quest) return;

      actions.onSelectTarget({ type: 'quest', id: quest.id }, { resetTab: true });
      actions.onFocusNode(quest.x, quest.y, CAMERA_CONFIG.questFocusScale);
    }
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-center justify-between gap-2">
    <h2 class="m-0 font-cr-display text-lg font-bold tracking-[0.04em] text-cr-text leading-[1.25] truncate">
      REVIEW NOTES ({entries.length})
    </h2>
    <DrawerCloseButton onclick={actions.onCloseDrawer} />
  </div>

  {#if entries.length > 0}
    <InspectorTabs
      activeTab={ui.inspectorTab}
      roadmapLabel="REVIEW LIST ({entries.length})"
      notesLabel="NOTE PREVIEW ({previewableEntries.length})"
      onSelectRoadmap={() => actions.onSetInspectorTab('roadmap')}
      onSelectNotes={handleSwitchToPreviewTab}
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
      activeNotePath={ui.activeNotePath}
      highlightedHeading={ui.highlightedHeading}
      reloadVersion={ui.reloadVersion}
      loadPreview={actions.loadPreview}
      renderMarkdown={actions.renderMarkdown}
      onSelectNote={actions.onSelectPreviewNote}
      onOpenLink={actions.onOpenLink}
    />
  {:else}
    <div class="flex flex-col gap-2.5">
      {#each entryRows as { entry, scopeLabel, referenceRows } (entry.key)}
        <div class="cr-chamfer-card p-3">
          <div class="flex items-start gap-2.5">
            <span
              class="inline-block w-2 h-2 rounded-full bg-cr-yellow shadow-[0_0_6px_rgba(var(--cr-yellow-rgb),0.75)] mt-1.5 shrink-0"
              aria-hidden="true"
            ></span>

            <div class="flex-1 min-w-0">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center flex-wrap gap-1.5">
                  {#if scopeLabel}
                    <span
                      class="py-px px-1.5 font-cr-mono text-[10px] bg-cr-accent-alt/12 border border-cr-accent-alt/40 text-cr-accent rounded-[2px]"
                    >
                      {scopeLabel}
                    </span>
                  {/if}
                  <span class="text-[13.5px] font-medium leading-[1.4] text-cr-text">
                    {entry.noteName}
                  </span>
                </div>
              </div>

              <div class="flex flex-wrap gap-1.5 mt-2">
                <WikilinkChip
                  label={entry.noteName}
                  previewTitle={entry.isHeadingOnly
                    ? 'Open section in Obsidian'
                    : 'Click to preview · Cmd/Ctrl+Click to open in Obsidian'}
                  onPreview={event => handlePreviewClick(event, entry)}
                  onOpenExternal={event => handleOpenReviewClick(event, entry)}
                />
              </div>

              {#if referenceRows.length > 0}
                <div class="mt-2 pl-2.5 border-l border-cr-border flex flex-col gap-1">
                  {#each referenceRows as { key, ref, text, marker } (key)}
                    <button
                      class="flex items-center justify-start w-full gap-1.5 py-0.5 px-0 bg-transparent border-0 shadow-none text-[11px] text-cr-muted text-left cursor-pointer h-auto max-w-full transition-colors duration-150 hover:text-cr-accent"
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
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>
