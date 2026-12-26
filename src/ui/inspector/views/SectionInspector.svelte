<script lang="ts">
  import { getSectionStats } from '../../../model/get-roadmap-stats.ts';
  import type { RoadmapSection, RoadmapTopic } from '../../../model/roadmap-types.ts';

  import MiniProgressBar from '../../shared/MiniProgressBar.svelte';
  import OpenInObsidianButton from '../../shared/OpenInObsidianButton.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';
  import ChecklistItems from '../checklist/ChecklistItems.svelte';
  import DrawerCloseButton from '../DrawerCloseButton.svelte';
  import InspectorTabs from '../InspectorTabs.svelte';
  import LinkedNotesPanel from '../note-preview/LinkedNotesPanel.svelte';

  interface Props {
    topic: RoadmapTopic;
    section: RoadmapSection;
  }

  let { topic, section }: Props = $props();

  const { ui, host } = getSkillTreeContext();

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
    host.onOpenLink(
      `${section.sourcePath}#${section.rawHeading}`,
      section.sourcePath,
      event.metaKey || event.ctrlKey,
    );
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-start justify-between gap-2">
    <div class="min-w-0">
      <div class="flex items-center flex-wrap gap-1.5 font-cr-mono text-[10.5px] text-cr-muted mb-1">
        <button
          class="cr-back-btn truncate"
          type="button"
          onclick={() => host.onSelectTarget({ type: 'topic', id: topic.id })}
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
      <DrawerCloseButton />
    </div>
  </div>

  <div>
    <div class="flex items-center justify-between font-cr-mono text-[11px] text-cr-muted mb-1">
      <span>
        {stats.isEmpty ? 'UNMAPPED STUB' : `${stats.done}/${stats.total} DONE · READ-ONLY`}
      </span>
      <span class="cr-section-pct" style:--cr-tone={statusTheme.art}>
        {stats.isEmpty ? ui.theme.labels.stubText : `${Math.round(stats.pct * 100)}%`}
      </span>
    </div>
    <MiniProgressBar percent={stats.pct * 100} color={statusTheme.bar} />
  </div>

  <InspectorTabs
    roadmapLabel="ROADMAP ({section.items.length})"
    notesLabel="NOTES ({section.linkedNotes.length})"
    firstNotePath={section.linkedNotes[0]?.notePath}
  />
</div>

<div class="cr-drawer-body">
  {#if ui.inspectorTab === 'roadmap'}
    <ChecklistItems
      items={section.items}
      scopeId={section.id}
      sourcePath={section.sourcePath}
    />
  {:else}
    <LinkedNotesPanel linkedNotes={section.linkedNotes} sourcePath={section.sourcePath} />
  {/if}
</div>

<style>
  .cr-section-pct {
    color: var(--cr-tone);
  }
</style>
