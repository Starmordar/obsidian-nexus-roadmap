<script lang="ts">
  import type { SideQuest } from '../../../model/roadmap-types.ts';

  import DrawerCloseButton from '../../components/DrawerCloseButton.svelte';
  import EmptyStateBox from '../../components/EmptyStateBox.svelte';
  import InspectorTabs from '../../components/InspectorTabs.svelte';
  import MiniProgressBar from '../../components/MiniProgressBar.svelte';
  import SvgArtwork from '../../components/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  import ChecklistItems from '../panels/ChecklistItems.svelte';
  import LinkedNotesPanel from '../panels/LinkedNotesPanel.svelte';

  interface Props {
    quest: SideQuest;
  }

  let { quest }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let accentColor = $derived.by(() => {
    const { quest: questColors } = ui.theme.palette;
    if (quest.needsReview) return questColors.reviewAccent;
    if (quest.lifecycle === 'completed') return questColors.completedAccent;
    return questColors.activeAccent;
  });

  let elementSvg = $derived(ui.theme.shapes.buildFallbackBadgeSvg(quest.label));

  let metrics = $derived.by(() => {
    if (quest.hasChecklist && quest.total > 0) {
      const progressPct = Math.round(quest.pct * 100);
      return {
        summary: `${quest.done}/${quest.total} ITEMS · ${progressPct}% · READ-ONLY`,
        progressPct,
      };
    }

    if (quest.hasChecklist) {
      const isCompleted = quest.lifecycle === 'completed';
      return {
        summary: isCompleted ? 'COMPLETED' : 'UNMAPPED STUB',
        progressPct: isCompleted ? 100 : 0,
      };
    }

    const noteCount = quest.linkedNotes.length;
    const noteSuffix =
      noteCount > 0 ? ` · ${noteCount} ${noteCount === 1 ? 'NOTE' : 'NOTES'}` : '';

    return {
      summary: `COMPLETED${noteSuffix}`,
      progressPct: 100,
    };
  });

  function handleOpenQuestSource(event: MouseEvent) {
    actions.onOpenLink(quest.sourcePath, quest.sourcePath, event.metaKey || event.ctrlKey);
  }

  function handleSwitchToNotes() {
    const fallbackPath =
      !ui.activeNotePath && quest.linkedNotes.length > 0
        ? quest.linkedNotes[0].notePath
        : undefined;
    actions.onSetInspectorTab('notes', fallbackPath);
  }

  function handlePreviewFromChip(notePath: string, heading: string) {
    actions.onSelectPreviewNote(notePath || null, heading || null);
    actions.onSetInspectorTab('notes');
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-center justify-between">
    <button
      class="cr-back-btn"
      type="button"
      onclick={() => actions.onSelectTarget({ type: 'quests-log', id: 'quests-log' })}
    >
      ← SIDE QUESTS
    </button>
    <div class="flex items-center gap-2">
      {#if quest.hasChecklist && quest.sourcePath}
        <button
          class="cr-open-obsidian-btn"
          type="button"
          title="Open roadmap note in Obsidian"
          aria-label="Open roadmap note in Obsidian"
          onclick={handleOpenQuestSource}
        >
          OPEN ↗
        </button>
      {/if}
      <DrawerCloseButton onclick={actions.onCloseDrawer} />
    </div>
  </div>

  <div class="flex items-center gap-4">
    <div class="w-[92px] h-[92px] shrink-0" style="color: {accentColor};">
      <SvgArtwork innerSvg={elementSvg} viewBox="10 10 80 80" />
    </div>
    <div class="flex-1 min-w-0">
      <div class="font-cr-mono text-[10px] tracking-[0.12em] text-cr-muted">{quest.serial}</div>
      <h2 class="mt-0.5 mb-0 font-cr-display text-[21px] font-bold tracking-[0.05em] uppercase text-cr-text leading-[1.15]">
        {quest.label}
      </h2>
      <div class="font-cr-mono text-xs mt-1" style="color: {accentColor};">
        {metrics.summary}
      </div>
      <MiniProgressBar
        percent={metrics.progressPct}
        color={accentColor}
        spacingClass="mt-2"
      />
    </div>
  </div>

  <InspectorTabs
    activeTab={ui.inspectorTab}
    roadmapLabel="ROADMAP{quest.hasChecklist ? ` (${quest.items.length})` : ''}"
    notesLabel="NOTES ({quest.linkedNotes.length})"
    onSelectRoadmap={() => actions.onSetInspectorTab('roadmap')}
    onSelectNotes={handleSwitchToNotes}
  />
</div>

<div class="cr-drawer-body">
  {#if ui.inspectorTab === 'notes'}
    <LinkedNotesPanel
      linkedNotes={quest.linkedNotes}
      sourcePath={quest.sourcePath}
      activeNotePath={ui.activeNotePath}
      highlightedHeading={ui.highlightedHeading}
      reloadVersion={ui.reloadVersion}
      emptyMessage="No notes found in this side quest."
      showReferences={false}
      loadPreview={actions.loadPreview}
      renderMarkdown={actions.renderMarkdown}
      onSelectNote={actions.onSelectPreviewNote}
      onOpenLink={actions.onOpenLink}
    />
  {:else if !quest.hasChecklist}
    <EmptyStateBox title="NO ROADMAP">
      <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">
        No <code>{ui.settings.roadmapFilename}</code> found for this side quest.
      </p>
      {#if quest.linkedNotes.length > 0}
        <button
          class="cr-open-obsidian-btn mt-3"
          type="button"
          onclick={handleSwitchToNotes}
        >
          VIEW NOTES ({quest.linkedNotes.length}) →
        </button>
      {/if}
    </EmptyStateBox>
  {:else}
    <ChecklistItems
      items={quest.items}
      scopeId={quest.id}
      sourcePath={quest.sourcePath}
      expandedDenseItems={ui.expandedDenseItems}
      onToggleDenseItem={actions.onToggleDenseItem}
      onPreviewNote={handlePreviewFromChip}
      onOpenLink={actions.onOpenLink}
    />
  {/if}
</div>
