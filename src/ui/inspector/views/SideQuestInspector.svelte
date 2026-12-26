<script lang="ts">
  import type { SideQuest } from '../../../model/roadmap-types.ts';

  import EmptyStateBox from '../../shared/EmptyStateBox.svelte';
  import MiniProgressBar from '../../shared/MiniProgressBar.svelte';
  import OpenInObsidianButton from '../../shared/OpenInObsidianButton.svelte';
  import SvgArtwork from '../../shared/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';
  import ChecklistItems from '../checklist/ChecklistItems.svelte';
  import DrawerCloseButton from '../DrawerCloseButton.svelte';
  import InspectorTabs from '../InspectorTabs.svelte';
  import LinkedNotesPanel from '../note-preview/LinkedNotesPanel.svelte';

  interface Props {
    quest: SideQuest;
  }

  let { quest }: Props = $props();

  const { ui, controller, host } = getSkillTreeContext();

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
        summary: `${quest.done}/${quest.total} DONE · ${progressPct}% · READ-ONLY`,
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

    return { summary: `COMPLETED${noteSuffix}`, progressPct: 100 };
  });

  function handleOpenQuestSource(event: MouseEvent) {
    host.onOpenLink(quest.sourcePath, quest.sourcePath, event.metaKey || event.ctrlKey);
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-center justify-between">
    <button
      class="cr-back-btn"
      type="button"
      onclick={() => host.onSelectTarget({ type: 'quests-log', id: 'quests-log' })}
    >
      ← SIDE QUESTS
    </button>
    <div class="flex items-center gap-2">
      {#if quest.hasChecklist && quest.sourcePath}
        <OpenInObsidianButton
          label="OPEN ROADMAP"
          targetLabel="roadmap"
          onclick={handleOpenQuestSource}
        />
      {/if}
      <DrawerCloseButton />
    </div>
  </div>

  <div class="flex items-center gap-4">
    <div class="cr-quest-tone w-[92px] h-[92px] shrink-0" style:--cr-tone={accentColor}>
      <SvgArtwork innerSvg={elementSvg} viewBox="10 10 80 80" />
    </div>
    <div class="flex-1 min-w-0">
      <div class="font-cr-mono text-[10px] tracking-[0.12em] text-cr-muted">{quest.serial}</div>
      <h2 class="mt-0.5 mb-0 font-cr-display text-[21px] font-bold tracking-[0.05em] uppercase text-cr-text leading-[1.15]">
        {quest.label}
      </h2>
      <div class="cr-quest-tone font-cr-mono text-xs mt-1" style:--cr-tone={accentColor}>
        {metrics.summary}
      </div>
      <MiniProgressBar percent={metrics.progressPct} color={accentColor} spacingClass="mt-2" />
    </div>
  </div>

  <InspectorTabs
    roadmapLabel="ROADMAP{quest.hasChecklist ? ` (${quest.items.length})` : ''}"
    notesLabel="NOTES ({quest.linkedNotes.length})"
    firstNotePath={quest.linkedNotes[0]?.notePath}
  />
</div>

<div class="cr-drawer-body">
  {#if ui.inspectorTab === 'notes'}
    <LinkedNotesPanel
      linkedNotes={quest.linkedNotes}
      sourcePath={quest.sourcePath}
      emptyMessage="No notes found in this side quest."
      showReferences={false}
    />
  {:else if !quest.hasChecklist}
    <EmptyStateBox title="NO ROADMAP">
      <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">
        No <code>{ui.settings.roadmapFilename}</code> found for this side quest.
      </p>
      {#if quest.linkedNotes.length > 0}
        <button
          class="cr-action-btn mt-3"
          type="button"
          onclick={() => controller.openNotesTab(quest.linkedNotes[0]?.notePath)}
        >
          VIEW NOTES ({quest.linkedNotes.length}) →
        </button>
      {/if}
    </EmptyStateBox>
  {:else}
    <ChecklistItems items={quest.items} scopeId={quest.id} sourcePath={quest.sourcePath} />
  {/if}
</div>

<style>
  .cr-quest-tone {
    color: var(--cr-tone);
  }
</style>
