<script lang="ts">
  import { getSectionStats } from '../../../model/get-roadmap-stats.ts';
  import type { RoadmapSection, RoadmapTopic } from '../../../model/roadmap-types.ts';

  import DrawerCloseButton from '../../components/DrawerCloseButton.svelte';
  import InspectorTabs from '../../components/InspectorTabs.svelte';
  import MiniProgressBar from '../../components/MiniProgressBar.svelte';
  import OpenInObsidianButton from '../../components/OpenInObsidianButton.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  import ChecklistItems from '../panels/ChecklistItems.svelte';
  import LinkedNotesPanel from '../panels/LinkedNotesPanel.svelte';

  interface Props {
    topic: RoadmapTopic;
    section: RoadmapSection;
  }

  let { topic, section }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let stats = $derived(getSectionStats(section));
  let isReq = $derived(section.priority === 'required');
  let statusTheme = $derived(
    ui.theme.palette.getStatusTheme({
      done: stats.done,
      total: stats.total,
      needsReview: section.needsReview,
      isNice: !isReq,
    }),
  );

  function handleOpenSection(event: MouseEvent) {
    actions.onOpenLink(
      `${section.sourcePath}#${section.rawHeading}`,
      section.sourcePath,
      event.metaKey || event.ctrlKey,
    );
  }

  function handleSwitchToNotes() {
    const fallbackPath =
      !ui.activeNotePath && section.linkedNotes.length > 0
        ? section.linkedNotes[0].notePath
        : undefined;
    actions.onSetInspectorTab('notes', fallbackPath);
  }

  function handlePreviewFromChip(notePath: string, heading: string) {
    actions.onSelectPreviewNote(notePath || null, heading || null);
    actions.onSetInspectorTab('notes');
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-start justify-between gap-2">
    <div class="min-w-0">
      <div class="flex items-center flex-wrap gap-1.5 font-cr-mono text-[10.5px] text-cr-muted mb-1">
        <button
          class="cr-back-btn truncate"
          type="button"
          onclick={() => actions.onSelectTarget({ type: 'topic', id: topic.id })}
        >
          ← {topic.label}
        </button>
        <span
          class={[
            'py-px px-1.5 font-cr-mono text-[10px] font-semibold tracking-[0.04em] border rounded-[2px] shrink-0',
            isReq
              ? 'border-cr-border bg-cr-accent/8 text-cr-accent'
              : 'border-cr-violet/50 bg-cr-violet/10 text-cr-violet',
          ]}
        >
          {isReq ? ui.theme.labels.requiredTag : ui.theme.labels.optionalTag}
        </span>
        {#if section.needsReview}
          <span class="cr-badge-rev shrink-0">{ui.theme.labels.reviewTag}</span>
        {/if}
      </div>
      <h2 class="m-0 font-cr-display text-lg font-bold tracking-[0.04em] text-cr-text leading-[1.25]">
        {section.label}
      </h2>
    </div>
    <div class="flex items-center gap-1.5 shrink-0">
      <OpenInObsidianButton
        label="OPEN SECTION"
        targetLabel="section"
        onclick={handleOpenSection}
      />
      <DrawerCloseButton onclick={actions.onCloseDrawer} />
    </div>
  </div>

  <div>
    <div class="flex items-center justify-between font-cr-mono text-[11px] text-cr-muted mb-1">
      <span>
        {stats.isEmpty ? 'UNMAPPED STUB' : `${stats.done}/${stats.total} DONE · READ-ONLY`}
      </span>
      <span style="color: {statusTheme.art};">
        {stats.isEmpty ? ui.theme.labels.stubText : `${Math.round(stats.pct * 100)}%`}
      </span>
    </div>
    <MiniProgressBar percent={stats.pct * 100} color={statusTheme.bar} />
  </div>

  <InspectorTabs
    activeTab={ui.inspectorTab}
    roadmapLabel="ROADMAP ({section.items.length})"
    notesLabel="NOTES ({section.linkedNotes.length})"
    onSelectRoadmap={() => actions.onSetInspectorTab('roadmap')}
    onSelectNotes={handleSwitchToNotes}
  />
</div>

<div class="cr-drawer-body">
  {#if ui.inspectorTab === 'roadmap'}
    <ChecklistItems
      items={section.items}
      scopeId={section.id}
      sourcePath={section.sourcePath}
      expandedDenseItems={ui.expandedDenseItems}
      onToggleDenseItem={actions.onToggleDenseItem}
      onPreviewNote={handlePreviewFromChip}
      onOpenLink={actions.onOpenLink}
    />
  {:else}
    <LinkedNotesPanel
      linkedNotes={section.linkedNotes}
      sourcePath={section.sourcePath}
      activeNotePath={ui.activeNotePath}
      highlightedHeading={ui.highlightedHeading}
      reloadVersion={ui.reloadVersion}
      loadPreview={actions.loadPreview}
      renderMarkdown={actions.renderMarkdown}
      onSelectNote={actions.onSelectPreviewNote}
      onOpenLink={actions.onOpenLink}
    />
  {/if}
</div>
